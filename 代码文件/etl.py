# -*- coding: utf-8 -*-
"""ETL：把年报摘录 CSV（数据母体）装载为 SQLite 数据库，并输出勾稽校验结果。

用法：
    python etl.py            # 重建 data/ecommerce_ops.db 并打印校验结果
    python etl.py --quiet    # 静默模式（供 app.py 调用）
"""
import csv
import os
import sqlite3
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
DEFAULT_DB = os.path.join(BASE_DIR, "data", "ecommerce_ops.db")

# 表结构：表名 -> (CSV 文件, 列定义, 主键)
SCHEMA = {
    "fin_summary": (
        "fin_summary.csv",
        "year INTEGER PRIMARY KEY, revenue REAL, net_profit_parent REAL, net_profit_deducted REAL, "
        "ocf REAL, eps_basic REAL, roe_weighted REAL, total_assets REAL, net_assets_parent REAL, operating_cost REAL",
        ["year", "revenue", "net_profit_parent", "net_profit_deducted", "ocf", "eps_basic",
         "roe_weighted", "total_assets", "net_assets_parent", "operating_cost"],
    ),
    "quarterly_2025": (
        "quarterly_2025.csv",
        "year INTEGER, quarter INTEGER, revenue REAL, net_profit_parent REAL, net_profit_deducted REAL, "
        "PRIMARY KEY (year, quarter)",
        ["year", "quarter", "revenue", "net_profit_parent", "net_profit_deducted"],
    ),
    "channel_revenue": (
        "channel_revenue.csv",
        "year INTEGER, channel TEXT, revenue REAL, cost REAL, PRIMARY KEY (year, channel)",
        ["year", "channel", "revenue", "cost"],
    ),
    "platform_revenue": (
        "platform_revenue.csv",
        "year INTEGER, platform TEXT, revenue REAL, share_total_pct REAL, PRIMARY KEY (year, platform)",
        ["year", "platform", "revenue", "share_total_pct"],
    ),
    "product_revenue": (
        "product_revenue.csv",
        "year INTEGER, product TEXT, revenue REAL, cost REAL, share_total_pct REAL, PRIMARY KEY (year, product)",
        ["year", "product", "revenue", "cost", "share_total_pct"],
    ),
    "brand_revenue": (
        "brand_revenue.csv",
        "year INTEGER, brand TEXT, revenue REAL, share_pct REAL, PRIMARY KEY (year, brand)",
        ["year", "brand", "revenue", "share_pct"],
    ),
    "expenses": (
        "expenses.csv",
        "year INTEGER PRIMARY KEY, selling REAL, admin REAL, finance REAL, rd REAL",
        ["year", "selling", "admin", "finance", "rd"],
    ),
    "non_recurring": (
        "non_recurring.csv",
        "year INTEGER PRIMARY KEY, government_subsidy REAL",
        ["year", "government_subsidy"],
    ),
    "inventory": (
        "inventory.csv",
        "year INTEGER PRIMARY KEY, closing_net REAL, closing_gross REAL, provision REAL, opening_net REAL",
        ["year", "closing_net", "closing_gross", "provision", "opening_net"],
    ),
    "store_ops": (
        "store_ops.csv",
        "metric TEXT, item TEXT, value REAL, unit TEXT, note TEXT, PRIMARY KEY (metric, item)",
        ["metric", "item", "value", "unit", "note"],
    ),
    "distributors": (
        "distributors.csv",
        "region TEXT PRIMARY KEY, begin_count INTEGER, added INTEGER, removed INTEGER, end_count INTEGER",
        ["region", "begin_count", "added", "removed", "end_count"],
    ),
    "customers": (
        "customers.csv",
        "rank INTEGER PRIMARY KEY, amount REAL, share_pct REAL",
        ["rank", "amount", "share_pct"],
    ),
    "suppliers": (
        "suppliers.csv",
        "rank INTEGER PRIMARY KEY, amount REAL, share_pct REAL",
        ["rank", "amount", "share_pct"],
    ),
    "sources": (
        "sources.csv",
        "id INTEGER PRIMARY KEY, dataset TEXT, period TEXT, section TEXT, pdf_page TEXT, url TEXT, retrieved_at TEXT, note TEXT",
        ["id", "dataset", "period", "section", "pdf_page", "url", "retrieved_at", "note"],
    ),
}

