# -*- coding: utf-8 -*-
"""自动化测试：数据勾稽 + 29 条 SQL（28 业务 + 1 溯源）均可执行 + 关键指标与三只松鼠 2025 年报披露一致
+ 站点数据包与静态导出（docs/）可用性。

运行：
    python run_tests.py
"""
import json
import os
import sqlite3
import tempfile
import unittest

import app
import build_static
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

    def rows_dict(self, qid):
        cols, rows = self.results[qid]
        return [dict(zip(cols, r)) for r in rows]

    # ---------- 1. 数据母体与勾稽 ----------
    def test_reconcile_all_pass(self):
        checks = etl.reconcile(self.conn)
        failed = [c for c in checks if not c[1]]
        self.assertEqual(failed, [], f"勾稽校验未通过：{failed}")
        self.assertGreaterEqual(len(checks), 16)

    # ---------- 2. SQL 题库完整性 ----------
    def test_sql_library(self):
        self.assertEqual(len(self.queries), 29)
        business = [q for q in self.queries if q != "source_ledger"]
        self.assertEqual(len(business), 28)
        for qid, (cols, rows) in self.results.items():
            self.assertGreater(len(cols), 0, qid)
            self.assertGreater(len(rows), 0, qid)

    # ---------- 2b. 数据表规模 ----------
    def test_table_counts(self):
        self.assertEqual(self.counts["fin_summary"], 3)
        self.assertEqual(self.counts["product_revenue"], 12)
        self.assertEqual(self.counts["platform_revenue"], 3)
        self.assertEqual(self.counts["distributors"], 6)
        self.assertEqual(self.counts["sources"], 12)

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

    # ---------- 9. 杜邦分析 / 百分比利润表 / 利润桥 ----------
    def test_dupont_decomposition(self):
        data = {r["year"]: r for r in self.rows_dict("dupont_decomposition")}
        self.assertEqual(len(data), 3)
        d25 = data[2025]
        self.assertAlmostEqual(d25["net_margin_pct"], 1.52, places=2)
        self.assertAlmostEqual(d25["asset_turnover_times"], 1.499, places=3)
        self.assertAlmostEqual(d25["equity_multiplier"], 2.345, places=3)
        self.assertAlmostEqual(d25["roe_rebuilt_pct"], 5.36, places=2)
        self.assertAlmostEqual(d25["roe_reported_pct"], 5.39, places=2)
        self.assertAlmostEqual(data[2024]["roe_reported_pct"], 15.18, places=2)
        self.assertAlmostEqual(data[2024]["roe_rebuilt_pct"], 15.27, places=2)
        self.assertAlmostEqual(data[2023]["roe_reported_pct"], 9.12, places=2)
        # 复算 ROE ≈ 净利率 × 周转率 × 权益乘数
        rebuilt = d25["net_margin_pct"] / 100 * d25["asset_turnover_times"] * d25["equity_multiplier"] * 100
        self.assertAlmostEqual(rebuilt, d25["roe_rebuilt_pct"], delta=0.06)

    def test_common_size_income(self):
        data = {r["year"]: r for r in self.rows_dict("common_size_income")}
        c25, c24 = data[2025], data[2024]
        self.assertAlmostEqual(c25["cost_pct"], 75.58, places=2)
        self.assertAlmostEqual(c25["gross_profit_pct"], 24.42, places=2)
        self.assertAlmostEqual(c25["selling_pct"], 19.74, places=2)
        self.assertAlmostEqual(c24["selling_pct"], 17.58, places=2)
        self.assertAlmostEqual(c25["period_expense_pct"], 23.09, places=2)
        self.assertAlmostEqual(c24["period_expense_pct"], 20.00, places=2)
        self.assertAlmostEqual(c25["op_proxy_yi"], 1.36, places=2)
        self.assertAlmostEqual(c25["op_proxy_pct"], 1.33, places=2)
        self.assertAlmostEqual(c24["op_proxy_yi"], 4.52, places=2)
        self.assertAlmostEqual(c25["selling_yi"], 20.11, places=2)
        self.assertAlmostEqual(c25["admin_yi"], 3.00, places=2)
        # 毛利 − 期间费用 = 经营利润代理（金额列）
        self.assertAlmostEqual(c25["gross_profit_yi"] - c25["period_expense_yi"], c25["op_proxy_yi"], delta=0.02)

    def test_profit_bridge(self):
        pb = self.rows_dict("profit_bridge_2025")
        self.assertEqual(len(pb), 5)
        self.assertEqual(pb[0]["kind"], "start")
        self.assertEqual(pb[-1]["kind"], "end")
        self.assertAlmostEqual(pb[0]["value_yi"], 4.08, places=2)
        self.assertAlmostEqual(pb[-1]["value_yi"], 1.55, places=2)
        deltas = [r["value_yi"] for r in pb if r["kind"] == "delta"]
        self.assertAlmostEqual(pb[0]["value_yi"] + sum(deltas), pb[-1]["value_yi"], delta=0.02)
        by_step = {r["step"]: r for r in pb}
        self.assertAlmostEqual(by_step["期间费用增加"]["value_yi"], -2.28, places=2)

    # ---------- 10. 现金流 / 成长 / 集中度 / 品类归因 ----------
    def test_cash_flow_quality(self):
        data = {r["year"]: r for r in self.rows_dict("cash_flow_quality")}
        c25, c24 = data[2025], data[2024]
        self.assertAlmostEqual(c25["ocf_yi"], 2.08, places=2)
        self.assertAlmostEqual(c25["ocf_margin_pct"], 2.05, places=2)
        self.assertAlmostEqual(c25["ocf_to_np"], 1.34, places=2)
        self.assertAlmostEqual(c25["ocf_to_deducted"], 4.22, places=2)
        self.assertAlmostEqual(c25["ocf_yoy_pct"], -65.36, places=2)
        self.assertAlmostEqual(c25["np_yoy_pct"], -61.90, places=2)
        self.assertAlmostEqual(c24["ocf_yi"], 6.02, places=2)
        self.assertAlmostEqual(c24["ocf_to_np"], 1.48, places=2)

    def test_growth_cagr(self):
        data = {r["metric"]: r for r in self.rows_dict("growth_cagr")}
        self.assertAlmostEqual(data["营业收入"]["yoy_2025_pct"], -4.08, places=2)
        self.assertAlmostEqual(data["营业收入"]["cagr_2y_pct"], 19.67, places=2)
        self.assertAlmostEqual(data["归母净利润"]["cagr_2y_pct"], -15.93, places=2)
        self.assertAlmostEqual(data["扣非净利润"]["cagr_2y_pct"], -30.27, places=2)
        self.assertAlmostEqual(data["经营现金流净额"]["cagr_2y_pct"], -21.02, places=2)

    def test_concentration_index(self):
        data = {r["scope"]: r for r in self.rows_dict("concentration_index")}
        cus = data["前五大客户（销售）"]
        self.assertAlmostEqual(cus["cr1_pct"], 20.69, places=2)
        self.assertAlmostEqual(cus["crn_pct"], 54.02, places=2)
        self.assertAlmostEqual(cus["hhi_topn"], 764.88, places=2)
        sup = data["前五大供应商（采购）"]
        self.assertAlmostEqual(sup["cr1_pct"], 3.99, places=2)
        self.assertAlmostEqual(sup["crn_pct"], 12.63, places=2)
        self.assertAlmostEqual(sup["hhi_topn"], 35.45, places=2)
        plat = data["已披露三大平台（销售）"]
        self.assertEqual(plat["top_n"], 3)
        self.assertAlmostEqual(plat["cr1_pct"], 22.30, places=2)
        self.assertAlmostEqual(plat["crn_pct"], 54.02, places=2)
        self.assertAlmostEqual(plat["hhi_topn"], 1002.41, places=2)

    def test_category_growth_contribution(self):
        data = {r["product"]: r for r in self.rows_dict("category_growth_contribution")}
        self.assertEqual(len(data), 6)
        self.assertAlmostEqual(data["坚果"]["revenue_2024_yi"], 53.66, places=2)
        self.assertAlmostEqual(data["坚果"]["delta_yi"], -5.43, places=2)
        self.assertAlmostEqual(data["坚果"]["yoy_pct"], -10.12, places=2)
        self.assertAlmostEqual(data["坚果"]["contribution_pct"], 125.41, places=2)
        self.assertAlmostEqual(data["烘焙"]["delta_yi"], 3.90, places=2)
        self.assertAlmostEqual(data["烘焙"]["contribution_pct"], -90.01, places=2)
        self.assertAlmostEqual(sum(r["delta_yi"] for r in data.values()), -4.33, delta=0.02)
        self.assertAlmostEqual(sum(r["share_2025_pct"] for r in data.values()), 100.0, delta=0.03)

    def test_category_gross_profit(self):
        data = {r["product"]: r for r in self.rows_dict("category_gross_profit")}
        self.assertEqual(len(data), 4)
        self.assertAlmostEqual(data["坚果"]["gross_profit_yi"], 10.54, places=2)
        self.assertAlmostEqual(data["坚果"]["share_of_total_gp_pct"], 42.35, places=2)
        self.assertAlmostEqual(data["坚果"]["gross_margin_pct"], 21.85, places=2)
        self.assertAlmostEqual(data["烘焙"]["gross_margin_pct"], 25.72, places=2)
        self.assertAlmostEqual(sum(r["gross_profit_yi"] for r in data.values()), 21.91, delta=0.02)

    def test_channel_profit_contribution(self):
        data = {r["channel"]: r for r in self.rows_dict("channel_profit_contribution")}
        on, off = data["线上销售"], data["线下销售"]
        self.assertAlmostEqual(on["revenue_yi"], 71.76, places=2)
        self.assertAlmostEqual(on["gross_profit_yi"], 20.44, places=2)
        self.assertAlmostEqual(on["gp_share_pct"], 82.14, places=2)
        self.assertAlmostEqual(on["gross_margin_pct"], 28.48, places=2)
        self.assertAlmostEqual(off["gross_margin_pct"], 14.75, places=2)
        self.assertAlmostEqual(on["gp_share_pct"] + off["gp_share_pct"], 100.0, delta=0.02)

    # ---------- 11. 费用桥 / 季度利润 / 存货桥 / 线下经济 / 经销商 ----------
    def test_expense_bridge(self):
        data = {r["item"]: r for r in self.rows_dict("expense_bridge")}
        sell, adm, total = data["销售费用"], data["管理费用"], data["期间费用合计"]
        self.assertAlmostEqual(sell["y2025_yi"], 20.11, places=2)
        self.assertAlmostEqual(sell["change_yi"], 1.43, places=2)
        self.assertAlmostEqual(sell["growth_pct"], 7.67, places=2)
        self.assertAlmostEqual(sell["ratio_2025_pct"], 19.74, places=2)
        self.assertAlmostEqual(adm["change_yi"], 0.78, places=2)
        self.assertAlmostEqual(adm["growth_pct"], 35.45, places=2)
        self.assertAlmostEqual(total["change_yi"], 2.28, places=2)
        self.assertAlmostEqual(total["growth_pct"], 10.76, places=2)
        self.assertAlmostEqual(total["ratio_2025_pct"], 23.09, places=2)
        items = [r for k, r in data.items() if k != "期间费用合计"]
        self.assertAlmostEqual(sum(r["change_yi"] for r in items), total["change_yi"], delta=0.02)

    def test_quarterly_profit_quality(self):
        data = self.rows_dict("quarterly_profit_quality")
        self.assertEqual(len(data), 4)
        self.assertAlmostEqual(data[0]["net_profit_yi"], 2.39, places=2)
        self.assertAlmostEqual(data[0]["np_share_pct"], 153.85, places=2)
        self.assertAlmostEqual(data[0]["seasonal_index"], 146.2, places=1)
        self.assertAlmostEqual(data[1]["net_profit_yi"], -1.01, places=2)
        self.assertAlmostEqual(data[1]["deducted_yi"], -1.12, places=2)
        self.assertLess(data[3]["net_profit_yi"], 0)
        self.assertAlmostEqual(sum(r["net_profit_yi"] for r in data), 1.55, delta=0.02)

    def test_inventory_bridge(self):
        inv = self.row_dict("inventory_bridge")
        self.assertAlmostEqual(inv["inventory_2024_yi"], 20.83, places=2)
        self.assertAlmostEqual(inv["inventory_2025_yi"], 17.84, places=2)
        self.assertAlmostEqual(inv["change_yi"], -2.99, places=2)
        self.assertAlmostEqual(inv["change_pct"], -14.37, places=2)
        self.assertAlmostEqual(inv["inventory_to_revenue_2025_pct"], 17.51, places=2)
        self.assertAlmostEqual(inv["inventory_to_revenue_2024_pct"], 19.61, places=2)
        self.assertAlmostEqual(inv["provision_yi"], 0.12, places=2)
        self.assertAlmostEqual(inv["provision_ratio_pct"], 0.65, places=2)
        self.assertAlmostEqual(inv["turnover_days"], 90.4, places=1)

    def test_offline_economics(self):
        off = self.row_dict("offline_economics")
        self.assertEqual(off["stores"], 366)
        self.assertEqual(off["direct_stores"], 68)
        self.assertEqual(off["franchise_stores"], 298)
        self.assertAlmostEqual(off["store_revenue_yi"], 3.49, places=2)
        self.assertAlmostEqual(off["distribution_revenue_yi"], 25.28, places=2)
        self.assertAlmostEqual(off["offline_channel_revenue_yi"], 30.13, places=2)
        self.assertAlmostEqual(off["other_offline_yi"], 1.36, places=2)
        self.assertAlmostEqual(off["revenue_per_store_wan"], 95.36, places=2)
        self.assertAlmostEqual(off["snack_store_per_store_wan"], 96.64, places=2)
        self.assertAlmostEqual(off["hall_revenue_per_store_wan"], 211.11, places=2)
        self.assertAlmostEqual(off["distribution_share_of_offline_pct"], 83.91, places=2)
        self.assertAlmostEqual(off["store_share_of_offline_pct"], 11.58, places=2)
        self.assertAlmostEqual(off["store_revenue_yi"] + off["distribution_revenue_yi"] + off["other_offline_yi"],
                               off["offline_channel_revenue_yi"], delta=0.02)

    def test_distributor_health(self):
        data = {r["region"]: r for r in self.rows_dict("distributor_health")}
        total, east, west = data["合计"], data["东部区域"], data["西部区域"]
        self.assertEqual(total["begin_count"], 1871)
        self.assertEqual(total["end_count"], 1691)
        self.assertEqual(total["net_change"], -180)
        self.assertAlmostEqual(total["net_change_pct"], -9.62, places=2)
        self.assertAlmostEqual(total["attrition_rate_pct"], 30.44, places=2)
        self.assertEqual(east["net_change"], 76)
        self.assertAlmostEqual(east["net_change_pct"], 13.57, places=2)
        self.assertEqual(west["net_change"], -139)
        self.assertAlmostEqual(west["attrition_rate_pct"], 48.59, places=2)
        self.assertEqual(total["added"] - total["removed"], total["net_change"])

    # ---------- 12. 站点数据包与静态导出 ----------
    def test_build_site_data(self):
        data = app.build_site_data(self.db, app.load_queries(), app.META)
        self.assertEqual(len(data["queries"]), 29)
        self.assertEqual(data["reconcile"]["total"], 16)
        self.assertEqual(data["reconcile"]["passed"], 16)
        self.assertEqual(len(data["tables"]), 14)
        st = data["meta"]["stats"]
        self.assertEqual(st["sql_total"], 29)
        self.assertEqual(st["sql_business"], 28)
        self.assertEqual(st["reconcile_passed"], 16)
        ids = {q["id"] for q in data["queries"]}
        for qid in ("dupont_decomposition", "profit_bridge_2025", "category_growth_contribution",
                    "expense_bridge", "inventory_bridge", "offline_economics", "distributor_health"):
            self.assertIn(qid, ids)

    def test_build_static_export(self):
        with tempfile.TemporaryDirectory() as out:
            data = build_static.export(out)
            for rel in ("index.html", ".nojekyll", "data/site_data.json", "static/style.css", "static/core.js",
                        "static/app.js", "static/vendor/echarts.min.js"):
                self.assertTrue(os.path.isfile(os.path.join(out, rel)), rel)
            with open(os.path.join(out, "data", "site_data.json"), encoding="utf-8") as f:
                packed = json.load(f)
            self.assertEqual(len(packed["queries"]), len(data["queries"]))
            self.assertEqual(packed["reconcile"]["passed"], 16)
            with open(os.path.join(out, "index.html"), encoding="utf-8") as f:
                html = f.read()
            self.assertIn('href="static/style.css"', html)   # 相对路径，兼容 GitHub Pages 子路径
            self.assertNotIn('href="/static/', html)


if __name__ == "__main__":
    unittest.main(verbosity=2)
