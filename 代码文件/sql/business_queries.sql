-- 电商运营年报数据分析看板 · 业务 SQL 题库
-- 数据母体：三只松鼠股份有限公司《2025 年年度报告》（公开披露，2026-04-29）
-- 说明：看板所有数字均由下列 SQL 在 SQLite 中实时计算，不写死结果。
-- 约定：金额列名以 _yi 结尾表示“亿元”（÷1e8），比率列名以 _pct 结尾表示百分比。

-- @id: kpi_overview
-- @title: 核心KPI总览（2025 vs 2024）
-- @desc: 一条 SQL 算出营收、归母、扣非、毛利率、净利率、销售费用率、经营现金流、存货周转天数与线上占比
WITH inv AS (
  SELECT closing_net, opening_net,
         (closing_net + opening_net) / 2.0 AS avg_inventory
  FROM inventory WHERE year = 2025
),
online AS (
  SELECT revenue FROM channel_revenue WHERE year = 2025 AND channel = '线上销售'
)
SELECT
  ROUND(f25.revenue / 1e8, 2) AS revenue_yi,
  ROUND((f25.revenue / f24.revenue - 1) * 100, 2) AS revenue_yoy_pct,
  ROUND(f25.net_profit_parent / 1e8, 2) AS net_profit_yi,
  ROUND((f25.net_profit_parent / f24.net_profit_parent - 1) * 100, 2) AS net_profit_yoy_pct,
  ROUND(f25.net_profit_deducted / 1e8, 2) AS deducted_yi,
  ROUND((f25.net_profit_deducted / f24.net_profit_deducted - 1) * 100, 2) AS deducted_yoy_pct,
  ROUND((f25.revenue - f25.operating_cost) / f25.revenue * 100, 2) AS gross_margin_pct,
  ROUND((f24.revenue - f24.operating_cost) / f24.revenue * 100, 2) AS gross_margin_2024_pct,
  ROUND(f25.net_profit_parent / f25.revenue * 100, 2) AS net_margin_pct,
  ROUND(e25.selling / f25.revenue * 100, 2) AS selling_ratio_pct,
  ROUND(f25.ocf / 1e8, 2) AS ocf_yi,
  ROUND((f25.ocf / f24.ocf - 1) * 100, 2) AS ocf_yoy_pct,
  ROUND(360.0 * inv.avg_inventory / f25.operating_cost, 1) AS inventory_days,
  ROUND(online.revenue / f25.revenue * 100, 2) AS online_share_pct
FROM fin_summary f25
JOIN fin_summary f24 ON f24.year = 2024
JOIN expenses e25 ON e25.year = 2025
JOIN inv ON 1 = 1
JOIN online ON 1 = 1
WHERE f25.year = 2025;

-- @id: yearly_trend
-- @title: 三年营收与利润趋势（2023–2025）
-- @desc: 看营收规模、归母/扣非利润与经营现金流的变化，识别“增收不增利/利润含金量”
SELECT
  year,
  ROUND(revenue / 1e8, 2) AS revenue_yi,
  ROUND(net_profit_parent / 1e8, 2) AS net_profit_yi,
  ROUND(net_profit_deducted / 1e8, 2) AS deducted_yi,
  ROUND(ocf / 1e8, 2) AS ocf_yi,
  CASE WHEN operating_cost IS NOT NULL
       THEN ROUND((revenue - operating_cost) / revenue * 100, 2) END AS gross_margin_pct,
  ROUND(roe_weighted * 100, 2) AS roe_pct,
  eps_basic
FROM fin_summary
ORDER BY year;

-- @id: quarterly_2025
-- @title: 2025 分季度营收与利润节奏
-- @desc: 计算各季度收入占比、净利率、扣非净利率，观察大促/年货节季节性亏损季度
SELECT
  quarter,
  'Q' || quarter AS quarter_label,
  ROUND(revenue / 1e8, 2) AS revenue_yi,
  ROUND(net_profit_parent / 1e8, 2) AS net_profit_yi,
  ROUND(net_profit_deducted / 1e8, 2) AS deducted_yi,
  ROUND(revenue * 100.0 / SUM(revenue) OVER (), 2) AS revenue_share_pct,
  ROUND(net_profit_parent / revenue * 100, 2) AS net_margin_pct,
  ROUND(net_profit_deducted / revenue * 100, 2) AS deducted_margin_pct
FROM quarterly_2025
WHERE year = 2025
ORDER BY quarter;

-- @id: channel_mix
-- @title: 渠道收入结构：平台电商 + 其他线上 + 线下
-- @desc: 抖音/淘天/京东为年报披露的营收占比10%以上平台，余额归入“其他线上平台”；线下为分销售模式数据
WITH base AS (SELECT revenue AS total FROM fin_summary WHERE year = 2025),
p AS (SELECT platform, revenue FROM platform_revenue WHERE year = 2025),
onl AS (SELECT revenue FROM channel_revenue WHERE year = 2025 AND channel = '线上销售'),
offl AS (SELECT revenue FROM channel_revenue WHERE year = 2025 AND channel = '线下销售')
SELECT 1 AS sort_order, platform AS channel, revenue,
       ROUND(revenue * 100.0 / base.total, 2) AS share_total_pct
