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

-- @id: source_ledger
-- @title: 数据溯源台账：每个数据集的年报出处
-- @desc: 记录指标来自年报哪一节、哪一页，便于复核与面试演示“数据从哪来”
SELECT id, dataset, period, section, pdf_page, url, retrieved_at, note
FROM sources
ORDER BY id;