INT_COLUMNS = {"year", "quarter", "rank", "begin_count", "added", "removed", "end_count", "id"}


def _convert(col, val):
    val = (val or "").strip()
    if val == "":
        return None
    if col in INT_COLUMNS:
        return int(float(val))
    if col in ("revenue", "net_profit_parent", "net_profit_deducted", "ocf", "eps_basic", "roe_weighted",
               "total_assets", "net_assets_parent", "operating_cost", "cost", "share_total_pct", "share_pct",
               "selling", "admin", "finance", "rd", "government_subsidy", "closing_net", "closing_gross",
               "provision", "opening_net", "value", "amount"):
        return float(val)
    return val


def build_db(db_path=None):
    """重建 SQLite 数据库。返回 {表名: 行数}。"""
    db_path = db_path or DEFAULT_DB
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    if os.path.exists(db_path):
        os.remove(db_path)
    conn = sqlite3.connect(db_path)
    counts = {}
    with conn:
        for table, (csv_name, ddl, cols) in SCHEMA.items():
            conn.execute(f"CREATE TABLE {table} ({ddl})")
            path = os.path.join(RAW_DIR, csv_name)
            with open(path, "r", encoding="utf-8-sig", newline="") as f:
                reader = csv.reader(f)
                header = next(reader)
                if header != cols:
                    raise ValueError(f"{csv_name} 表头与预期不一致：{header} != {cols}")
                rows = [tuple(_convert(c, v) for c, v in zip(cols, row)) for row in reader if row]
            marks = ",".join(["?"] * len(cols))
            conn.executemany(f"INSERT INTO {table} VALUES ({marks})", rows)
            counts[table] = len(rows)
    conn.close()
    return counts


def _scalar(conn, sql, args=()):
    return conn.execute(sql, args).fetchone()[0]