FROM p, base
UNION ALL
SELECT 4, '其他线上平台', onl.revenue - (SELECT SUM(revenue) FROM p),
       ROUND((onl.revenue - (SELECT SUM(revenue) FROM p)) * 100.0 / base.total, 2)
FROM onl, base
UNION ALL
SELECT 5, '线下销售', offl.revenue, ROUND(offl.revenue * 100.0 / base.total, 2) FROM offl, base
UNION ALL
SELECT 9, '合计', base.total, 100.00 FROM base
ORDER BY sort_order, revenue DESC;

-- @id: channel_margin
-- @title: 线上 vs 线下：收入增速与毛利率对比
-- @desc: 2025 年分渠道成本与毛利率为年报披露值；2024 年收入用于计算同比（2024 年口径已调整）
SELECT
  c.channel,
  ROUND(c.revenue / 1e8, 2) AS revenue_yi,
  ROUND(prev.revenue / 1e8, 2) AS revenue_2024_yi,
  ROUND((c.revenue / prev.revenue - 1) * 100, 2) AS revenue_yoy_pct,
  ROUND(c.cost / 1e8, 2) AS cost_yi,
  ROUND((c.revenue - c.cost) / c.revenue * 100, 2) AS gross_margin_pct,
  ROUND((c.revenue - c.cost) / 1e8, 2) AS gross_profit_yi
FROM channel_revenue c
JOIN channel_revenue prev ON prev.channel = c.channel AND prev.year = 2024
WHERE c.year = 2025
ORDER BY c.revenue DESC;

-- @id: product_structure
-- @title: 分品类收入、增速与毛利率（2025）
-- @desc: 年报“占营业收入10%以上产品”披露了成本与毛利率，果干/其它未单独披露成本，毛利率留空
SELECT
  p.product,
  ROUND(p.revenue / 1e8, 2) AS revenue_yi,
  p.share_total_pct,
  ROUND((p.revenue / prev.revenue - 1) * 100, 2) AS revenue_yoy_pct,
  ROUND(p.cost / 1e8, 2) AS cost_yi,
  CASE WHEN p.cost IS NOT NULL
       THEN ROUND((p.revenue - p.cost) / p.revenue * 100, 2) END AS gross_margin_pct,
  CASE WHEN p.cost IS NOT NULL
       THEN ROUND((p.revenue - p.cost) / 1e8, 2) END AS gross_profit_yi
FROM product_revenue p
JOIN product_revenue prev ON prev.product = p.product AND prev.year = 2024
WHERE p.year = 2025
ORDER BY p.revenue DESC;

-- @id: brand_mix
-- @title: 品牌收入结构（2025）
-- @desc: 主品牌三只松鼠、儿童零食小鹿蓝蓝与其它品牌收入占比
SELECT
  brand,
  ROUND(revenue / 1e8, 2) AS revenue_yi,
  share_pct
FROM brand_revenue
WHERE year = 2025
ORDER BY revenue DESC;

-- @id: expense_ratios
-- @title: 期间费用率对比（2025 vs 2024）
-- @desc: 把销售/管理/研发/财务费用同时换算成费用率，看利润下滑是否来自费用刚性/投放加大
SELECT
  '销售费用' AS item, 1 AS sort_order,
  ROUND(e25.selling / 1e8, 2) AS y2025_yi,
  ROUND(e24.selling / 1e8, 2) AS y2024_yi,
  ROUND((e25.selling / e24.selling - 1) * 100, 2) AS yoy_pct,
  ROUND(e25.selling / f25.revenue * 100, 2) AS ratio_2025_pct,
  ROUND(e24.selling / f24.revenue * 100, 2) AS ratio_2024_pct
FROM expenses e25, expenses e24, fin_summary f25, fin_summary f24
WHERE e25.year = 2025 AND e24.year = 2024 AND f25.year = 2025 AND f24.year = 2024
UNION ALL
SELECT '管理费用', 2,
  ROUND(e25.admin / 1e8, 2), ROUND(e24.admin / 1e8, 2),
  ROUND((e25.admin / e24.admin - 1) * 100, 2),
  ROUND(e25.admin / f25.revenue * 100, 2), ROUND(e24.admin / f24.revenue * 100, 2)
FROM expenses e25, expenses e24, fin_summary f25, fin_summary f24
WHERE e25.year = 2025 AND e24.year = 2024 AND f25.year = 2025 AND f24.year = 2024
UNION ALL
SELECT '研发费用', 3,
  ROUND(e25.rd / 1e8, 2), ROUND(e24.rd / 1e8, 2),
  ROUND((e25.rd / e24.rd - 1) * 100, 2),
  ROUND(e25.rd / f25.revenue * 100, 2), ROUND(e24.rd / f24.revenue * 100, 2)
