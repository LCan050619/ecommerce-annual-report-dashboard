# -*- coding: utf-8 -*-
"""电商运营年报数据分析看板 · Web 服务（Python 标准库，零第三方依赖）

启动：
    python app.py                 # 自动建库、启动服务并打开浏览器
    python app.py --port 9000 --no-browser

接口：
    GET /                     看板页面
    GET /api/meta             数据母体与免责声明
    GET /api/queries          执行 sql/business_queries.sql 中全部 SQL 并返回结果
    GET /api/query?id=xxx     执行单条 SQL
"""
import argparse
import datetime
import json
import mimetypes
import os
import re
import socket
import sqlite3
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import etl

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
SQL_FILE = os.path.join(BASE_DIR, "sql", "business_queries.sql")
DB_PATH = etl.DEFAULT_DB
REPORT_URL = ("https://disc.static.szse.cn/download/disc/disk03/finalpage/2026-04-29/"
              "48fc4825-988b-4bc0-b12d-cdf3d72a149a.PDF")

META = {
    "title": "电商运营年报数据看板",
    "company": "三只松鼠股份有限公司",
    "stock_code": "300783",
    "report": "2025 年年度报告",
    "publish_date": "2026-04-29",
    "report_url": REPORT_URL,
    "retrieved_at": "2026-12-27",
    "unit": "亿元（另有注明除外）",
    "statement": "本看板以三只松鼠公开披露的 2025 年年度报告为数据母体，作为电商运营分析的学习型测试数据；"
                 "所有指标由 SQL 在 SQLite 中实时计算，页面展示的均为公开数据或由其直接推导的比率，"
                 "不包含任何内部数据，不代表公司观点，不构成投资建议。",
}


def load_queries():
    """解析 sql/business_queries.sql：以 `-- @id:` 分块，`-- @title:` 标题，`-- @desc:` 说明。"""
    with open(SQL_FILE, "r", encoding="utf-8") as f:
        text = f.read()
    parts = re.split(r"(?m)^--\s*@id:\s*([A-Za-z0-9_]+)\s*$", text)
    queries = []
    for i in range(1, len(parts), 2):
        qid, body = parts[i], parts[i + 1]
        title, desc = "", ""
        sql_lines = []
        for line in body.splitlines():
            m_title = re.match(r"^--\s*@title:\s*(.*)$", line)
            m_desc = re.match(r"^--\s*@desc:\s*(.*)$", line)
            if m_title:
                title = m_title.group(1).strip()
            elif m_desc:
                desc = m_desc.group(1).strip()
            elif line.strip().startswith("--"):
                continue
            else:
                sql_lines.append(line)
        sql = "\n".join(sql_lines).strip()
        if sql.endswith(";"):
            sql = sql[:-1].strip()
        queries.append({"id": qid, "title": title, "desc": desc, "sql": sql})
    return queries


def run_query(conn, sql):
    cur = conn.execute(sql)
    cols = [d[0] for d in cur.description]
    rows = [list(r) for r in cur.fetchall()]
    return cols, rows


def table_stats(conn):
    """返回数据库各表行数与对应 CSV 文件名，用于数据工作台展示。"""
    out = []
    names = [r[0] for r in conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()]
    for name in names:
        cnt = conn.execute(f"SELECT COUNT(*) FROM {name}").fetchone()[0]
        out.append({"table": name, "rows": cnt, "source": name + ".csv"})
    return out


def build_site_data(db_path=None, queries=None, meta=None):
    """生成站点数据包：元信息 + 全部 SQL 结果 + 勾稽校验 + 数据表清单（本地服务与静态导出共用）。"""
    db_path = db_path or DB_PATH
    queries = queries if queries is not None else load_queries()
    meta = dict(meta or META)
    conn = sqlite3.connect(db_path)
    try:
        result = []
        for q in queries:
            cols, rows = run_query(conn, q["sql"])
            item = dict(q)
            item["columns"] = cols
            item["rows"] = rows
            result.append(item)
        checks = etl.reconcile(conn)
        tables = table_stats(conn)
    finally:
        conn.close()
    passed = sum(1 for _, ok, _ in checks if ok)
    generated = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    meta["stats"] = {
        "sql_total": len(result),
        "sql_business": len([q for q in result if q["id"] != "source_ledger"]),
        "reconcile_total": len(checks),
        "reconcile_passed": passed,
        "tables": len(tables),
        "raw_rows": sum(t["rows"] for t in tables if t["table"] != "sources"),
        "generated_at": generated,
    }
    return {
        "meta": meta,
        "queries": result,
        "reconcile": {
            "total": len(checks), "passed": passed,
            "checks": [{"name": n, "ok": bool(ok), "detail": d} for n, ok, d in checks],
        },
        "tables": tables,
        "generated_at": generated,
    }


