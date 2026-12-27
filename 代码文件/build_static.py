# -*- coding: utf-8 -*-
"""静态站点导出：把看板导出为纯静态文件到仓库根目录 docs/，用于 GitHub Pages 公网发布。

用法：
    python build_static.py

产物（docs/）：
    index.html                 页面外壳（相对路径引用 static/ 与 data/）
    static/style.css|core.js|app.js|vendor/echarts.min.js
    data/site_data.json        全部 SQL 查询结果 + 勾稽校验 + 数据表清单（前端唯一数据源）
    .nojekyll                  关闭 GitHub Pages 的 Jekyll 处理
"""
import json
import os
import shutil
import sys

import app

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(BASE_DIR)
DOCS_DIR = os.path.join(REPO_ROOT, "docs")
STATIC_FILES = ["index.html", "style.css", "core.js", "app.js", "vendor/echarts.min.js"]


def export(docs_dir=DOCS_DIR):
    app.ensure_db()
    data = app.build_site_data()
    if os.path.isdir(docs_dir):
        shutil.rmtree(docs_dir)
    for rel in STATIC_FILES:
        src = os.path.join(app.STATIC_DIR, rel)
        # index.html 放站点根目录；样式/脚本/图表库放 static/ 子目录（与页面内相对路径一致）
        dst = os.path.join(docs_dir, rel) if rel == "index.html" else os.path.join(docs_dir, "static", rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
    os.makedirs(os.path.join(docs_dir, "data"), exist_ok=True)
    with open(os.path.join(docs_dir, "data", "site_data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(docs_dir, ".nojekyll"), "w", encoding="utf-8"):
        pass
    return data


def total_size(path):
    size, files = 0, 0
    for root, _dirs, names in os.walk(path):
        for n in names:
            files += 1
            size += os.path.getsize(os.path.join(root, n))
    return files, size


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    data = export()
    files, size = total_size(DOCS_DIR)
    st = data["meta"]["stats"]
    print("静态站点已导出：", DOCS_DIR)
    print("  查询：%d 条（业务 %d） · 勾稽：%d/%d 通过 · 数据表：%d 张" % (
        st["sql_total"], st["sql_business"], st["reconcile_passed"], st["reconcile_total"], st["tables"]))
    print("  文件：%d 个 · 合计 %.1f KB" % (files, size / 1024.0))
    print("  入口：docs/index.html（需通过 HTTP 访问以加载 data/site_data.json）")