FROM expenses e25, expenses e24, fin_summary f25, fin_summary f24
WHERE e25.year = 2025 AND e24.year = 2024 AND f25.year = 2025 AND f24.year = 2024
UNION ALL
SELECT '财务费用', 4,
  ROUND(e25.finance / 1e8, 2), ROUND(e24.finance / 1e8, 2),
  ROUND((e25.finance / e24.finance - 1) * 100, 2),
  ROUND(e25.finance / f25.revenue * 100, 2), ROUND(e24.finance / f24.revenue * 100, 2)
FROM expenses e25, expenses e24, fin_summary f25, fin_summary f24
WHERE e25.year = 2025 AND e24.year = 2024 AND f25.year = 2025 AND f24.year = 2024
ORDER BY sort_order;

-- @id: profit_quality
-- @title: 利润质量：扣非占比、政府补助依赖与现金含量
-- @desc: 归母与扣非差额即非经常性损益；观察扣非/归母、政府补助/归母、经营现金流/归母三项质量指标
SELECT
  f.year,
  ROUND(f.net_profit_parent / 1e8, 2) AS net_profit_yi,
  ROUND(f.net_profit_deducted / 1e8, 2) AS deducted_yi,
  ROUND((f.net_profit_parent - f.net_profit_deducted) / 1e8, 2) AS non_recurring_yi,
  ROUND(n.government_subsidy / 1e8, 2) AS gov_subsidy_yi,
  ROUND(n.government_subsidy / f.net_profit_parent * 100, 2) AS subsidy_to_np_pct,
  ROUND(f.net_profit_deducted / f.net_profit_parent * 100, 2) AS deducted_to_np_pct,
  ROUND(f.ocf / 1e8, 2) AS ocf_yi,
  ROUND(f.ocf / f.net_profit_parent, 2) AS ocf_to_np
FROM fin_summary f
JOIN non_recurring n ON n.year = f.year
WHERE f.year IN (2024, 2025)
ORDER BY f.year;

-- @id: inventory_turnover
-- @title: 存货周转与跌价准备（2025）
-- @desc: 存货周转率=营业成本/平均存货；周转天数按360天/周转率；并计算跌价准备计提比例
SELECT
  i.year,
  ROUND(f.operating_cost / 1e8, 2) AS operating_cost_yi,
  ROUND(i.opening_net / 1e8, 2) AS opening_inventory_yi,
  ROUND(i.closing_net / 1e8, 2) AS closing_inventory_yi,
  ROUND((i.opening_net + i.closing_net) / 2.0 / 1e8, 2) AS avg_inventory_yi,
  ROUND(f.operating_cost / ((i.opening_net + i.closing_net) / 2.0), 2) AS turnover_times,
  ROUND(360.0 * ((i.opening_net + i.closing_net) / 2.0) / f.operating_cost, 1) AS turnover_days,
  ROUND(i.closing_gross / 1e8, 2) AS closing_gross_yi,
  ROUND(i.provision / 1e8, 2) AS provision_yi,
  ROUND(i.provision / i.closing_gross * 100, 2) AS provision_ratio_pct
FROM inventory i
JOIN fin_summary f ON f.year = i.year
WHERE i.year = 2025;

-- @id: customer_concentration
-- @title: 前五大客户集中度与累计占比
-- @desc: 用窗口函数计算 CR1–CR5 累计占比，评估对头部平台/大客户的依赖
SELECT
  rank,
  '第' || rank || '名' AS customer_label,
  ROUND(amount / 1e8, 2) AS amount_yi,
  share_pct,
  ROUND(SUM(share_pct) OVER (ORDER BY rank), 2) AS cumulative_share_pct
FROM customers
ORDER BY rank;

-- @id: supplier_concentration
-- @title: 前五大供应商集中度与累计占比
-- @desc: 前五大供应商采购额占总采购额比例，评估供应端议价与依赖
SELECT
  rank,
  '第' || rank || '名' AS supplier_label,
  ROUND(amount / 1e8, 2) AS amount_yi,
  share_pct,
  ROUND(SUM(share_pct) OVER (ORDER BY rank), 2) AS cumulative_share_pct
FROM suppliers
ORDER BY rank;

-- @id: store_overview
-- @title: 线下门店、门店收入与分销业务
-- @desc: 门店按直营/加盟与品牌拆分，门店收入与分销业务按亿元换算，单位列保留年报原文
SELECT
  metric,
  item,
  value,
  unit,
  ROUND(CASE WHEN unit = '元' THEN value / 1e8 ELSE value END, 2) AS display_value,
  note
FROM store_ops
WHERE (metric = '门店数量' AND item IN ('直营', '加盟', '合计'))
   OR metric IN ('门店收入', '分销收入')
ORDER BY CASE metric WHEN '门店数量' THEN 1 WHEN '门店收入' THEN 2 ELSE 3 END,
         value DESC;