def reconcile(conn, tol=0.01):
    """勾稽校验：同一指标在不同报表/维度下的合计必须一致。返回 [(检查名, 是否通过, 说明)]"""
    checks = []

    def add(name, ok, detail=""):
        checks.append((name, bool(ok), detail))

    rev25 = _scalar(conn, "SELECT revenue FROM fin_summary WHERE year=2025")
    rev24 = _scalar(conn, "SELECT revenue FROM fin_summary WHERE year=2024")
    cost25 = _scalar(conn, "SELECT operating_cost FROM fin_summary WHERE year=2025")

    # 1. 分产品收入合计 = 营业收入
    p25 = _scalar(conn, "SELECT SUM(revenue) FROM product_revenue WHERE year=2025")
    add("分产品收入合计=2025营业收入", abs(p25 - rev25) <= tol, f"{p25:,.2f} vs {rev25:,.2f}")
    # 2. 线上+线下 = 营业收入
    c25 = _scalar(conn, "SELECT SUM(revenue) FROM channel_revenue WHERE year=2025")
    add("线上+线下收入=2025营业收入", abs(c25 - rev25) <= tol, f"{c25:,.2f} vs {rev25:,.2f}")
    # 3. 分品牌收入合计 = 营业收入（年报以亿元两位小数列示，容差放宽到 0.01 亿元）
    b25 = _scalar(conn, "SELECT SUM(revenue) FROM brand_revenue WHERE year=2025")
    add("分品牌收入合计=2025营业收入", abs(b25 - rev25) <= 1e6, f"{b25:,.0f} vs {rev25:,.0f}")
    # 4. 分季度合计 = 年度
    for col, label in (("revenue", "营业收入"), ("net_profit_parent", "归母净利润"), ("net_profit_deducted", "扣非净利润")):
        annual = _scalar(conn, f"SELECT {col} FROM fin_summary WHERE year=2025")
        qsum = _scalar(conn, f"SELECT SUM({col}) FROM quarterly_2025 WHERE year=2025")
        add(f"四季度{label}合计=年度{label}", abs(qsum - annual) <= tol, f"{qsum:,.2f} vs {annual:,.2f}")
    # 5. 毛利率 = (营业收入-营业成本)/营业收入，年报披露 24.42%
    gm = (rev25 - cost25) / rev25 * 100
    add("2025毛利率复算=年报披露24.42%", abs(gm - 24.42) <= 0.01, f"复算 {gm:.2f}%")
    # 6. 线上毛利率复算 = 28.48%
    online_rev, online_cost = conn.execute(
        "SELECT revenue, cost FROM channel_revenue WHERE year=2025 AND channel='线上销售'").fetchone()
    online_gm = (online_rev - online_cost) / online_rev * 100
    add("2025线上毛利率复算=年报披露28.48%", abs(online_gm - 28.48) <= 0.01, f"复算 {online_gm:.2f}%")
    # 7. 存货：账面余额 - 跌价准备 = 账面价值
    gross, prov, net = conn.execute(
        "SELECT closing_gross, provision, closing_net FROM inventory WHERE year=2025").fetchone()
    add("存货账面余额-跌价准备=账面价值", abs((gross - prov) - net) <= tol, f"{gross - prov:,.2f} vs {net:,.2f}")
    # 8. 门店：直营+加盟=366
    direct = _scalar(conn, "SELECT value FROM store_ops WHERE metric='门店数量' AND item='直营'")
    join = _scalar(conn, "SELECT value FROM store_ops WHERE metric='门店数量' AND item='加盟'")
    total = _scalar(conn, "SELECT value FROM store_ops WHERE metric='门店数量' AND item='合计'")
    add("门店直营+加盟=合计366家", abs(direct + join - total) <= 0, f"{direct:.0f}+{join:.0f}={total:.0f}")
    # 9. 经销商：期初+增加-减少=期末（逐区域）
    bad = conn.execute("SELECT region FROM distributors WHERE begin_count+added-removed<>end_count").fetchall()
    add("各区域经销商期初+增加-减少=期末", not bad, f"异常区域：{bad}" if bad else "5个区域全部通过")
    begin_sum = _scalar(conn, "SELECT SUM(begin_count) FROM distributors WHERE region<>'合计'")
    end_sum = _scalar(conn, "SELECT SUM(end_count) FROM distributors WHERE region<>'合计'")
    add("经销商区域期初合计=1871、期末合计=1691",
        begin_sum == 1871 and end_sum == 1691, f"期初 {begin_sum}，期末 {end_sum}")
    # 10. 前五大客户金额合计 = 62.18 亿元；占比合计 = 54.02%
    cus_amt = _scalar(conn, "SELECT SUM(amount) FROM customers")
    cus_share = _scalar(conn, "SELECT SUM(share_pct) FROM customers")
    add("前五大客户金额合计=6,218,336,578.07、占比合计=54.02%",
        abs(cus_amt - 6218336578.07) <= tol and abs(cus_share - 54.02) <= tol,
        f"{cus_amt:,.2f} / {cus_share:.2f}%")
    # 11. 前五大供应商金额合计 = 881,737,270.92；占比合计 = 12.63%
    sup_amt = _scalar(conn, "SELECT SUM(amount) FROM suppliers")
    sup_share = _scalar(conn, "SELECT SUM(share_pct) FROM suppliers")
    add("前五大供应商金额合计=881,737,270.92、占比合计=12.63%",
        abs(sup_amt - 881737270.92) <= tol and abs(sup_share - 12.63) <= tol,
        f"{sup_amt:,.2f} / {sup_share:.2f}%")
    # 12. 前五名客户占比 54.02% 与年报披露一致（占比口径为年度销售总额）
    add("前五大客户合计占比=年报披露54.02%", abs(cus_share - 54.02) <= 0.011, f"{cus_share:.2f}%")
    # 13. 三年营收增速复算
    g25 = (rev25 / rev24 - 1) * 100
    add("2025营业收入同比复算=-4.08%", abs(g25 - (-4.08)) <= 0.011, f"复算 {g25:.2f}%")
    return checks


def main():
    quiet = "--quiet" in sys.argv
    counts = build_db()
    if quiet:
        return
    print("数据库已生成：", DEFAULT_DB)
    for t, n in counts.items():
        print(f"  {t:<16} {n} 行")
    conn = sqlite3.connect(DEFAULT_DB)
    checks = reconcile(conn)
    conn.close()
    passed = sum(1 for _, ok, _ in checks if ok)
    print(f"\n勾稽校验：{passed}/{len(checks)} 通过")
    for name, ok, detail in checks:
        print(("  [PASS] " if ok else "  [FAIL] ") + name + "  | " + detail)
    if passed != len(checks):
        sys.exit(1)


if __name__ == "__main__":
    main()
