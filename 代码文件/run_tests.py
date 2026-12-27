# -*- coding: utf-8 -*-
"""自动化测试：数据勾稽 + 15 条 SQL 均可执行 + 关键 KPI 与年报披露一致。

运行：
    python run_tests.py
"""
import os
import sqlite3
import tempfile
import unittest

import app
import etl


class TestAnnualReportDashboard(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmpdir = tempfile.TemporaryDirectory()
        cls.db = os.path.join(cls.tmpdir.name, "test_ops.db")
        cls.counts = etl.build_db(cls.db)
        cls.conn = sqlite3.connect(cls.db)
        cls.queries = {q["id"]: q for q in app.load_queries()}
        cls.results = {}
        for qid, q in cls.queries.items():
            cols, rows = app.run_query(cls.conn, q["sql"])
            cls.results[qid] = (cols, rows)

    @classmethod
    def tearDownClass(cls):
        cls.conn.close()
        cls.tmpdir.cleanup()

    def row_dict(self, qid, index=0):
        cols, rows = self.results[qid]
        return dict(zip(cols, rows[index]))

    # ---------- 1. 数据母体与勾稽 ----------
    def test_reconcile_all_pass(self):
        checks = etl.reconcile(self.conn)
        failed = [c for c in checks if not c[1]]
        self.assertEqual(failed, [], f"勾稽校验未通过：{failed}")
        self.assertGreaterEqual(len(checks), 16)

    # ---------- 2. SQL 题库完整性 ----------
    def test_sql_library(self):
        self.assertEqual(len(self.queries), 15)
        business = [q for q in self.queries if q != "source_ledger"]
        self.assertEqual(len(business), 14)
        for qid, (cols, rows) in self.results.items():
            self.assertGreater(len(cols), 0, qid)
            self.assertGreater(len(rows), 0, qid)

    # ---------- 3. 核心 KPI 复算 = 年报披露值 ----------
    def test_kpi_overview(self):
        k = self.row_dict("kpi_overview")
        self.assertAlmostEqual(k["revenue_yi"], 101.89, places=2)
        self.assertAlmostEqual(k["revenue_yoy_pct"], -4.08, places=2)
        self.assertAlmostEqual(k["net_profit_yi"], 1.55, places=2)
        self.assertAlmostEqual(k["net_profit_yoy_pct"], -61.90, places=2)
        self.assertAlmostEqual(k["deducted_yi"], 0.49, places=2)
        self.assertAlmostEqual(k["deducted_yoy_pct"], -84.53, places=2)
        self.assertAlmostEqual(k["gross_margin_pct"], 24.42, places=2)
        self.assertAlmostEqual(k["gross_margin_2024_pct"], 24.25, places=2)
        self.assertAlmostEqual(k["selling_ratio_pct"], 19.74, places=2)
        self.assertAlmostEqual(k["ocf_yi"], 2.08, places=2)
        self.assertAlmostEqual(k["ocf_yoy_pct"], -65.36, places=2)
        self.assertAlmostEqual(k["inventory_days"], 90.4, places=1)
        self.assertAlmostEqual(k["online_share_pct"], 70.43, places=2)

    # ---------- 4. 季度合计 = 年度 ----------
    def test_quarterly_ties(self):
        cols, rows = self.results["quarterly_2025"]
        data = [dict(zip(cols, r)) for r in rows]
        self.assertEqual(len(data), 4)
        self.assertAlmostEqual(sum(r["revenue_yi"] for r in data), 101.89, delta=0.02)
        self.assertAlmostEqual(sum(r["net_profit_yi"] for r in data), 1.55, delta=0.02)
        self.assertAlmostEqual(sum(r["revenue_share_pct"] for r in data), 100.0, delta=0.02)
        self.assertLess(data[1]["net_profit_yi"], 0)  # Q2 亏损
        self.assertGreater(data[0]["revenue_share_pct"], 36)  # Q1 占全年 36.54%

    # ---------- 5. 渠道结构 ----------
    def test_channel_mix(self):
        cols, rows = self.results["channel_mix"]
        data = [dict(zip(cols, r)) for r in rows]
        total = [r for r in data if r["channel"] == "合计"][0]
        parts = [r for r in data if r["channel"] != "合计"]
        self.assertEqual(len(parts), 5)
        self.assertAlmostEqual(sum(r["revenue"] for r in parts), total["revenue"], delta=1.0)
        self.assertAlmostEqual(total["revenue"] / 1e8, 101.89, places=2)
        self.assertEqual(data[0]["channel"], "抖音")  # 第一平台按收入倒序
        self.assertAlmostEqual(data[0]["share_total_pct"], 22.30, places=2)
        self.assertAlmostEqual([r for r in data if r["channel"] == "线下销售"][0]["share_total_pct"], 29.57, places=2)

    def test_channel_margin(self):
        cols, rows = self.results["channel_margin"]
        data = {r[0]: dict(zip(cols, r)) for r in rows}
        self.assertAlmostEqual(data["线上销售"]["gross_margin_pct"], 28.48, places=2)
        self.assertAlmostEqual(data["线下销售"]["gross_margin_pct"], 14.75, places=2)
        self.assertAlmostEqual(data["线上销售"]["revenue_yoy_pct"], -3.11, places=2)
        self.assertAlmostEqual(data["线下销售"]["revenue_yoy_pct"], -6.30, places=2)
        self.assertAlmostEqual(data["线上销售"]["revenue_2024_yi"], 74.07, places=2)

    # ---------- 6. 商品 / 品牌 ----------
    def test_product_structure(self):
        cols, rows = self.results["product_structure"]
        data = [dict(zip(cols, r)) for r in rows]
        self.assertEqual(len(data), 6)
        self.assertEqual(data[0]["product"], "坚果")
        self.assertAlmostEqual(sum(r["share_total_pct"] for r in data), 100.0, delta=0.02)
        self.assertAlmostEqual(sum(r["revenue_yi"] for r in data), 101.89, delta=0.02)
        d = {r["product"]: r for r in data}
        self.assertAlmostEqual(d["烘焙"]["revenue_yoy_pct"], 25.97, places=2)
        self.assertAlmostEqual(d["烘焙"]["gross_margin_pct"], 25.72, places=2)
        self.assertIsNone(d["果干"]["gross_margin_pct"])  # 未披露成本
        self.assertAlmostEqual(d["坚果"]["revenue_yoy_pct"], -10.12, places=2)

    def test_brand_mix(self):
        cols, rows = self.results["brand_mix"]
        data = {r[0]: dict(zip(cols, r)) for r in rows}
        self.assertAlmostEqual(data["三只松鼠"]["share_pct"], 89.48, places=2)
        self.assertAlmostEqual(data["小鹿蓝蓝"]["revenue_yi"], 8.33, places=2)

    # ---------- 7. 费用与利润质量 ----------
    def test_expense_ratios(self):
        cols, rows = self.results["expense_ratios"]
        data = {r[0]: dict(zip(cols, r)) for r in rows}
        self.assertAlmostEqual(data["销售费用"]["ratio_2025_pct"], 19.74, places=2)
        self.assertAlmostEqual(data["销售费用"]["ratio_2024_pct"], 17.58, places=2)
        self.assertAlmostEqual(data["管理费用"]["yoy_pct"], 35.45, places=2)
        self.assertAlmostEqual(data["研发费用"]["ratio_2025_pct"], 0.32, places=2)

    def test_profit_quality(self):
        cols, rows = self.results["profit_quality"]
        data = {r[0]: dict(zip(cols, r)) for r in rows}
        self.assertAlmostEqual(data[2025]["deducted_to_np_pct"], 31.80, places=2)
        self.assertAlmostEqual(data[2025]["subsidy_to_np_pct"], 64.76, places=2)
        self.assertAlmostEqual(data[2025]["ocf_to_np"], 1.34, places=2)
        self.assertAlmostEqual(data[2024]["deducted_to_np_pct"], 78.32, places=2)
        self.assertAlmostEqual(data[2024]["subsidy_to_np_pct"], 20.07, places=2)

    # ---------- 8. 存货与集中度 ----------
    def test_inventory(self):
        inv = self.row_dict("inventory_turnover")
        self.assertAlmostEqual(inv["turnover_times"], 3.98, places=2)
        self.assertAlmostEqual(inv["turnover_days"], 90.4, places=1)
        self.assertAlmostEqual(inv["provision_ratio_pct"], 0.65, places=2)
        self.assertAlmostEqual(inv["closing_inventory_yi"], 17.84, places=2)
        self.assertAlmostEqual(inv["avg_inventory_yi"], 19.34, places=2)

    def test_customer_and_supplier(self):
        c_cols, c_rows = self.results["customer_concentration"]
        c = [dict(zip(c_cols, r)) for r in c_rows]
        self.assertEqual(len(c), 5)
        self.assertAlmostEqual(c[-1]["cumulative_share_pct"], 54.02, places=2)
        self.assertAlmostEqual(c[0]["amount_yi"], 23.82, places=2)
        s_cols, s_rows = self.results["supplier_concentration"]
        s = [dict(zip(s_cols, r)) for r in s_rows]
        self.assertAlmostEqual(s[-1]["cumulative_share_pct"], 12.63, places=2)

    def test_store_and_distributors(self):
        cols, rows = self.results["store_overview"]
        data = [dict(zip(cols, r)) for r in rows]
        d = {(r["metric"], r["item"]): r for r in data}
        self.assertAlmostEqual(d[("门店数量", "合计")]["display_value"], 366, places=0)
        self.assertAlmostEqual(d[("门店数量", "直营")]["display_value"], 68, places=0)
        self.assertAlmostEqual(d[("门店数量", "加盟")]["display_value"], 298, places=0)
        self.assertAlmostEqual(d[("门店收入", "门店合计")]["display_value"], 3.49, places=2)
        self.assertAlmostEqual(d[("分销收入", "整体分销业务")]["display_value"], 25.28, places=2)
        cols, rows = self.results["distributor_flow"]
        dis = {r[0]: dict(zip(cols, r)) for r in rows}
        self.assertEqual(dis["合计"]["end_count"], 1691)
        self.assertEqual(dis["合计"]["net_change"], -180)
        self.assertEqual(dis["东部区域"]["net_change"], 76)

    def test_source_ledger(self):
        cols, rows = self.results["source_ledger"]
        self.assertEqual(len(rows), 12)
        for r in rows:
            d = dict(zip(cols, r))
            self.assertTrue(d["url"].startswith("https://"))
            self.assertTrue(d["section"])
            self.assertTrue(d["retrieved_at"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