-- @id: distributor_flow
-- @title: 分区域经销商数量变动（期初→期末）
-- @desc: 计算各区域净变动，核对“期初+增加-减少=期末”，观察渠道调整方向
SELECT
  region,
  begin_count,
  added,
  removed,
  end_count,
  end_count - begin_count AS net_change
FROM distributors
ORDER BY CASE WHEN region = '合计' THEN 2 ELSE 1 END, end_count DESC;

-- @id: dupont_decomposition
-- @title: 杜邦分解：ROE = 净利率 × 总资产周转率 × 权益乘数（2023–2025）
-- @desc: 用平均总资产/平均归母净资产做三因子拆解；2023 年缺 2022 年期末数，按期末余额计算并在 basis 列标注
WITH base AS (
  SELECT y.year, y.revenue, y.net_profit_parent, y.total_assets, y.net_assets_parent, y.roe_weighted,
         p.total_assets AS prev_assets, p.net_assets_parent AS prev_equity
  FROM fin_summary y
  LEFT JOIN fin_summary p ON p.year = y.year - 1
),
calc AS (
  SELECT year, roe_weighted, revenue, net_profit_parent,
         CASE WHEN prev_assets IS NOT NULL THEN (total_assets + prev_assets) / 2.0 ELSE total_assets END AS avg_assets,
         CASE WHEN prev_equity IS NOT NULL THEN (net_assets_parent + prev_equity) / 2.0 ELSE net_assets_parent END AS avg_equity,
         CASE WHEN prev_assets IS NOT NULL THEN '平均余额' ELSE '期末余额（缺 2022 年期初）' END AS basis
  FROM base
)
SELECT year, basis,
  ROUND(net_profit_parent / revenue * 100, 2) AS net_margin_pct,
  ROUND(revenue / avg_assets, 3) AS asset_turnover_times,
  ROUND(avg_assets / avg_equity, 3) AS equity_multiplier,
  ROUND((net_profit_parent / revenue) * (revenue / avg_assets) * (avg_assets / avg_equity) * 100, 2) AS roe_rebuilt_pct,
  ROUND(roe_weighted * 100, 2) AS roe_reported_pct
FROM calc
ORDER BY year;

-- @id: common_size_income
-- @title: 简化百分比利润表（2025 vs 2024）
-- @desc: 以营业收入=100%，把营业成本、毛利、四项期间费用、经营利润代理（毛利−期间费用）与归母净利率换算成收入占比，观察利润被哪一层侵蚀
WITH base AS (
  SELECT f.year, f.revenue, f.operating_cost, f.net_profit_parent,
         e.selling, e.admin, e.finance, e.rd,
         e.selling + e.admin + e.finance + e.rd AS period_expense
  FROM fin_summary f JOIN expenses e ON e.year = f.year
  WHERE f.year IN (2024, 2025)
)
SELECT year,
  ROUND(revenue / 1e8, 2) AS revenue_yi,
  ROUND(operating_cost / 1e8, 2) AS cost_yi,
  ROUND((revenue - operating_cost) / 1e8, 2) AS gross_profit_yi,
  ROUND(selling / 1e8, 2) AS selling_yi,
  ROUND(admin / 1e8, 2) AS admin_yi,
  ROUND(rd / 1e8, 2) AS rd_yi,
  ROUND(finance / 1e8, 2) AS finance_yi,
  ROUND(period_expense / 1e8, 2) AS period_expense_yi,
  ROUND(operating_cost / revenue * 100, 2) AS cost_pct,
  ROUND((revenue - operating_cost) / revenue * 100, 2) AS gross_profit_pct,
  ROUND(selling / revenue * 100, 2) AS selling_pct,
  ROUND(admin / revenue * 100, 2) AS admin_pct,
  ROUND(rd / revenue * 100, 2) AS rd_pct,
  ROUND(finance / revenue * 100, 2) AS finance_pct,
  ROUND(period_expense / revenue * 100, 2) AS period_expense_pct,
  ROUND((revenue - operating_cost - period_expense) / revenue * 100, 2) AS op_proxy_pct,
  ROUND((revenue - operating_cost - period_expense) / 1e8, 2) AS op_proxy_yi,
  ROUND(net_profit_parent / revenue * 100, 2) AS net_margin_pct
FROM base
ORDER BY year;