def ensure_db():
    raw_dir = etl.RAW_DIR
    newest_raw = max(os.path.getmtime(os.path.join(raw_dir, f)) for f in os.listdir(raw_dir) if f.endswith(".csv"))
    if (not os.path.exists(DB_PATH)) or os.path.getmtime(DB_PATH) < newest_raw:
        etl.build_db(DB_PATH)


class Handler(BaseHTTPRequestHandler):
    server_version = "EcomOpsDashboard/1.0"
    queries = []
    cache = {}

    def log_message(self, fmt, *args):  # 静默访问日志
        pass

    def _send(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store" if ctype.startswith("application/json") else "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        try:
            if path in ("/", "/index.html"):
                with open(os.path.join(STATIC_DIR, "index.html"), "rb") as f:
                    self._send(200, f.read(), "text/html; charset=utf-8")
                return
            if path == "/api/meta":
                self._json(META)
                return
            if path == "/api/queries":
                self._json({"meta": META, "queries": self._run_all()})
                return
            if path == "/api/query":
                qid = (qs.get("id") or [""])[0]
                for q in self._run_all():
                    if q["id"] == qid:
                        self._json(q)
                        return
                self._json({"error": "query not found", "id": qid}, 404)
                return
            if path in ("/data/site_data.json", "/api/site_data"):
                self._json(self._site_data())
                return
            if path == "/api/reconcile":
                self._json(self._site_data()["reconcile"])
                return
            if path.startswith("/static/"):
                rel = path[len("/static/"):]
                target = os.path.normpath(os.path.join(STATIC_DIR, rel))
                if not target.startswith(os.path.normpath(STATIC_DIR) + os.sep) or not os.path.isfile(target):
                    self._send(404, b"Not Found", "text/plain; charset=utf-8")
                    return
                ctype = mimetypes.guess_type(target)[0] or "application/octet-stream"
                if target.endswith(".js"):
                    ctype = "application/javascript; charset=utf-8"
                elif target.endswith(".css"):
                    ctype = "text/css; charset=utf-8"
                with open(target, "rb") as f:
                    self._send(200, f.read(), ctype)
                return
            if path == "/favicon.ico":
                self._send(204, b"", "image/x-icon")
                return
            self._send(404, "页面不存在".encode("utf-8"), "text/plain; charset=utf-8")
        except BrokenPipeError:
            pass
        except Exception as exc:  # 返回可读错误，便于排查
            self._json({"error": str(exc)}, 500)

    def _run_all(self):
        if self.cache:
            return self.cache["queries"]
        conn = sqlite3.connect(DB_PATH)
        result = []
        try:
            for q in self.queries:
                cols, rows = run_query(conn, q["sql"])
                item = dict(q)
                item["columns"] = cols
                item["rows"] = rows
                result.append(item)
        finally:
            conn.close()
        self.cache["queries"] = result
        return result

    def _site_data(self):
        if "site" not in self.cache:
            self.cache["site"] = build_site_data(DB_PATH, self.queries, META)
        return self.cache["site"]


def pick_port(host, start):
    for port in range(start, start + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind((host, port))
                return port
            except OSError:
                continue
    raise RuntimeError("未找到可用端口")


def main():
    parser = argparse.ArgumentParser(description="电商运营年报数据分析看板")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    ensure_db()
    Handler.queries = load_queries()
    port = pick_port(args.host, args.port)
    url = f"http://{args.host}:{port}/"
    httpd = ThreadingHTTPServer((args.host, port), Handler)
    print("=" * 62)
    print("  电商运营年报数据分析看板（数据母体：三只松鼠 2025 年年度报告）")
    print(f"  SQL 题数：{len(Handler.queries)}  |  数据库：{DB_PATH}")
    print(f"  服务地址：{url}")
    print("  按 Ctrl+C 停止服务")
    print("=" * 62)
    if not args.no_browser:
        def _open():
            time.sleep(0.8)
            try:
                webbrowser.open(url)
            except Exception:
                pass
        threading.Thread(target=_open, daemon=True).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