-- @id: profit_bridge_2025
-- @title: 归母净利润变动桥（2024 → 2025，亿元）
-- @desc: 从 2024 年归母 4.08 亿元出发：毛利变动、期间费用增加、其他损益残差（政府补助、税项等）逐项加总到 2025 年 1.55 亿元；各项四舍五入，相加可能有 ±0.01 尾差
WITH y AS (
  SELECT f.year, f.revenue, f.operating_cost, f.net_profit_parent,
         e.selling + e.admin + e.finance + e.rd AS period_expense
  FROM fin_summary f JOIN expenses e ON e.year = f.year
  WHERE f.year IN (2024, 2025)
),
m AS (
  SELECT
    MAX(CASE WHEN year = 2024 THEN net_profit_parent END) AS np24,
    MAX(CASE WHEN year = 2025 THEN net_profit_parent END) AS np25,
    MAX(CASE WHEN year = 2025 THEN revenue - operating_cost END)
      - MAX(CASE WHEN year = 2024 THEN revenue - operating_cost END) AS d_gross,
    MAX(CASE WHEN year = 2025 THEN period_expense END)
      - MAX(CASE WHEN year = 2024 THEN period_expense END) AS d_expense
  FROM y
)
SELECT 1 AS sort_order, '2024 年归母净利润' AS step, ROUND(np24 / 1e8, 2) AS value_yi, 'start' AS kind FROM m
UNION ALL SELECT 2, '毛利变动', ROUND(d_gross / 1e8, 2), 'delta' FROM m
UNION ALL SELECT 3, '期间费用增加', ROUND(-d_expense / 1e8, 2), 'delta' FROM m
UNION ALL SELECT 4, '其他损益（补助/税项等残差）', ROUND((np25 - np24 - d_gross + d_expense) / 1e8, 2), 'delta' FROM m
UNION ALL SELECT 5, '2025 年归母净利润', ROUND(np25 / 1e8, 2), 'end' FROM m
ORDER BY sort_order;

-- @id: cash_flow_quality
-- @title: 现金流质量：经营现金流对收入、归母与扣非的覆盖（2023–2025）
-- @desc: 计算经营现金流净额/营业收入、/归母净利润、/扣非净利润，以及经营现金流同比与归母同比
SELECT year,
  ROUND(ocf / 1e8, 2) AS ocf_yi,
  ROUND(ocf / revenue * 100, 2) AS ocf_margin_pct,
  ROUND(net_profit_parent / revenue * 100, 2) AS net_margin_pct,
  ROUND(ocf / net_profit_parent, 2) AS ocf_to_np,
  ROUND(ocf / net_profit_deducted, 2) AS ocf_to_deducted,
  ROUND((ocf / LAG(ocf) OVER (ORDER BY year) - 1) * 100, 2) AS ocf_yoy_pct,
  ROUND((net_profit_parent / LAG(net_profit_parent) OVER (ORDER BY year) - 1) * 100, 2) AS np_yoy_pct
FROM fin_summary
ORDER BY year;

-- @id: growth_cagr
-- @title: 增长坐标：2025 同比与 2023→2025 两年复合增速
-- @desc: 营收、归母、扣非、经营现金流四项指标的 2025 同比与两年 CAGR；2024 年营收高增后 2025 回落，CAGR 用于剔除基数扰动
WITH m AS (
  SELECT
    MAX(CASE WHEN year = 2023 THEN revenue END) AS rev23,
    MAX(CASE WHEN year = 2024 THEN revenue END) AS rev24,
    MAX(CASE WHEN year = 2025 THEN revenue END) AS rev25,
    MAX(CASE WHEN year = 2023 THEN net_profit_parent END) AS np23,
    MAX(CASE WHEN year = 2024 THEN net_profit_parent END) AS np24,
    MAX(CASE WHEN year = 2025 THEN net_profit_parent END) AS np25,
    MAX(CASE WHEN year = 2023 THEN net_profit_deducted END) AS dd23,
    MAX(CASE WHEN year = 2024 THEN net_profit_deducted END) AS dd24,
    MAX(CASE WHEN year = 2025 THEN net_profit_deducted END) AS dd25,
    MAX(CASE WHEN year = 2023 THEN ocf END) AS ocf23,
    MAX(CASE WHEN year = 2024 THEN ocf END) AS ocf24,
    MAX(CASE WHEN year = 2025 THEN ocf END) AS ocf25
  FROM fin_summary
)
SELECT '营业收入' AS metric, 1 AS sort_order,
  ROUND((rev25 / rev24 - 1) * 100, 2) AS yoy_2025_pct,
  ROUND((POWER(rev25 / rev23, 0.5) - 1) * 100, 2) AS cagr_2y_pct
FROM m
UNION ALL SELECT '归母净利润', 2, ROUND((np25 / np24 - 1) * 100, 2), ROUND((POWER(np25 / np23, 0.5) - 1) * 100, 2) FROM m
UNION ALL SELECT '扣非净利润', 3, ROUND((dd25 / dd24 - 1) * 100, 2), ROUND((POWER(dd25 / dd23, 0.5) - 1) * 100, 2) FROM m
UNION ALL SELECT '经营现金流净额', 4, ROUND((ocf25 / ocf24 - 1) * 100, 2), ROUND((POWER(ocf25 / ocf23, 0.5) - 1) * 100, 2) FROM m
ORDER BY sort_order;

-- @id: concentration_index
-- @title: 集中度指数：客户、供应商与三大平台的 CRn / 局部 HHI
-- @desc: 基于年报披露的前五大客户/供应商与三家平台（合计占 54.02%）计算 CR1、CRn 与局部 HHI（Σ占比²，仅覆盖披露主体，为下限值）
WITH c AS (SELECT COUNT(*) AS n, SUM(share_pct) AS crn, MAX(share_pct) AS cr1, SUM(share_pct * share_pct) AS hhi FROM customers),
s AS (SELECT COUNT(*) AS n, SUM(share_pct) AS crn, MAX(share_pct) AS cr1, SUM(share_pct * share_pct) AS hhi FROM suppliers),
p AS (SELECT COUNT(*) AS n, SUM(share_total_pct) AS crn, MAX(share_total_pct) AS cr1, SUM(share_total_pct * share_total_pct) AS hhi FROM platform_revenue)
SELECT '前五大客户（销售）' AS scope, 1 AS sort_order, c.n AS top_n, ROUND(c.cr1, 2) AS cr1_pct, ROUND(c.crn, 2) AS crn_pct, ROUND(c.hhi, 2) AS hhi_topn FROM c
UNION ALL SELECT '前五大供应商（采购）', 2, s.n, ROUND(s.cr1, 2), ROUND(s.crn, 2), ROUND(s.hhi, 2) FROM s
UNION ALL SELECT '已披露三大平台（销售）', 3, p.n, ROUND(p.cr1, 2), ROUND(p.crn, 2), ROUND(p.hhi, 2) FROM p
ORDER BY sort_order;

-- @id: category_growth_contribution
-- @title: 品类增长归因：谁拖累、谁拉动 2025 年营收（亿元）
-- @desc: 计算各品类 2025 vs 2024 收入变动与对总营收变动（-4.33 亿元）的贡献率；正值表示同向拖累，负值表示逆势增长、抵消降幅
WITH totals AS (
  SELECT MAX(CASE WHEN year = 2025 THEN revenue END) - MAX(CASE WHEN year = 2024 THEN revenue END) AS total_delta
  FROM fin_summary
),
p AS (
  SELECT product,
         MAX(CASE WHEN year = 2024 THEN revenue ELSE 0 END) AS rev24,
         MAX(CASE WHEN year = 2025 THEN revenue ELSE 0 END) AS rev25,
         MAX(CASE WHEN year = 2025 THEN share_total_pct END) AS share_2025_pct
  FROM product_revenue
  GROUP BY product
)
SELECT p.product,
  ROUND(p.rev24 / 1e8, 2) AS revenue_2024_yi,
  ROUND(p.rev25 / 1e8, 2) AS revenue_2025_yi,
  ROUND((p.rev25 - p.rev24) / 1e8, 2) AS delta_yi,
  ROUND((p.rev25 / p.rev24 - 1) * 100, 2) AS yoy_pct,
  ROUND((p.rev25 - p.rev24) / t.total_delta * 100, 2) AS contribution_pct,
  p.share_2025_pct AS share_2025_pct
FROM p, totals t
ORDER BY delta_yi;

-- @id: category_gross_profit
-- @title: 品类毛利贡献：已披露成本的四大品类（2025）
-- @desc: 年报仅披露坚果、烘焙、肉制品、综合四类成本；四类合计毛利 21.91 亿元、占整体毛利 88.05%，果干与其它未披露成本
WITH total AS (SELECT revenue - operating_cost AS gp FROM fin_summary WHERE year = 2025)
SELECT p.product,
  ROUND(p.revenue / 1e8, 2) AS revenue_yi,
  ROUND(p.cost / 1e8, 2) AS cost_yi,
  ROUND((p.revenue - p.cost) / 1e8, 2) AS gross_profit_yi,
  ROUND((p.revenue - p.cost) / p.revenue * 100, 2) AS gross_margin_pct,
  ROUND((p.revenue - p.cost) / (SELECT gp FROM total) * 100, 2) AS share_of_total_gp_pct
FROM product_revenue p
WHERE p.year = 2025 AND p.cost IS NOT NULL
ORDER BY gross_profit_yi DESC;

-- @id: channel_profit_contribution
-- @title: 渠道利润贡献：线上 vs 线下的收入占比与毛利占比（2025）
-- @desc: 线上收入占 70.43%，但贡献 82.15% 的毛利；线下毛利率 14.75%，不足线上（28.48%）一半
WITH t AS (SELECT SUM(revenue) AS rev, SUM(revenue - cost) AS gp FROM channel_revenue WHERE year = 2025)
SELECT c.channel,
  ROUND(c.revenue / 1e8, 2) AS revenue_yi,
  ROUND((c.revenue - c.cost) / 1e8, 2) AS gross_profit_yi,
  ROUND(c.revenue / t.rev * 100, 2) AS revenue_share_pct,
  ROUND((c.revenue - c.cost) / t.gp * 100, 2) AS gp_share_pct,
  ROUND((c.revenue - c.cost) / c.revenue * 100, 2) AS gross_margin_pct
FROM channel_revenue c, t
WHERE c.year = 2025
ORDER BY gp_share_pct DESC;

-- @id: expense_bridge
-- @title: 期间费用拆解：四项费用变动、增速与费用率（2025 vs 2024）
-- @desc: 销售、管理、研发、财务费用逐项列出金额、同比增速与占收入比例；合计费用增加 2.28 亿元（+10.76%），而营收下降 4.08%
WITH e AS (
  SELECT f.year, f.revenue, x.selling, x.admin, x.finance, x.rd
  FROM expenses x JOIN fin_summary f ON f.year = x.year
),
r AS (SELECT MAX(CASE WHEN year = 2024 THEN revenue END) AS rev24, MAX(CASE WHEN year = 2025 THEN revenue END) AS rev25 FROM e),
m AS (
  SELECT '销售费用' AS item, 1 AS sort_order, MAX(CASE WHEN year = 2024 THEN selling END) AS v24, MAX(CASE WHEN year = 2025 THEN selling END) AS v25 FROM e
  UNION ALL SELECT '管理费用', 2, MAX(CASE WHEN year = 2024 THEN admin END), MAX(CASE WHEN year = 2025 THEN admin END) FROM e
  UNION ALL SELECT '研发费用', 3, MAX(CASE WHEN year = 2024 THEN rd END), MAX(CASE WHEN year = 2025 THEN rd END) FROM e
  UNION ALL SELECT '财务费用', 4, MAX(CASE WHEN year = 2024 THEN finance END), MAX(CASE WHEN year = 2025 THEN finance END) FROM e
  UNION ALL SELECT '期间费用合计', 5, MAX(CASE WHEN year = 2024 THEN selling + admin + finance + rd END), MAX(CASE WHEN year = 2025 THEN selling + admin + finance + rd END) FROM e
)
SELECT m.item, m.sort_order,
  ROUND(m.v24 / 1e8, 2) AS y2024_yi,
  ROUND(m.v25 / 1e8, 2) AS y2025_yi,
  ROUND((m.v25 - m.v24) / 1e8, 2) AS change_yi,
  ROUND((m.v25 / m.v24 - 1) * 100, 2) AS growth_pct,
  ROUND(m.v24 / r.rev24 * 100, 2) AS ratio_2024_pct,
  ROUND(m.v25 / r.rev25 * 100, 2) AS ratio_2025_pct
FROM m, r
ORDER BY m.sort_order;

-- @id: quarterly_profit_quality
-- @title: 分季度利润质量：收入/利润贡献、季节指数与净利率（2025）
-- @desc: Q1 贡献 36.54% 营收与 153.88% 归母净利润（季节指数 146.2）；Q2、Q4 归母为负，全年利润高度依赖年货节
WITH t AS (SELECT SUM(revenue) AS rev, SUM(net_profit_parent) AS np FROM quarterly_2025 WHERE year = 2025)
SELECT quarter, 'Q' || quarter AS quarter_label,
  ROUND(revenue / 1e8, 2) AS revenue_yi,
  ROUND(net_profit_parent / 1e8, 2) AS net_profit_yi,
  ROUND(net_profit_deducted / 1e8, 2) AS deducted_yi,
  ROUND(revenue / t.rev * 100, 2) AS revenue_share_pct,
  ROUND(net_profit_parent / t.np * 100, 2) AS np_share_pct,
  ROUND((revenue / t.rev) / 0.25 * 100, 1) AS seasonal_index,
  ROUND(net_profit_parent / revenue * 100, 2) AS net_margin_pct,
  ROUND(net_profit_deducted / revenue * 100, 2) AS deducted_margin_pct
FROM quarterly_2025, t
WHERE year = 2025
ORDER BY quarter;

-- @id: inventory_bridge
-- @title: 存货桥：去库存进展、跌价准备与周转（2024 → 2025）
-- @desc: 存货净额由 20.83 亿元降至 17.84 亿元（-14.37%），降幅大于营收（-4.08%）；周转天数 90.4 天，跌价计提比例 0.65%
WITH i AS (
  SELECT MAX(CASE WHEN year = 2024 THEN closing_net END) AS inv24,
         MAX(CASE WHEN year = 2025 THEN closing_net END) AS inv25
  FROM inventory
),
g AS (SELECT closing_gross, provision FROM inventory WHERE year = 2025),
f AS (
  SELECT MAX(CASE WHEN year = 2024 THEN revenue END) AS rev24,
         MAX(CASE WHEN year = 2025 THEN revenue END) AS rev25,
         MAX(CASE WHEN year = 2025 THEN operating_cost END) AS cost25
  FROM fin_summary
)
SELECT
  ROUND(i.inv24 / 1e8, 2) AS inventory_2024_yi,
  ROUND(i.inv25 / 1e8, 2) AS inventory_2025_yi,
  ROUND((i.inv25 - i.inv24) / 1e8, 2) AS change_yi,
  ROUND((i.inv25 / i.inv24 - 1) * 100, 2) AS change_pct,
  ROUND(g.closing_gross / 1e8, 2) AS gross_yi,
  ROUND(g.provision / 1e8, 2) AS provision_yi,
  ROUND(g.provision / g.closing_gross * 100, 2) AS provision_ratio_pct,
  ROUND(i.inv25 / f.rev25 * 100, 2) AS inventory_to_revenue_2025_pct,
  ROUND(i.inv24 / f.rev24 * 100, 2) AS inventory_to_revenue_2024_pct,
  ROUND(f.cost25 / ((i.inv24 + i.inv25) / 2.0), 2) AS turnover_times,
  ROUND(360 / (f.cost25 / ((i.inv24 + i.inv25) / 2.0)), 1) AS turnover_days,
  ROUND((f.rev25 / f.rev24 - 1) * 100, 2) AS revenue_yoy_pct
FROM i, g, f;

-- @id: offline_economics
-- @title: 线下经济模型：门店、单店产出与分销规模（2025）
-- @desc: 366 家门店贡献 3.49 亿元收入（店均 95.36 万元），分销 25.28 亿元是门店收入的 7.24 倍；门店 + 分销 28.77 亿元与线下渠道收入 30.13 亿元差 1.36 亿元为其他线下收入
WITH n AS (
  SELECT
    MAX(CASE WHEN metric = '门店数量' AND item = '合计' THEN value END) AS stores,
    MAX(CASE WHEN metric = '门店数量' AND item = '直营' THEN value END) AS direct_stores,
    MAX(CASE WHEN metric = '门店数量' AND item = '加盟' THEN value END) AS franchise_stores,
    MAX(CASE WHEN metric = '门店数量' AND item = '国民零食店' THEN value END) AS snack_stores,
    MAX(CASE WHEN metric = '门店数量' AND item = '生活馆' THEN value END) AS hall_stores,
    MAX(CASE WHEN metric = '门店收入' AND item = '门店合计' THEN value END) AS store_rev,
    MAX(CASE WHEN metric = '门店收入' AND item = '国民零食店' THEN value END) AS snack_rev,
    MAX(CASE WHEN metric = '门店收入' AND item = '生活馆' THEN value END) AS hall_rev,
    MAX(CASE WHEN metric = '分销收入' AND item = '整体分销业务' THEN value END) AS dist_rev
  FROM store_ops
),
c AS (SELECT MAX(CASE WHEN channel = '线下销售' THEN revenue END) AS offline_rev FROM channel_revenue WHERE year = 2025)
SELECT n.stores, n.direct_stores, n.franchise_stores,
  ROUND(n.store_rev / 1e8, 2) AS store_revenue_yi,
  ROUND(n.dist_rev / 1e8, 2) AS distribution_revenue_yi,
  ROUND(c.offline_rev / 1e8, 2) AS offline_channel_revenue_yi,
  ROUND((n.store_rev + n.dist_rev) / 1e8, 2) AS store_plus_distribution_yi,
  ROUND((c.offline_rev - n.store_rev - n.dist_rev) / 1e8, 2) AS other_offline_yi,
  ROUND(n.store_rev / n.stores / 1e4, 2) AS revenue_per_store_wan,
  ROUND(n.snack_rev / n.snack_stores / 1e4, 2) AS snack_store_per_store_wan,
  ROUND(n.hall_rev / n.hall_stores / 1e4, 2) AS hall_revenue_per_store_wan,
  ROUND(n.dist_rev / n.store_rev, 2) AS distribution_to_store_x,
  ROUND(n.dist_rev / c.offline_rev * 100, 2) AS distribution_share_of_offline_pct,
  ROUND(n.store_rev / c.offline_rev * 100, 2) AS store_share_of_offline_pct
FROM n, c;

-- @id: distributor_health
-- @title: 经销商健康度：净变动率、扩张率与流失率（2025）
-- @desc: 扩张率 = 新增 ÷ (期初 + 新增)，流失率 = 减少 ÷ (期初 + 新增)；合计净减 180 家（-9.62%），流失率 30.44%，仅东部与直营系统净增
SELECT region, begin_count, added, removed, end_count,
  end_count - begin_count AS net_change,
  ROUND((end_count - begin_count) * 100.0 / begin_count, 2) AS net_change_pct,
  ROUND(added * 100.0 / (begin_count + added), 2) AS expansion_rate_pct,
  ROUND(removed * 100.0 / (begin_count + added), 2) AS attrition_rate_pct
FROM distributors
ORDER BY CASE WHEN region = '合计' THEN 2 ELSE 1 END, end_count DESC;

-- @id: source_ledger
-- @title: 数据溯源台账：每个数据集的年报出处
-- @desc: 记录指标来自年报哪一节、哪一页，便于复核与面试演示“数据从哪来”
SELECT id, dataset, period, section, pdf_page, url, retrieved_at, note
FROM sources
ORDER BY id;
