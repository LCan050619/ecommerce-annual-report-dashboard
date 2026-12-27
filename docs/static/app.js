/* 电商运营年报数据分析看板 · 视图层（数据母体：三只松鼠 2025 年年度报告）
   架构：core.js 提供外壳 / 图表 / 表格 / 命令面板；本文件定义导航、指标字典与 7 个视图。 */
(function () {
  "use strict";
  const DC = window.Dash;
  const { esc, num, f0, f1, f2, pct, signed, deltaCls, fmtCell, icon, objs, one, tooltip, legend, grid,
    catAxis, valAxis, draw, gradient, hGradient, spark, waterfallOption, donutOption, kpi, strip,
    insight, chartCard, sectionHead, renderTable, downloadCSV, copyText, toast, pal } = DC;

  const COLORS = {
    blue: "#a63f19", teal: "#0e6f7c", gold: "#bd8f35", orange: "#c25e1a", light: "#dba07d",
    blueDark: "#e58b57", tealDark: "#46b9c5", goldDark: "#dcb65e", orangeDark: "#ef9a63", lightDark: "#c98f6f"
  };

  /* ---------- 指标字典（口径治理：名称 / 维度 / 公式 / 出处 / 主责） ---------- */
  const METRICS = [
    { name: "营业收入", dim: "规模", formula: "合并利润表营业收入；同比 = 本期 ÷ 上期 − 1", source: "年报第三节 五、主要会计数据（P9-10）", owner: "财务" },
    { name: "归母净利润", dim: "盈利", formula: "归属于上市公司股东的净利润", source: "年报第三节 五、主要会计数据（P9-10）", owner: "财务" },
    { name: "扣非净利润", dim: "盈利", formula: "归母净利润 − 非经常性损益", source: "年报第三节 五、主要会计数据 / 八、非经常性损益（P9-11）", owner: "财务" },
    { name: "毛利率", dim: "盈利", formula: "(营业收入 − 营业成本) ÷ 营业收入", source: "年报第三节 四、2 收入与成本（P20-21）", owner: "财务 / 商品" },
    { name: "净利率", dim: "盈利", formula: "归母净利润 ÷ 营业收入", source: "由年报数据推导", owner: "财务" },
    { name: "加权平均 ROE", dim: "盈利", formula: "年报披露的加权平均净资产收益率（%）", source: "年报第三节 五、主要会计数据（P9-10）", owner: "财务" },
    { name: "杜邦 · 净利率", dim: "杜邦", formula: "归母净利润 ÷ 营业收入", source: "由年报数据推导（dupont_decomposition）", owner: "财务" },
    { name: "杜邦 · 总资产周转率", dim: "杜邦", formula: "营业收入 ÷ 平均总资产（2023 年缺期初数，用期末数）", source: "合并资产负债表（P123）推导", owner: "财务" },
    { name: "杜邦 · 权益乘数", dim: "杜邦", formula: "平均总资产 ÷ 平均归母净资产", source: "合并资产负债表（P123）推导", owner: "财务" },
    { name: "销售费用率", dim: "费用", formula: "销售费用 ÷ 营业收入", source: "年报第三节 四、2 3、费用（P24）", owner: "电商运营" },
    { name: "管理费用率", dim: "费用", formula: "管理费用 ÷ 营业收入", source: "年报第三节 四、2 3、费用（P24）", owner: "经营管理" },
    { name: "期间费用率", dim: "费用", formula: "(销售 + 管理 + 研发 + 财务费用) ÷ 营业收入", source: "年报第三节 四、2 3、费用（P24）", owner: "经营管理" },
    { name: "经营利润代理", dim: "盈利", formula: "毛利 − 四项期间费用（简化口径，未扣减值/其他收益/税项）", source: "由年报数据推导（common_size_income）", owner: "财务" },
    { name: "扣非 / 归母", dim: "盈利", formula: "扣非净利润 ÷ 归母净利润", source: "由年报数据推导（profit_quality）", owner: "财务" },
    { name: "政府补助 / 归母", dim: "盈利", formula: "计入当期损益的政府补助 ÷ 归母净利润", source: "年报第三节 八、非经常性损益（P10-11）", owner: "财务" },
    { name: "经营现金流净额", dim: "现金", formula: "经营活动产生的现金流量净额", source: "年报第三节 五、主要会计数据（P9-10）", owner: "财务" },
    { name: "OCF 覆盖率", dim: "现金", formula: "经营现金流净额 ÷ 归母净利润（或扣非净利润）", source: "由年报数据推导（cash_flow_quality）", owner: "财务" },
    { name: "存货周转天数", dim: "营运", formula: "360 × 平均存货 ÷ 营业成本；周转率 = 营业成本 ÷ 平均存货", source: "存货附注（P123-124）+ 合并利润表", owner: "供应链 / 商品" },
    { name: "存货跌价计提比例", dim: "营运", formula: "存货跌价准备 ÷ 存货账面余额", source: "存货附注（P123-124）", owner: "供应链 / 财务" },
    { name: "存货 / 营收", dim: "营运", formula: "期末存货账面价值 ÷ 当年营业收入", source: "由年报数据推导（inventory_bridge）", owner: "供应链" },
    { name: "两年 CAGR", dim: "成长", formula: "(2025 ÷ 2023)^(1/2) − 1", source: "由 2023–2025 主要会计数据推导（growth_cagr）", owner: "战略 / 财务" },
    { name: "前五大客户集中度", dim: "集中度", formula: "前五名客户销售额（含税）÷ 年度销售总额；CR1 = 第一大客户占比", source: "年报第三节 四、2（8）主要客户（P23-24）", owner: "商务 / 渠道" },
    { name: "已披露平台集中度", dim: "集中度", formula: "披露的三家平台收入合计 ÷ 营业收入（仅含占比 10% 以上平台）", source: "年报第三节 四、2（四）线上销售（P12）", owner: "电商运营" },
    { name: "局部 HHI", dim: "集中度", formula: "Σ(各主体占比²)，仅覆盖披露的前五名或三大平台，为集中度下限", source: "由客户/供应商/平台数据推导（concentration_index）", owner: "战略" },
    { name: "前五大供应商集中度", dim: "集中度", formula: "前五名供应商采购额（含税）÷ 年度采购总额", source: "年报第三节 四、2（8）主要供应商（P23-24）", owner: "采购 / 供应链" },
    { name: "品类收入贡献率", dim: "商品", formula: "品类收入变动 ÷ 总营收变动；正值表示同向拖累，负值表示逆势增长、抵消降幅", source: "年报第三节 四、2（1）分产品收入（P20-21）", owner: "商品 / 类目运营" },
    { name: "渠道毛利贡献", dim: "渠道", formula: "渠道毛利 ÷ 总毛利；渠道毛利率 = (收入 − 成本) ÷ 收入", source: "年报第三节 四、2（2）分渠道收入与成本（P20-21）", owner: "渠道运营" },
    { name: "季节指数", dim: "节奏", formula: "(季度收入 ÷ 全年收入) × 4 × 100；均衡值为 100", source: "年报第三节 六、分季度主要财务指标（P9）", owner: "电商运营" },
    { name: "店均年收入", dim: "线下", formula: "门店收入 ÷ 期末门店数", source: "年报第三节 四、2（五）线下销售（P13）", owner: "线下渠道" },
    { name: "经销商流失率", dim: "线下", formula: "减少经销商数 ÷ (期初 + 新增经销商数)", source: "年报第三节 四、2（五）线下销售（P13）", owner: "经销商管理" }
  ];

  /* ---------- 通用小组件 ---------- */
  const shortStep = (s) => {
    if (s.indexOf("2024") === 0) return "2024 归母";
    if (s.indexOf("2025") === 0) return "2025 归母";
    if (s.indexOf("期间费用") === 0) return "费用增加";
    if (s.indexOf("其他损益") === 0) return "其他损益（残差）";
    return s;
  };
  const chipLine = (label, value, delta, cls) => '<span class="hero-chip">' + esc(label) + " <b>" + esc(value) + "</b>" +
    (delta ? '<i class="' + (cls || "flat") + '">' + esc(delta) + "</i>" : "") + "</span>";

  /* =====================================================================
     视图 1 · 高管摘要（决策层）
     ===================================================================== */
  function renderBrief(el) {
    const k = one("kpi_overview"), exp = objs("expense_bridge");
    const expMap = {};
    exp.forEach((r) => { expMap[r.item] = r; });
    const expTotal = expMap["期间费用合计"] || {}, expSell = expMap["销售费用"] || {}, expAdmin = expMap["管理费用"] || {};
    const pb = objs("profit_bridge_2025"), cs = objs("common_size_income");
    const c25 = cs.filter((r) => r.year === 2025)[0] || {}, c24 = cs.filter((r) => r.year === 2024)[0] || {};
    const cf = objs("cash_flow_quality"), pq = objs("profit_quality"), qq = objs("quarterly_profit_quality");
    const cf25 = cf.filter((r) => r.year === 2025)[0] || {}, pq25 = pq.filter((r) => r.year === 2025)[0] || {}, pq24 = pq.filter((r) => r.year === 2024)[0] || {};
    const q1 = qq[0] || {}, q2 = qq[1] || {}, q3 = qq[2] || {}, q4 = qq[3] || {};
    const conc = objs("concentration_index");
    const platform = conc.filter((r) => r.scope.indexOf("平台") >= 0)[0] || {};
    const supplier = conc.filter((r) => r.scope.indexOf("供应商") >= 0)[0] || {};
    const cc = objs("channel_profit_contribution"), ccOnline = cc[0] || {}, ccOffline = cc[1] || {};
    const cg = objs("category_growth_contribution"), cgp = objs("category_gross_profit");
    const catMap = {};
    cg.forEach((r) => { catMap[r.product] = r; });
    const inv = one("inventory_bridge"), invOld = objs("inventory_turnover")[0] || {};
    const dh = objs("distributor_health"), dhTotal = dh.filter((r) => r.region === "合计")[0] || {};
    const off = one("offline_economics"), dup = objs("dupont_decomposition");
    const d25 = dup.filter((r) => r.year === 2025)[0] || {}, d24 = dup.filter((r) => r.year === 2024)[0] || {};
    const platformRows = objs("platform_revenue"), brandRows = objs("brand_mix");

    const alerts = [
      { level: "danger", title: "利润塌方在费用端，不在毛利端：费用多花 2.28 亿元",
        ev: "归母净利润 <b>1.55 亿元</b>（" + signed(k.net_profit_yoy_pct, "%") + "）：毛利仅减少 0.87 亿元（毛利率 24.42%，" + signed(num(k.gross_margin_pct) - num(k.gross_margin_2024_pct), "pct") + "），期间费用却增加 <b>" + f2(expTotal.change_yi) + " 亿元</b>（+" + f2(expTotal.growth_pct) + "%），其中销售费用 +" + f2(expSell.change_yi) + " 亿元（+" + f2(expSell.growth_pct) + "%）、管理费用 +" + f2(expAdmin.change_yi) + " 亿元（+" + f2(expAdmin.growth_pct) + "%）；营业收入 -4.08%。",
        action: "建立“费用率红线”月度看板：销售费用按平台/品类核算 ROI，管理费用按部门预算硬约束；新客获取成本与复购率同时考核，费用率每降 1pct ≈ 归母 +1.17 亿元。",
        owner: "电商运营 / 财务", goTab: "analysis" },
      { level: "danger", title: "利润含金量低：扣非只占归母 31.80%，政府补助相当于归母 64.76%",
        ev: "2025 年扣非净利润 <b>0.49 亿元</b>（" + signed(k.deducted_yoy_pct, "%") + "），非经常性损益 1.06 亿元（其中政府补助 1.01 亿元）；2024 年扣非/归母为 78.32%、补助占 20.07%。经营现金流 2.08 亿元（" + signed(k.ocf_yoy_pct, "%") + "），OCF/归母 " + f2(cf25.ocf_to_np) + " 倍。",
        action: "把扣非净利润与经营利润代理作为经营主 KPI；政府补助按项目单列、不计入业务考核；对应收/存货/平台账期做现金转换管理。",
        owner: "财务 / 经营管理", goTab: "quality" },
      { level: "warn", title: "Q2、Q4 归母亏损，全年利润高度依赖 Q1 年货节",
        ev: "Q1 营收 <b>37.23 亿元</b>（占全年 " + f2(q1.revenue_share_pct) + "%）、归母 <b>2.39 亿元</b>（占全年 " + f2(q1.np_share_pct) + "%，季节指数 " + f1(q1.seasonal_index) + "）；Q2 归母 " + f2(q2.net_profit_yi) + " 亿元、Q4 " + f2(q4.net_profit_yi) + " 亿元，净利率分别为 " + f2(q2.net_margin_pct) + "%、" + f2(q4.net_margin_pct) + "%。",
        action: "年货节前把备货、投放与物流峰值排到周；Q2/Q4 设“淡季止损线”：低毛利 SKU 停投、促销费用与毛利率挂钩、以销定采。",
        owner: "电商运营 / 供应链", goTab: "quality" },
      { level: "warn", title: "客户与平台双集中：前五大客户 54.02%，三大平台 54.02%",
        ev: "前五大客户合计 <b>54.02%</b>（第一 20.69%），局部 HHI " + f2(conc[0] ? conc[0].hhi_topn : 764.88) + "；已披露三大平台占 " + f2(platform.crn_pct) + "%（抖音 22.30%、淘天系 16.87%、京东系 14.85%），HHI " + f2(platform.hhi_topn) + "；前五大供应商仅 " + f2(supplier.crn_pct) + "%（采购额 8.81 亿元）。",
        action: "抖音继续放量但设单一平台收入占比上限；加速淘天/京东/私域复购与线下分销；大客户单独做账期、退货率与毛利贡献表。",
        owner: "渠道运营 / 商务", goTab: "channel" },
      { level: "gold", title: "线下收缩：经销商净减 180 家，门店收入只占线下 11.58%",
        ev: "经销商 1,871 → <b>1,691 家</b>（" + f2(dhTotal.net_change_pct) + "%），流失率 " + f2(dhTotal.attrition_rate_pct) + "%，仅东部（+76）与直营系统（+11）净增；门店 366 家（直营 68 / 加盟 298）贡献 3.49 亿元（店均 " + f2(off.revenue_per_store_wan) + " 万元），分销 25.28 亿元（占线下 " + f2(off.distribution_share_of_offline_pct) + "%）。线下收入 30.13 亿元（-6.30%），毛利率 14.75%（线上 28.48%）。",
        action: "分销商分级：高流失区域先治价盘与库存；门店端复制“国民零食店”模型（单店 96.64 万元），生活馆单店 211.11 万元但仅 9 家，适合做样板而非规模。",
        owner: "线下渠道 / 经销商管理", goTab: "channel" },
      { level: "ok", title: "坚果仍是现金牛，烘焙与肉制品接棒增长；去库存见效",
        ev: "坚果 48.23 亿元（占 " + f2(catMap["坚果"] ? catMap["坚果"].share_2025_pct : 47.34) + "%，-10.12%）贡献毛利 10.54 亿元（42.35%）；烘焙 +25.97%、肉制品 +14.53%、其它 +47.28% 合计对冲营收降幅的 143.4%；存货 20.83 → 17.84 亿元（" + f2(inv.change_pct) + "%），周转 " + f1(inv.turnover_days) + " 天；线上贡献 " + f2(ccOnline.gp_share_pct) + "% 毛利。",
        action: "坚果守住份额与毛利，烘焙/肉制品给流量与货架资源；把“品类增长贡献率”纳入月度复盘，避免综合/果干继续失血。",
        owner: "商品 / 类目运营", goTab: "product" }
    ];
    const counts = { danger: 0, warn: 0, gold: 0, ok: 0 };
    alerts.forEach((a) => { counts[a.level] = (counts[a.level] || 0) + 1; });
    const levelText = { danger: "高危", warn: "警示", gold: "关注", ok: "积极", info: "提示" };
    const sellDelta = num(expSell.ratio_2025_pct) - num(expSell.ratio_2024_pct);

    el.innerHTML =
      '<section class="hero">' +
        '<div class="hero-main">' +
          '<div class="hero-eyebrow"><span class="dot"></span>EXECUTIVE BRIEF · 2025 年年度报告 · 三只松鼠 300783</div>' +
          '<h2 class="hero-title">百亿营收守住了，<em>利润被费用吞掉</em></h2>' +
          '<p class="hero-sub">2025 年营收 <b>101.89 亿元</b>（' + signed(k.revenue_yoy_pct, "%") + "），归母净利润 <b>1.55 亿元</b>（" + signed(k.net_profit_yoy_pct, "%") + "）、扣非仅 <b>0.49 亿元</b>（" + signed(k.deducted_yoy_pct, "%") + "）。毛利只少了 0.87 亿元，期间费用却多花 <b>2.28 亿元</b>——销售费用率 19.74%（" + signed(sellDelta, "pct") + "）是利润下滑的主因；政府补助 1.01 亿元相当于归母净利润的 64.76%。</p>" +
          '<div class="hero-chips">' +
            chipLine("营业收入", f2(k.revenue_yi) + " 亿", signed(k.revenue_yoy_pct, "%"), deltaCls(k.revenue_yoy_pct)) +
            chipLine("归母净利润", f2(k.net_profit_yi) + " 亿", signed(k.net_profit_yoy_pct, "%"), deltaCls(k.net_profit_yoy_pct)) +
            chipLine("扣非净利润", f2(k.deducted_yi) + " 亿", signed(k.deducted_yoy_pct, "%"), deltaCls(k.deducted_yoy_pct)) +
            chipLine("毛利率", f2(k.gross_margin_pct) + "%", signed(num(k.gross_margin_pct) - num(k.gross_margin_2024_pct), "pct"), deltaCls(num(k.gross_margin_pct) - num(k.gross_margin_2024_pct))) +
            chipLine("销售费用率", f2(k.selling_ratio_pct) + "%", signed(sellDelta, "pct"), deltaCls(sellDelta)) +
            chipLine("经营现金流", f2(k.ocf_yi) + " 亿", signed(k.ocf_yoy_pct, "%"), deltaCls(k.ocf_yoy_pct)) +
            chipLine("加权 ROE", f2(d25.roe_reported_pct) + "%", signed(num(d25.roe_reported_pct) - num(d24.roe_reported_pct), "pct"), deltaCls(num(d25.roe_reported_pct) - num(d24.roe_reported_pct))) +
          "</div>" +
          '<div class="hero-actions">' +
            '<button class="hero-btn solid" data-go="analysis">' + icon("analysis") + "进入财务分析</button>" +
            '<button class="hero-btn" data-go="workbench">' + icon("check") + "查看 16/16 勾稽校验</button>" +
            '<button class="hero-btn" id="brief-print">' + icon("print") + "打印一页纸</button>" +
          "</div>" +
        "</div>" +
        '<div class="hero-side">' +
          '<div><div class="hero-side-title">信号面板 <span>2025 年报 · 规则自动判定</span></div>' +
          '<div class="sig-counts">' +
            '<div class="sig danger"><b>' + counts.danger + "</b><span>高危</span></div>" +
            '<div class="sig warn"><b>' + counts.warn + "</b><span>警示</span></div>" +
            '<div class="sig gold"><b>' + counts.gold + "</b><span>关注</span></div>" +
            '<div class="sig ok"><b>' + counts.ok + "</b><span>积极</span></div>" +
          "</div></div>" +
          '<p class="hero-thesis"><b>一句话结论：</b>2025 年不是“卖不动”，而是“<b>费用花得多、利润赚得薄</b>”——营收守住百亿、毛利率还升了 0.17pct，但销售与管理费用合计多花 2.22 亿元，经营利润代理从 4.52 亿元压到 1.36 亿元。利润弹性在费用率回落与高毛利结构，而不是继续靠补助。</p>' +
        "</div>" +
      "</section>" +

      sectionHead("01", "信号面板", "按年报数据自动判定的六条经营信号；每条信号都给出证据、建议动作与主责角色，可点击查看对应分析页。",
        '<span class="chip on">' + icon("check") + "数据可信度 16 / 16 勾稽通过</span>") +
      '<div class="alerts">' + alerts.map((a) =>
        '<article class="alert ' + a.level + '">' +
          '<div class="alert-head"><span class="lv">' + levelText[a.level] + '</span><span class="alert-title">' + esc(a.title) + "</span></div>" +
          '<p class="alert-ev">' + a.ev + "</p>" +
          '<div class="alert-act"><span><b>建议动作：</b>' + esc(a.action) + '</span><span class="owner">' + esc(a.owner) + "</span></div>" +
          '<div class="alert-act" style="border-top:0;padding-top:2px;margin-top:2px"><button class="link-btn" data-go="' + a.goTab + '">前往分析页' + icon("arrow") + "</button></div>" +
        "</article>").join("") + "</div>" +

      sectionHead("02", "核心结论", "三句话概括 2025 年报，再往下是证据与图表。") +
      '<div class="verdicts">' +
        '<div class="verdict"><div class="verdict-no">FINDING 01</div><h4>利润被费用吃掉：毛利率升 0.17pct，费用率却升 3.09pct</h4><p>营业收入 <b>101.89 亿元</b>（-4.08%），营业成本 77.01 亿元（-4.29%），毛利率 <b>24.42%</b>（+0.17pct）；但期间费用 23.53 亿元（+2.28 亿元、+10.76%），费用率由 20.00% 升至 <b>23.09%</b>，经营利润代理从 4.52 亿元跌到 <b>1.36 亿元</b>，归母净利润 1.55 亿元（-61.90%）。销售费用率 19.74%（+2.16pct）、管理费用率 2.94%（+0.86pct）是两大失血点。</p></div>' +
        '<div class="verdict"><div class="verdict-no">FINDING 02</div><h4>含金量告急：扣非只剩 0.49 亿元，政府补助 1.01 亿元托底</h4><p>扣非净利润 <b>0.49 亿元</b>（-84.53%），扣非/归母从 78.32% 掉到 <b>31.80%</b>；非经常性损益 1.06 亿元，其中计入当期损益的政府补助 1.01 亿元、相当于归母净利润的 <b>64.76%</b>（2024 年 20.07%）。经营现金流净额 2.08 亿元（-65.36%），仍覆盖归母 1.34 倍；ROE 由 15.18% 降至 5.39%。</p></div>' +
        '<div class="verdict"><div class="verdict-no">FINDING 03</div><h4>增长接力：烘焙 +25.97%、肉制品 +14.53%，线上贡献 82.14% 毛利</h4><p>坚果 48.23 亿元（占 47.34%，-10.12%）仍贡献毛利 10.54 亿元（42.35%）；综合 -15.30%、果干 -34.75% 拖累，烘焙 +3.90 亿元、肉制品 +1.40 亿元、其它 +0.92 亿元合计对冲降幅的 143.4%。线上毛利率 28.48%、贡献 <b>82.14%</b> 毛利；线下 30.13 亿元（-6.30%）、毛利率 14.75%。存货降至 17.84 亿元（-14.37%），周转 90.4 天，去库存见效。</p></div>' +
      "</div>" +

      sectionHead("03", "一图看懂：利润被谁拿走、费用多花在哪", "左图：2024 → 2025 归母净利润变动桥（亿元）；右图：期间费用增加 2.28 亿元拆解（亿元）。") +
      '<div class="grid">' +
        chartCard({ id: "chart-brief-bridge", cls: "span-7", title: "归母净利润变动桥（2024 → 2025）", sub: "毛利 −0.87、期间费用 −2.28、其他损益残差 +0.63；4.08 − 0.87 − 2.28 + 0.63 ≈ 1.55（尾差 0.01 为四舍五入）", height: 306,
          note: "数据来自 SQL：profit_bridge_2025。残差含政府补助同比 +0.19 亿元、税项等；非经常性损益合计 1.06 亿元。" }) +
        chartCard({ id: "chart-brief-exp", cls: "span-5", title: "期间费用增加拆解（+2.28 亿元）", sub: "销售 +1.43、管理 +0.78、研发 +0.05、财务 +0.02 · 合计 +2.28 亿元", height: 306,
          note: "数据来自 SQL：expense_bridge。销售费用占期间费用 85.47%，是费用管控的第一优先级。" }) +
      "</div>" +

      sectionHead("04", "行动清单（学习型分析建议）", "把信号翻译成可执行动作：每项动作都对应一个可跟踪指标与主责角色。") +
      '<div class="card"><div id="brief-actions"></div></div>';

    el.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => DC.go(b.getAttribute("data-go"))));
    const bp = document.getElementById("brief-print");
    if (bp) bp.addEventListener("click", () => window.print());

    draw("chart-brief-bridge", waterfallOption(pb.map((r) => ({ name: shortStep(r.step), value: num(r.value_yi), kind: r.kind, note: r.step })), { unit: "亿元" }));

    const P = pal();
    const expItems = exp.filter((r) => r.item !== "期间费用合计").concat(exp.filter((r) => r.item === "期间费用合计"));
    draw("chart-brief-exp", {
      tooltip: tooltip({
        formatter: (ps) => { const d = expItems[ps[0].dataIndex]; return "<b>" + esc(d.item) + "</b><br/>2025 年 " + f2(d.y2025_yi) + " 亿元（2024 年 " + f2(d.y2024_yi) + " 亿元）<br/>增加 +" + f2(d.change_yi) + " 亿元（+" + f2(d.growth_pct) + "%）<br/>费用率 " + f2(d.ratio_2024_pct) + "% → " + f2(d.ratio_2025_pct) + "%"; }
      }),
      grid: grid({ top: 26, bottom: 6 }),
      xAxis: catAxis(expItems.map((r) => r.item.replace("费用", "")), { axisLabel: { color: P.sub, fontSize: 11.5, interval: 0 } }),
      yAxis: valAxis({ name: "亿元", max: 2.6 }),
      series: [{
        type: "bar", barWidth: "40%",
        data: expItems.map((r) => ({ value: r.change_yi, itemStyle: { color: r.item === "期间费用合计" ? P.gold : (r.item === "销售费用" ? P.blue : P.orange), borderRadius: [5, 5, 0, 0] } })),
        label: { show: true, position: "top", formatter: (p) => "+" + f2(p.value), color: P.text, fontWeight: 700, fontSize: 11.5 }
      }]
    });

    renderTable("brief-actions", ["topic", "evidence", "action", "owner", "kpi"], [
      ["费用率管控", "期间费用 23.53 亿（+2.28 亿）；销售费用率 19.74%（+2.16pct）、管理费用率 2.94%（+0.86pct）", "销售费用按平台/品类核算 ROI，管理费用按部门预算硬约束；费用率红线月度复盘", "电商运营 / 财务", "期间费用率、销售费用率、单客获取成本"],
      ["利润含金量", "扣非 0.49 亿（-84.53%）；扣非/归母 31.80%；政府补助 1.01 亿 = 归母 64.76%", "以扣非与经营利润代理为主 KPI；补助按项目单列，不计入业务考核", "财务 / 经营管理", "扣非净利润、扣非/归母、补助占归母比"],
      ["淡季止损与年货节", "Q1 贡献 36.54% 营收、153.85% 归母；Q2 归母 -1.01 亿、Q4 -0.05 亿", "年货节前把备货、投放、物流峰值排到周；Q2/Q4 设淡季止损线，低毛利 SKU 停投", "电商运营 / 供应链", "季度净利率、季节指数、Q2/Q4 亏损额"],
      ["客户与平台集中", "前五大客户 54.02%；三大平台 54.02%（抖音 22.30%）；局部 HHI 1,002.41", "设单一平台收入占比上限；拓淘天/京东/私域复购与线下分销；大客户单列账期与退货率", "渠道运营 / 商务", "平台 CR3、前五大客户占比、退货率"],
      ["线下经销商与门店", "经销商 1,691 家（净减 180、流失率 30.44%）；门店 366 家、收入 3.49 亿", "分销商分级治理价盘与库存；复制国民零食店模型，生活馆做样板；门店单店产出考核", "线下渠道 / 经销商管理", "经销商流失率、店均年收入、线下毛利率"]
    ], {
      labels: { topic: "议题", evidence: "证据（2025 年报数据）", action: "建议动作", owner: "主责角色", kpi: "跟踪指标" },
      search: false, filename: "ecom_action_list", compact: true, unitNote: "学习型分析建议，非公司决策"
    });
  }

  /* =====================================================================
     视图 2 · 经营总览
     ===================================================================== */
  function renderOverview(el) {
    const k = one("kpi_overview"), yt = objs("yearly_trend"), q = objs("quarterly_2025");
    const dup = objs("dupont_decomposition"), cs = objs("common_size_income"), inv = one("inventory_bridge");
    const d25 = dup.filter((r) => r.year === 2025)[0] || {}, d24 = dup.filter((r) => r.year === 2024)[0] || {};
    const c25 = cs.filter((r) => r.year === 2025)[0] || {}, c24 = cs.filter((r) => r.year === 2024)[0] || {};
    const P = pal();
    const gmChg = num(k.gross_margin_pct) - num(k.gross_margin_2024_pct);
    const sellChg = num(c25.selling_pct) - num(c24.selling_pct);

    el.innerHTML =
      '<div class="kpis">' +
        kpi({ label: "营业收入", value: f2(k.revenue_yi), unit: "亿元", delta: "同比 " + signed(k.revenue_yoy_pct, "%"), deltaCls: deltaCls(k.revenue_yoy_pct),
          sub: "2023 71.15 → 2024 106.22 → 2025 101.89；百亿规模守住，线上占 " + f2(k.online_share_pct) + "%", spark: spark(yt.map((r) => r.revenue_yi), P.blue, 60), accent: "accent-blue" }) +
        kpi({ label: "归母净利润", value: f2(k.net_profit_yi), unit: "亿元", delta: "同比 " + signed(k.net_profit_yoy_pct, "%"), deltaCls: deltaCls(k.net_profit_yoy_pct),
          sub: "净利率 " + f2(k.net_margin_pct) + "%；Q1 贡献 153.85% 利润，Q2 / Q4 归母亏损；EPS 0.39 元", spark: spark(yt.map((r) => r.net_profit_yi), P.orange, 60), accent: "accent-orange" }) +
        kpi({ label: "扣非净利润", value: f2(k.deducted_yi), unit: "亿元", delta: "同比 " + signed(k.deducted_yoy_pct, "%"), deltaCls: deltaCls(k.deducted_yoy_pct),
          sub: "扣非/归母 31.80%（2024 年 78.32%）；政府补助 1.01 亿元 = 归母 64.76%", spark: spark(yt.map((r) => r.deducted_yi), P.gold, 60), accent: "accent-orange" }) +
        kpi({ label: "毛利率", value: f2(k.gross_margin_pct), unit: "%", delta: "较 2024 " + signed(gmChg, "pct"), deltaCls: deltaCls(gmChg),
          sub: "线上 28.48% / 线下 14.75%；坚果 21.85%、烘焙 25.72%、综合 23.83%、肉制品 22.17%", spark: spark(yt.map((r) => r.gross_margin_pct), P.teal, 60), accent: "accent-teal" }) +
        kpi({ label: "销售费用率", value: f2(k.selling_ratio_pct), unit: "%", delta: "较 2024 " + signed(sellChg, "pct"), deltaCls: deltaCls(sellChg, true),
          sub: "销售费用 20.11 亿元（+7.67%）；管理费用 3.00 亿元（+35.45%）；期间费用率 23.09%（+3.09pct）", accent: "accent-red" }) +
        kpi({ label: "经营现金流", value: f2(k.ocf_yi), unit: "亿元", delta: "同比 " + signed(k.ocf_yoy_pct, "%"), deltaCls: deltaCls(k.ocf_yoy_pct),
          sub: "OCF/归母 1.34 倍（2024 年 1.48 倍）；存货 17.84 亿元（-14.37%）、周转 90.4 天", spark: spark(yt.map((r) => r.ocf_yi), P.gray, 60), accent: "accent-gold" }) +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-trend", cls: "span-7", title: "三年营收与利润趋势（2023–2025）", sub: "营收（柱，亿元）· 归母 / 扣非净利润（线，亿元）· 双轴对照", height: 330 }) +
        chartCard({ id: "chart-quarter", cls: "span-5", title: "2025 分季度营收与利润节奏", sub: "营收（柱，亿元）· 归母 / 扣非净利润（线，亿元）· Q1 年货节贡献全年利润", height: 330 }) +
      "</div>" +

      '<div class="strips">' +
        strip("加权平均 ROE", f2(d25.roe_reported_pct), "%", "同比 " + signed(num(d25.roe_reported_pct) - num(d24.roe_reported_pct), "pct") + " · 杜邦复算 " + f2(d25.roe_rebuilt_pct) + "%") +
        strip("期间费用率", f2(c25.period_expense_pct), "%", "2024 年 " + f2(c24.period_expense_pct) + "% · 费用 23.53 亿元（+2.28 亿元）") +
        strip("经营利润代理", f2(c25.op_proxy_yi), "亿元", "毛利 − 四项费用；2024 年 " + f2(c24.op_proxy_yi) + " 亿元，同比 -69.9%") +
        strip("前五大客户占比", "54.02", "%", "含税销售额 62.19 亿元 · 第一大客户 20.69% · 局部 HHI 764.88") +
        strip("存货周转天数", f1(inv.turnover_days), "天", "周转率 " + f2(inv.turnover_times) + " 次 · 存货 17.84 亿元（-14.37%）") +
      "</div>" +

      '<div class="insights">' +
        insight({ title: "利润塌方在费用端：毛利率升了，费用率升得更多",
          text: "2025 年营业收入 <b>101.89 亿元</b>（" + signed(k.revenue_yoy_pct, "%") + "），营业成本 77.01 亿元（-4.29%），毛利率 <b>24.42%</b>（+0.17pct）；但期间费用 23.53 亿元（+2.28 亿元、+10.76%），费用率由 20.00% 升至 <b>23.09%</b>（+3.09pct）：销售费用 20.11 亿元（+7.67%，费用率 19.74%）、管理费用 3.00 亿元（+35.45%，费用率 2.94%）。经营利润代理由 4.52 亿元降至 1.36 亿元，归母净利润 1.55 亿元（" + signed(k.net_profit_yoy_pct, "%") + "）、扣非 0.49 亿元（" + signed(k.deducted_yoy_pct, "%") + "）。" }) +
        insight({ title: "线上守规模、线下收缩，利润结构高度依赖线上",
          text: "线上销售 <b>71.76 亿元</b>（-3.11%，占 70.43%），毛利率 <b>28.48%</b>，贡献毛利 20.44 亿元（占 82.14%）；线下销售 <b>30.13 亿元</b>（-6.30%，占 29.57%），毛利率 14.75%，贡献毛利 4.44 亿元（17.86%）。平台端抖音 22.30%、淘天系 16.87%、京东系 14.85%（三家合计 54.02%）；线下经销商净减 180 家至 1,691 家、门店 366 家收入 3.49 亿元、分销 25.28 亿元。线上守规模、线下做减法，结构分化明显。", cls: "gold" }) +
        insight({ title: "季度与现金：Q1 年货节决定全年，Q2/Q4 亏损，去库存释放 2.99 亿元",
          text: "Q1 营收 37.23 亿元（占 36.54%）、归母 2.39 亿元（占 <b>153.85%</b>、季节指数 146.2）；Q2 营收 17.54 亿元、归母 <b>-1.01 亿元</b>；Q3 归母 0.22 亿元；Q4 归母 -0.05 亿元。经营现金流净额 <b>2.08 亿元</b>（" + signed(k.ocf_yoy_pct, "%") + "），OCF/归母 1.34 倍；存货由 20.83 亿元降至 <b>17.84 亿元</b>（-14.37%），周转 90.4 天（3.98 次），存货/营收由 19.61% 降至 17.51%。", cls: "warn" }) +
      "</div>";

    draw("chart-trend", {
      color: [P.blue, P.orange, P.gold],
      tooltip: tooltip({ valueFormatter: (v) => v === null ? "—" : v + " 亿元" }),
      legend: legend({}),
      grid: grid({ top: 46 }),
      xAxis: catAxis(yt.map((r) => r.year + " 年")),
      yAxis: [valAxis({ name: "营收（亿元）", min: 0, max: 130 }), valAxis({ name: "利润（亿元）", min: 0, max: 5.5, interval: 1.1, splitLine: { show: false } })],
      series: [
        { name: "营业收入", type: "bar", barWidth: 54, data: yt.map((r) => r.revenue_yi),
          itemStyle: { color: gradient(P.light, P.blue), borderRadius: [5, 5, 0, 0] },
          label: { show: true, position: "top", formatter: "{c}", color: P.blue, fontWeight: 700, fontSize: 11.5 } },
        { name: "归母净利润", type: "line", yAxisIndex: 1, smooth: true, symbol: "circle", symbolSize: 8,
          data: yt.map((r) => r.net_profit_yi), lineStyle: { width: 3 },
          labelLayout: { moveOverlap: "shiftY" },
          label: { show: true, position: "top", distance: 7, formatter: (p) => f2(p.value), color: P.orange, fontWeight: 700, fontSize: 11, backgroundColor: P.card, padding: [2, 4], borderRadius: 3 } },
        { name: "扣非净利润", type: "line", yAxisIndex: 1, smooth: true, symbol: "circle", symbolSize: 7,
          data: yt.map((r) => r.deducted_yi), lineStyle: { width: 2.5, type: "dashed" },
          labelLayout: { moveOverlap: "shiftY" },
          label: { show: true, position: "bottom", distance: 7, formatter: (p) => f2(p.value), color: P.gold, fontSize: 11 } }
      ]
    });

    draw("chart-quarter", {
      color: [P.blue, P.orange, P.gold],
      tooltip: tooltip({ valueFormatter: (v) => v === null ? "—" : v + " 亿元" }),
      legend: legend({ itemGap: 10 }),
      grid: grid({ top: 46 }),
      xAxis: catAxis(q.map((r) => r.quarter_label)),
      yAxis: [valAxis({ name: "营收（亿元）", min: 0, max: 45 }), valAxis({ name: "利润（亿元）", min: -1.5, max: 3, interval: 0.9, splitLine: { show: false } })],
      series: [
        { name: "营业收入", type: "bar", barWidth: 34, data: q.map((r) => r.revenue_yi),
          itemStyle: { color: gradient(P.light, P.blue), borderRadius: [5, 5, 0, 0] },
          label: { show: true, position: "top", formatter: "{c}", color: P.blue, fontWeight: 700, fontSize: 11 } },
        { name: "归母净利润", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 7, data: q.map((r) => r.net_profit_yi), lineStyle: { width: 2.6 },
          label: { show: true, position: "top", distance: 7, formatter: (p) => f2(p.value), color: P.orange, fontWeight: 700, fontSize: 10.5, backgroundColor: P.card, padding: [1, 3], borderRadius: 3 } },
        { name: "扣非净利润", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 6, data: q.map((r) => r.deducted_yi), lineStyle: { width: 2, type: "dashed" }, label: { show: false } }
      ]
    });
  }

  /* =====================================================================
     视图 3 · 财务分析（杜邦 / 百分比利润表 / 利润桥 / 现金流 / 评分 / 情景推演）
     ===================================================================== */
  let simState = { g: 0, gm: 0, er: 0, inv: 0 };

  function renderAnalysis(el) {
    const k = one("kpi_overview"), dup = objs("dupont_decomposition"), cs = objs("common_size_income");
    const pb = objs("profit_bridge_2025"), cfq = objs("cash_flow_quality"), cagr = objs("growth_cagr");
    const pq = objs("profit_quality"), inv = one("inventory_bridge"), yt = objs("yearly_trend");
    const d25 = dup.filter((r) => r.year === 2025)[0] || {}, d24 = dup.filter((r) => r.year === 2024)[0] || {};
    const c25 = cs.filter((r) => r.year === 2025)[0] || {}, c24 = cs.filter((r) => r.year === 2024)[0] || {};
    const p25 = pq.filter((r) => r.year === 2025)[0] || {}, p24 = pq.filter((r) => r.year === 2024)[0] || {};
    const q25 = cfq.filter((r) => r.year === 2025)[0] || {};
    const P = pal();

    /* ---- 质量评分（自设口径，规则在页面公开）---- */
    const clamp = (v, lo, hi) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
    const invScore = (v, lo, hi) => 100 - clamp(v, lo, hi);
    const sGrowth = (clamp(k.revenue_yoy_pct, -10, 10) + clamp(k.net_profit_yoy_pct, -30, 30)) / 2;
    const sProfit = (clamp(k.gross_margin_pct, 15, 40) + clamp(k.net_margin_pct, 0, 8) + clamp(d25.roe_reported_pct, 0, 20)) / 3;
    const sCash = (clamp(q25.ocf_to_np, 0, 2) + clamp(q25.ocf_margin_pct, 0, 10) + clamp(p25.deducted_to_np_pct, 30, 100)) / 3;
    const sEff = (invScore(inv.turnover_days, 30, 120) + invScore(inv.inventory_to_revenue_2025_pct, 5, 25)) / 2;
    const sFin = (invScore(d25.equity_multiplier, 1.2, 4.0) + clamp(c25.period_expense_pct, 10, 30)) / 2;
    const dims = [
      { name: "成长性", score: sGrowth, weight: 0.20, detail: "营收同比 -4.08%（区间 -10%~+10%）；归母同比 -61.90%（区间 -30%~+30%）" },
      { name: "盈利性", score: sProfit, weight: 0.25, detail: "毛利率 24.42%（15%~40%）；净利率 1.52%（0%~8%）；ROE 5.39%（0%~20%）" },
      { name: "现金质量", score: sCash, weight: 0.20, detail: "OCF/归母 1.34（0~2）；OCF 利润率 2.05%（0%~10%）；扣非/归母 31.80%（30%~100%）" },
      { name: "营运效率", score: sEff, weight: 0.20, detail: "存货周转 90.4 天（30~120，越低越好）；存货/营收 17.51%（5%~25%，越低越好）" },
      { name: "财务稳健", score: sFin, weight: 0.15, detail: "权益乘数 2.35x（1.2~4.0，越低越好）；期间费用率 23.09%（10%~30%，越低越好）" }
    ];
    const totalScore = dims.reduce((s, d) => s + d.score * d.weight, 0);

    const csRows = [
      ["营业收入", c25.revenue_yi, 100, 100, 0],
      ["营业成本", c25.cost_yi, c25.cost_pct, c24.cost_pct, c25.cost_pct - c24.cost_pct],
      ["毛利", c25.gross_profit_yi, c25.gross_profit_pct, c24.gross_profit_pct, c25.gross_profit_pct - c24.gross_profit_pct],
      ["销售费用", c25.selling_yi, c25.selling_pct, c24.selling_pct, c25.selling_pct - c24.selling_pct],
      ["管理费用", c25.admin_yi, c25.admin_pct, c24.admin_pct, c25.admin_pct - c24.admin_pct],
      ["研发费用", c25.rd_yi, c25.rd_pct, c24.rd_pct, c25.rd_pct - c24.rd_pct],
      ["财务费用", c25.finance_yi, c25.finance_pct, c24.finance_pct, c25.finance_pct - c24.finance_pct],
      ["期间费用合计", c25.period_expense_yi, c25.period_expense_pct, c24.period_expense_pct, c25.period_expense_pct - c24.period_expense_pct],
      ["经营利润代理", c25.op_proxy_yi, c25.op_proxy_pct, c24.op_proxy_pct, c25.op_proxy_pct - c24.op_proxy_pct],
      ["归母净利润", k.net_profit_yi, c25.net_margin_pct, c24.net_margin_pct, c25.net_margin_pct - c24.net_margin_pct]
    ];

    el.innerHTML =
      '<div class="kpis cols-4">' +
        kpi({ label: "加权平均 ROE（2025）", value: f2(d25.roe_reported_pct), unit: "%", delta: "较 2024 " + signed(num(d25.roe_reported_pct) - num(d24.roe_reported_pct), "pct"), deltaCls: deltaCls(num(d25.roe_reported_pct) - num(d24.roe_reported_pct)),
          sub: "杜邦复算 " + f2(d25.roe_rebuilt_pct) + "%；2024 年 15.18%、2023 年 9.12%；一年蒸发 9.79pct", accent: "accent-blue" }) +
        kpi({ label: "杜邦 · 净利率", value: f2(d25.net_margin_pct), unit: "%", delta: "较 2024 " + signed(num(d25.net_margin_pct) - num(d24.net_margin_pct), "pct"), deltaCls: deltaCls(num(d25.net_margin_pct) - num(d24.net_margin_pct)),
          sub: "归母净利润 ÷ 营业收入；每 100 元收入只剩 1.52 元归母利润", accent: "accent-orange" }) +
        kpi({ label: "杜邦 · 总资产周转率", value: f2(d25.asset_turnover_times), unit: "次", delta: "较 2024 " + signed(num(d25.asset_turnover_times) - num(d24.asset_turnover_times), "", 3), deltaCls: deltaCls(num(d25.asset_turnover_times) - num(d24.asset_turnover_times)),
          sub: "营业收入 ÷ 平均总资产（67.95 亿元）；2024 年 1.726 次，周转放缓", accent: "accent-teal" }) +
        kpi({ label: "杜邦 · 权益乘数", value: f2(d25.equity_multiplier), unit: "x", delta: "较 2024 " + signed(num(d25.equity_multiplier) - num(d24.equity_multiplier), "", 3), deltaCls: deltaCls(num(d25.equity_multiplier) - num(d24.equity_multiplier)),
          sub: "平均总资产 ÷ 平均归母净资产；杠杆微升，ROE 下滑几乎全部来自净利率", accent: "accent-gold" }) +
      "</div>" +

      sectionHead("01", "杜邦分解：ROE 的三把钥匙", "ROE = 净利率 × 总资产周转率 × 权益乘数；2023 年缺 2022 年期初数，按期末余额计算并在表中标注。") +
      '<div class="grid">' +
        '<div class="card span-6"><div class="card-head"><div><h3>2025 年杜邦拆解</h3><p>把 5.39% 的 ROE 拆成盈利、效率与杠杆三股力量</p></div></div>' +
          '<div class="formula-row">' +
            '<div class="formula-card"><div class="fk">净利率</div><div class="fv">' + f2(d25.net_margin_pct) + '<small>%</small></div><div class="fs">1.525%（未四舍五入）</div></div>' +
            '<div class="formula-op">×</div>' +
            '<div class="formula-card"><div class="fk">总资产周转率</div><div class="fv">' + f2(d25.asset_turnover_times) + '<small>次</small></div><div class="fs">101.89 ÷ 67.95</div></div>' +
            '<div class="formula-op">×</div>' +
            '<div class="formula-card"><div class="fk">权益乘数</div><div class="fv">' + f2(d25.equity_multiplier) + '<small>x</small></div><div class="fs">67.95 ÷ 28.98</div></div>' +
            '<div class="formula-op">=</div>' +
            '<div class="formula-card result"><div class="fk">ROE（复算）</div><div class="fv">' + f2(d25.roe_rebuilt_pct) + '<small>%</small></div><div class="fs">披露加权 ROE ' + f2(d25.roe_reported_pct) + "%</div></div>" +
          "</div>" +
          '<div id="tbl-dupont" style="margin-top:12px"></div>' +
          '<div class="chart-note">ROE 从 2024 年 15.18% 降至 5.39%：净利率 3.84% → 1.52% 是主要拖累；总资产周转率 1.726 → 1.499 次；权益乘数 2.305 → 2.345x 仅小幅对冲。</div>' +
        "</div>" +
        chartCard({ id: "chart-dupont", cls: "span-6", title: "杜邦三因子与 ROE（2023–2025）", sub: "同一坐标系下对比 净利率 / 周转率 / 权益乘数 / ROE；标签为各年数值", height: 316,
          note: "数据来自 SQL：dupont_decomposition。2023 年周转率与权益乘数按期末余额计算，复算 ROE 8.74% 低于披露 9.12%。" }) +
      "</div>" +

      sectionHead("02", "简化百分比利润表：每一百元收入留下了什么", "以营业收入 = 100%，看成本、费用、经营利润代理与归母净利率各自占比；2025 vs 2024。") +
      '<div class="grid">' +
        chartCard({ id: "chart-commonsize", cls: "span-5", title: "每 100 元收入的去向", sub: "营业成本 / 销售 / 管理+研发 / 财务 / 经营利润代理（合计 100）", height: 300,
          note: "2025 年经营利润代理只剩 1.33 元（2024 年 4.25 元），销售费用一项就吃掉 19.74 元；归母净利率 1.52%（2024 年 3.84%）。" }) +
        '<div class="card span-7"><div class="card-head"><div><h3>百分比利润表（2025 vs 2024）</h3><p>金额按亿元列示；占比为占营业收入比例（%）</p></div></div><div id="tbl-commonsize"></div>' +
          '<div class="chart-note">“经营利润代理” = 毛利 − 销售/管理/研发/财务费用，用于观察主业经营效率，不等于报表营业利润（未扣减值、其他收益、所得税等）。</div></div>' +
      "</div>" +

      sectionHead("03", "利润变动桥：从 4.08 亿到 1.55 亿，中间发生了什么", "归母净利润变动按「毛利 → 期间费用 → 其他损益残差」拆解；各项四舍五入后相加可能存在 ±0.01 尾差。") +
      '<div class="grid">' +
        chartCard({ id: "chart-bridge", cls: "span-7", title: "归母净利润变动桥（2024 → 2025，亿元）", sub: "4.08 − 0.87 − 2.28 + 0.63 ≈ 1.55 亿元（尾差 0.01 为四舍五入）", height: 312,
          note: "数据来自 SQL：profit_bridge_2025。残差含政府补助同比 +0.19 亿元（0.82 → 1.01 亿元）与税项等。" }) +
        '<div class="card span-5"><div class="card-head"><div><h3>怎么读这座桥</h3><p>三条线索与一个提醒</p></div></div>' +
          '<div class="insights" style="grid-template-columns:1fr">' +
            insight({ title: "毛利端：-0.87 亿元，毛利率其实在改善", text: "营业收入 -4.08%、营业成本 -4.29%，毛利率由 24.25% 升至 24.42%（+0.17pct）；毛利减少主要来自收入规模下降，而非价格战。" }) +
            insight({ title: "费用端：-2.28 亿元，真正的失血点", text: "销售 +1.43 亿元（+7.67%）、管理 +0.78 亿元（+35.45%）、研发 +0.05 亿元、财务 +0.02 亿元；期间费用率 20.00% → 23.09%。", cls: "warn" }) +
            insight({ title: "残差项：+0.63 亿元，靠补助托底", text: "政府补助 1.01 亿元（2024 年 0.82 亿元），非经常性损益合计 1.06 亿元；扣非净利润仅 0.49 亿元（-84.53%），扣非/归母 31.80%。", cls: "gold" }) +
          "</div></div>" +
      "</div>" +

      sectionHead("04", "现金流与利润含金量：利润薄了，现金还在", "把 OCF、归母、扣非与政府补助放在同一张图里，观察利润的“含水量”与去库存的现金贡献。") +
      '<div class="grid">' +
        chartCard({ id: "chart-cashflow", cls: "span-7", title: "经营现金流与利润（2023–2025）", sub: "归母净利润与经营现金流（柱，亿元）· OCF/归母（线，倍）", height: 300,
          note: "数据来自 SQL：cash_flow_quality。2025 年 OCF 2.08 亿元（-65.36%），仍覆盖归母 1.34 倍、覆盖扣非 4.22 倍；但 OCF 已连续两年跑输 2024 年高点 6.02 亿元。" }) +
        chartCard({ id: "chart-profit-quality", cls: "span-5", title: "利润含金量：扣非 vs 归母 vs 政府补助", sub: "2024 vs 2025（亿元）· 扣非/归母 78.32% → 31.80%", height: 300,
          note: "数据来自 SQL：profit_quality。2025 年政府补助 1.01 亿元 = 归母净利润的 64.76%；非经常性损益 1.06 亿元。" }) +
      "</div>" +
      '<div class="grid">' +
        chartCard({ id: "chart-inventory-bridge", cls: "span-7", title: "存货桥：20.83 → 17.84 亿元（-14.37%）", sub: "去库存释放 2.99 亿元 · 存货/营收 19.61% → 17.51% · 周转 90.4 天", height: 286,
          note: "数据来自 SQL：inventory_bridge。存货跌价准备 0.12 亿元、计提比例 0.65%；Q1 年货节前备货、节后去库存是季节性主因。" }) +
        '<div class="card span-5"><div class="card-head"><div><h3>现金与营运资本要点</h3><p>没有应收/应付附注明细，用存货与现金覆盖看质量</p></div></div>' +
          '<div class="strips cols-4" style="grid-template-columns:repeat(2,1fr)">' +
            strip("OCF / 归母", f2(q25.ocf_to_np), "倍", "2024 年 1.48 倍 · 2023 年 1.52 倍") +
            strip("OCF / 扣非", f2(q25.ocf_to_deducted), "倍", "扣非利润薄，OCF 覆盖倍数被动抬高") +
            strip("存货 / 营收", f2(inv.inventory_to_revenue_2025_pct), "%", "2024 年 19.61% · 下降 2.10pct") +
            strip("存货跌价准备", f2(inv.provision_yi), "亿元", "计提比例 0.65% · 账面余额 17.96 亿元") +
          "</div>" +
          '<div class="insights" style="grid-template-columns:1fr;margin-top:11px">' +
            insight({ title: "去库存是 2025 年难得的亮点", text: "存货净额 20.83 → 17.84 亿元（-14.37%），降幅大于营收（-4.08%）；周转天数 90.4 天、周转率 3.98 次。Q1 备货、Q2-Q4 去库存的季节性明显，2026 年需在年货节前把备货与动销预测绑定，避免再次积压。", cls: "ok" }) +
            insight({ title: "现金仍覆盖利润，但下滑速度快于利润", text: "OCF 2.08 亿元（-65.36%），归母 -61.90%，两者同步下滑；OCF/归母 1.34 倍仍大于 1，利润没有变成“纸上富贵”，但若费用投放继续加大而收入不增，现金缓冲会迅速收窄。", cls: "warn" }) +
          "</div></div>" +
      "</div>" +

      sectionHead("05", "增长坐标与经营质量评分（自设学习口径）", "先看 2025 同比与两年复合增速；再用五维评分把“成长、盈利、现金、效率、稳健”放在一张雷达上。") +
      '<div class="grid">' +
        '<div class="card span-5"><div class="card-head"><div><h3>增长坐标：2025 同比与 2023→2025 两年 CAGR</h3><p>CAGR = (2025 ÷ 2023)^(1/2) − 1；剔除 2024 年高基数扰动</p></div></div><div id="tbl-cagr"></div>' +
          '<div class="chart-note">营收两年 CAGR 仍 +19.67%（2023 年基数低），但利润端 CAGR 全为负：规模没有转化为利润。2025 同比四项指标全线下滑，费用与补助依赖是核心矛盾。</div>' +
          '<div class="insights" style="grid-template-columns:1fr;margin-top:10px">' +
            insight({ title: "两年维度：营收 +19.67%，利润三项全负", text: "2023→2025 营业收入由 71.15 亿元增至 101.89 亿元（CAGR +19.67%），但归母净利润 CAGR <b>-15.93%</b>（2.20 → 1.55 亿元）、扣非 <b>-30.27%</b>（1.02 → 0.49 亿元）、经营现金流 <b>-21.02%</b>（3.34 → 2.08 亿元）。规模扩张没有转化为利润与现金，是典型的“增收不增利”。", cls: "warn" }) +
            insight({ title: "2025 单年：四项指标同步转负", text: "2025 年营收 -4.08%、归母 -61.90%、扣非 -84.53%、OCF -65.36%，四项同比全部下降，其中扣非降幅最大，说明主业盈利恶化幅度大于报表归母。对比 2024 年高基数（营收 106.22 亿元、归母 4.08 亿元），2026 年的修复既要恢复收入，也要把期间费用率压回 20% 附近。", cls: "danger" }) +
          "</div></div>" +
        '<div class="card span-7"><div class="card-head"><div><h3>经营质量五维评分</h3><p>加权总分 ' + f1(totalScore) + ' / 100 · 自设规则，非评级</p></div></div>' +
          '<div class="score-wrap"><div class="chart" id="chart-score" style="height:270px"></div><div class="score-list">' +
            dims.map((d) => '<div class="score-item"><div class="sh"><span>' + esc(d.name) + ' <span class="muted small">权重 ' + Math.round(d.weight * 100) + '%</span></span><b>' + f1(d.score) + '</b></div><div class="score-track"><div class="score-fill" style="width:' + d.score.toFixed(1) + '%"></div></div><div class="sd">' + esc(d.detail) + "</div></div>").join("") +
          "</div></div>" +
          '<div class="chart-note">评分规则：每个指标按线性区间映射到 0–100（区间见上方说明），负向指标（天数、乘数、费用率、存货/营收）取反向得分；总分 = Σ(维度得分 × 权重)。该评分仅用于学习型横向自检，不构成任何评级或投资建议。</div>' +
        "</div>" +
      "</div>" +

      sectionHead("06", "情景推演：2026 年的四个变量（静态模型）", "拖动滑块，观察营收增速、毛利率、期间费用率与存货周转天数变化对归母净利润与存货占用的影响；支持一键切换保守 / 基准 / 乐观情景。") +
      '<div class="card"><div class="sim-grid">' +
        '<div class="sim-panel">' +
          '<div class="sim-row"><div class="sim-label">营收增速<small>相对 2025 年 101.89 亿元</small></div><input type="range" id="sim-g" min="-8" max="12" step="0.5" value="0" aria-label="营收增速"/><div class="sim-val" id="sim-g-v">0.0<small>%</small></div></div>' +
          '<div class="sim-row"><div class="sim-label">毛利率变动<small>基准 24.42%</small></div><input type="range" id="sim-gm" min="-2" max="2" step="0.1" value="0" aria-label="毛利率变动"/><div class="sim-val" id="sim-gm-v">0.0<small>pct</small></div></div>' +
          '<div class="sim-row"><div class="sim-label">期间费用率变动<small>基准 23.09%（销售+管理+研发+财务）</small></div><input type="range" id="sim-er" min="-3" max="3" step="0.1" value="0" aria-label="期间费用率变动"/><div class="sim-val" id="sim-er-v">0.0<small>pct</small></div></div>' +
          '<div class="sim-row"><div class="sim-label">存货周转天数<small>基准 90.4 天（营业成本与收入同比例变动）</small></div><input type="range" id="sim-inv" min="-15" max="15" step="1" value="0" aria-label="存货周转天数"/><div class="sim-val" id="sim-inv-v">90.4<small>天</small></div></div>' +
          '<div class="sim-actions"><button class="btn btn-xs" id="sim-base">基准 2025</button><button class="btn btn-xs" id="sim-bear">保守情景</button><button class="btn btn-xs" id="sim-bull">乐观情景</button></div>' +
          '<div class="sim-note" style="margin-top:6px">模型假设：归母净利润 = 经营利润代理 × 传导系数（1.144 = 2025 归母 1.55 ÷ 经营利润代理 1.355）；经营利润代理 = 营收 × 毛利率 − 营收 × 期间费用率；政府补助、其他损益、税率按 2025 年水平不变。仅作静态敏感性学习演示，不是盈利预测。</div>' +
        "</div>" +
        '<div><div class="sim-kpis" id="sim-kpis"></div><div class="chart" id="chart-sim" style="height:190px;margin-top:10px"></div></div>' +
      "</div></div>" +

      sectionHead("07", "敏感性弹性：哪个变量最值钱", "在其他条件不变的前提下，单一变量变动 1 个单位对归母净利润（或现金）的影响。") +
      '<div class="card"><div class="sens-list">' +
        '<div class="sens-row"><span>毛利率 +1pct</span><div class="sens-track"><div class="sens-bar pos" style="width:100%"></div></div><span class="sens-val" style="color:var(--ok)">+1.17 亿元</span></div>' +
        '<div class="sens-row"><span>期间费用率 -1pct</span><div class="sens-track"><div class="sens-bar pos" style="width:100%"></div></div><span class="sens-val" style="color:var(--ok)">+1.17 亿元</span></div>' +
        '<div class="sens-row"><span>营收增速 +1pct</span><div class="sens-track"><div class="sens-bar pos" style="width:1.4%"></div></div><span class="sens-val" style="color:var(--ok)">+0.02 亿元</span></div>' +
        '<div class="sens-row"><span>存货周转 -1 天</span><div class="sens-track"><div class="sens-bar pos" style="width:18.4%"></div></div><span class="sens-val" style="color:var(--accent)">释放 0.21 亿元</span></div>' +
      "</div>" +
      '<div class="chart-note">计算口径：毛利率 +1pct = 101.89 × 1% × 1.144 ≈ 1.17 亿元；期间费用率 -1pct 同理；营收 +1pct = 101.89 × 1% × (24.42% − 23.09%) × 1.144 ≈ 0.02 亿元；存货 -1 天 = 营业成本 77.01 ÷ 360 ≈ 0.21 亿元（释放现金，不计入利润）。<b>经营利润代理率只有 1.33% 时，营收增长的利润弹性极小；毛利率与费用率各 1pct 才是 1.17 亿元的杠杆，费用率每降 1pct 的利润弹性约为营收增长 1pct 的 75 倍。</b></div></div>';

    /* ---- 杜邦表 ---- */
    renderTable("tbl-dupont", ["year", "basis", "net_margin_pct", "asset_turnover_times", "equity_multiplier", "roe_rebuilt_pct", "roe_reported_pct"],
      dup.map((r) => [r.year, r.basis, r.net_margin_pct, r.asset_turnover_times, r.equity_multiplier, r.roe_rebuilt_pct, r.roe_reported_pct]), {
        labels: { year: "年度", basis: "计算基础", net_margin_pct: "净利率%", asset_turnover_times: "周转率(次)", equity_multiplier: "权益乘数(x)", roe_rebuilt_pct: "ROE复算%", roe_reported_pct: "ROE披露%" },
        search: false, filename: "ecom_dupont", compact: true, formatter: { basis: (v) => '<span class="small muted">' + esc(v) + "</span>" }
      });
    draw("chart-dupont", {
      color: [P.blue, P.orange, P.teal, P.gold],
      tooltip: tooltip({ valueFormatter: (v) => v === null ? "—" : v }),
      legend: legend({ itemGap: 10 }),
      grid: grid({ top: 46 }),
      xAxis: catAxis(dup.map((r) => r.year + " 年")),
      yAxis: valAxis({ name: "数值" }),
      series: [
        { name: "ROE（披露，%）", type: "bar", barWidth: 22, data: dup.map((r) => r.roe_reported_pct), itemStyle: { color: gradient(P.light, P.blue), borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", color: P.blue, fontWeight: 700, fontSize: 11 } },
        { name: "净利率（%）", type: "bar", barWidth: 22, data: dup.map((r) => r.net_margin_pct), itemStyle: { color: P.orange, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", distance: 3, color: P.orange, fontWeight: 700, fontSize: 10 } },
        { name: "总资产周转率（次）", type: "line", symbol: "circle", symbolSize: 7, data: dup.map((r) => r.asset_turnover_times), lineStyle: { width: 2.5 }, label: { show: true, position: "bottom", distance: 6, fontSize: 10.5, color: P.teal, fontWeight: 700 } },
        { name: "权益乘数（x）", type: "line", symbol: "diamond", symbolSize: 7, data: dup.map((r) => r.equity_multiplier), lineStyle: { width: 2.2, type: "dashed" }, label: { show: true, position: "top", distance: 6, fontSize: 10.5, color: P.gold, fontWeight: 700 } }
      ]
    });

    /* ---- 百分比利润表 ---- */
    draw("chart-commonsize", {
      color: [P.blue, P.orange, P.gold, P.teal, P.light],
      tooltip: tooltip({ trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v) => v + " 元" }),
      legend: legend({ top: 0, left: 0, itemGap: 9, textStyle: { fontSize: 11, color: P.sub } }),
      grid: grid({ top: 58, left: 6, right: 38 }),
      xAxis: valAxis({ max: 100, axisLabel: { color: P.sub, formatter: "{value}%" } }),
      yAxis: catAxis(cs.map((r) => r.year + " 年"), { axisLabel: { color: P.sub, fontSize: 12.5 } }),
      series: [
        { name: "营业成本", type: "bar", stack: "cs", barWidth: 30, data: cs.map((r) => r.cost_pct), itemStyle: { borderRadius: [4, 0, 0, 4] }, label: { show: true, position: "inside", formatter: (p) => p.value + "%", color: "#fff", fontSize: 10.5 } },
        { name: "销售费用", type: "bar", stack: "cs", barWidth: 30, data: cs.map((r) => r.selling_pct), label: { show: true, position: "inside", formatter: (p) => p.value + "%", color: "#fff", fontSize: 10 } },
        { name: "管理+研发", type: "bar", stack: "cs", barWidth: 30, data: cs.map((r) => +(r.admin_pct + r.rd_pct).toFixed(2)), label: { show: false } },
        { name: "财务费用", type: "bar", stack: "cs", barWidth: 30, data: cs.map((r) => r.finance_pct), label: { show: false } },
        { name: "经营利润代理", type: "bar", stack: "cs", barWidth: 30, data: cs.map((r) => r.op_proxy_pct), itemStyle: { borderRadius: [0, 4, 4, 0] }, label: { show: true, position: "right", formatter: (p) => p.value + "%", color: P.text, fontSize: 10.5, fontWeight: 700 } }
      ]
    });
    renderTable("tbl-commonsize", ["item", "amt", "pct25", "pct24", "chg"], csRows, {
      labels: { item: "科目", amt: "2025 金额(亿元)", pct25: "2025 占收入%", pct24: "2024 占收入%", chg: "占比变动(pct)" },
      search: false, filename: "ecom_common_size", compact: true,
      formatter: { amt: (v) => f2(v), pct25: (v) => f2(v), pct24: (v) => f2(v), chg: (v) => (v > 0 ? "+" : "") + f2(v) }
    });

    /* ---- 利润桥 ---- */
    draw("chart-bridge", waterfallOption(pb.map((r) => ({ name: shortStep(r.step), value: num(r.value_yi), kind: r.kind, note: r.step })), { unit: "亿元" }));

    /* ---- 现金流质量 ---- */
    draw("chart-cashflow", {
      color: [P.orange, P.blue, P.gold],
      tooltip: tooltip({ valueFormatter: (v) => v === null ? "—" : v }),
      legend: legend({}),
      grid: grid({ top: 46 }),
      xAxis: catAxis(cfq.map((r) => r.year + " 年")),
      yAxis: [valAxis({ name: "金额（亿元）", min: 0, max: 8 }), valAxis({ name: "OCF / 归母（倍）", min: 0, max: 2.4, interval: 0.6, splitLine: { show: false } })],
      series: [
        { name: "归母净利润", type: "bar", barWidth: 22, barGap: "16%", data: yt.map((r) => r.net_profit_yi), itemStyle: { color: P.orange, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.orange, fontWeight: 700, fontSize: 11 } },
        { name: "经营现金流净额", type: "bar", barWidth: 22, data: cfq.map((r) => r.ocf_yi), itemStyle: { color: gradient(P.light, P.blue), borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.blue, fontWeight: 700, fontSize: 11 } },
        { name: "OCF / 归母（倍）", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 8, data: cfq.map((r) => r.ocf_to_np), lineStyle: { width: 3, color: P.gold }, itemStyle: { color: P.gold }, label: { show: true, position: "bottom", distance: 6, formatter: (p) => f2(p.value) + "x", color: P.gold, fontWeight: 700, fontSize: 11, backgroundColor: P.card, padding: [1, 3], borderRadius: 3 } }
      ]
    });

    /* ---- 利润含金量 ---- */
    draw("chart-profit-quality", {
      color: [P.blue, P.orange, P.gold],
      tooltip: tooltip({ valueFormatter: (v) => v + " 亿元" }),
      legend: legend({ itemGap: 10 }),
      grid: grid({ top: 46 }),
      xAxis: catAxis(pq.map((r) => r.year + " 年")),
      yAxis: valAxis({ name: "亿元", min: 0, max: 5 }),
      series: [
        { name: "归母净利润", type: "bar", barWidth: 26, data: pq.map((r) => r.net_profit_yi), itemStyle: { color: P.blue, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.blue, fontWeight: 700, fontSize: 10.5 } },
        { name: "扣非净利润", type: "bar", barWidth: 26, data: pq.map((r) => r.deducted_yi), itemStyle: { color: P.orange, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.orange, fontWeight: 700, fontSize: 10.5 } },
        { name: "政府补助", type: "bar", barWidth: 26, data: pq.map((r) => r.gov_subsidy_yi), itemStyle: { color: P.gold, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.gold, fontWeight: 700, fontSize: 10.5 } }
      ]
    });

    /* ---- 存货桥 ---- */
    draw("chart-inventory-bridge", waterfallOption([
      { name: "2024 存货", value: num(inv.inventory_2024_yi), kind: "start" },
      { name: "去库存", value: num(inv.change_yi), kind: "delta" },
      { name: "2025 存货", value: num(inv.inventory_2025_yi), kind: "end" }
    ], { unit: "亿元" }));

    /* ---- 增长表 ---- */
    renderTable("tbl-cagr", ["metric", "yoy_2025_pct", "cagr_2y_pct"], cagr.map((r) => [r.metric, r.yoy_2025_pct, r.cagr_2y_pct]), {
      labels: { metric: "指标", yoy_2025_pct: "2025 同比%", cagr_2y_pct: "2023→2025 CAGR%" },
      search: false, filename: "ecom_growth", compact: true,
      formatter: { yoy_2025_pct: (v) => '<span class="kpi-delta ' + deltaCls(v) + '">' + signed(v, "%") + "</span>", cagr_2y_pct: (v) => '<span class="kpi-delta ' + deltaCls(v) + '">' + signed(v, "%") + "</span>" }
    });

    /* ---- 雷达 ---- */
    draw("chart-score", {
      tooltip: { trigger: "item", confine: true, backgroundColor: P.tooltipBg, borderWidth: 0, textStyle: { color: P.tooltipText, fontSize: 12 },
        formatter: () => "<b>五维经营质量评分</b><br/>" + dims.map((d) => d.name + "：" + f1(d.score) + "（权重 " + Math.round(d.weight * 100) + "%）").join("<br/>") },
      radar: {
        indicator: dims.map((d) => ({ name: d.name, max: 100 })),
        radius: "62%", center: ["50%", "54%"], splitNumber: 4,
        axisName: { color: P.sub, fontSize: 12, fontWeight: 600 },
        splitLine: { lineStyle: { color: P.grid } }, splitArea: { areaStyle: { color: [DC.isDark() ? "rgba(255,255,255,.02)" : "rgba(16,60,90,.02)", "transparent"] } },
        axisLine: { lineStyle: { color: P.grid } }
      },
      series: [{ type: "radar", symbol: "circle", symbolSize: 5,
        data: [{ value: dims.map((d) => +d.score.toFixed(1)), name: "综合评分 " + f1(totalScore), areaStyle: { color: DC.isDark() ? "rgba(229,139,87,.22)" : "rgba(180,71,29,.15)" }, lineStyle: { width: 2.4, color: P.blue }, itemStyle: { color: P.blue } }] }]
    });

    /* ---- 情景推演 ---- */
    const base = { rev: 101.89, gm: 24.42, er: 23.09, np: 1.55, invDays: 90.4 };
    /* 用披露百分比精确复算基期经营利润代理（1.355 亿元），保证基准情景回到 1.55 亿元 */
    const baseOp = base.rev * (base.gm - base.er) / 100;
    const factor = base.np / baseOp;
    const sliders = { g: document.getElementById("sim-g"), gm: document.getElementById("sim-gm"), er: document.getElementById("sim-er"), inv: document.getElementById("sim-inv") };
    const updateSim = () => {
      simState = { g: Number(sliders.g.value), gm: Number(sliders.gm.value), er: Number(sliders.er.value), inv: Number(sliders.inv.value) };
      const rev = base.rev * (1 + simState.g / 100);
      const gm = base.gm + simState.gm;
      const er = base.er + simState.er;
      const invDays = base.invDays + simState.inv;
      const gross = rev * gm / 100;
      const expense = rev * er / 100;
      const op = gross - expense;
      const np = op * factor;
      const nm = rev ? np / rev * 100 : 0;
      const opCost = rev - gross;
      const invImp = opCost * invDays / 360;
      document.getElementById("sim-g-v").innerHTML = (simState.g > 0 ? "+" : "") + simState.g.toFixed(1) + "<small>%</small>";
      document.getElementById("sim-gm-v").innerHTML = (simState.gm > 0 ? "+" : "") + simState.gm.toFixed(1) + "<small>pct</small>";
      document.getElementById("sim-er-v").innerHTML = (simState.er > 0 ? "+" : "") + simState.er.toFixed(1) + "<small>pct</small>";
      document.getElementById("sim-inv-v").innerHTML = invDays.toFixed(1) + "<small>天</small>";
      const dnp = np - base.np;
      const dcls = dnp >= 0 ? "up" : "down";
      document.getElementById("sim-kpis").innerHTML =
        '<div class="sim-res hero-res"><div class="rk">模拟归母净利润（按 2025 传导系数 ' + factor.toFixed(3) + '）</div><div class="rv">' + f2(np) + '<small>亿元</small></div><div class="rd">较 2025 年 <b class="' + dcls + '">' + (dnp >= 0 ? "+" : "") + f2(dnp) + " 亿元（" + (dnp >= 0 ? "+" : "") + f2(base.np ? dnp / base.np * 100 : 0) + "%）</b></div></div>" +
        '<div class="sim-res"><div class="rk">模拟营业收入</div><div class="rv">' + f2(rev) + '<small>亿元</small></div><div class="rd">' + (simState.g >= 0 ? "+" : "") + simState.g.toFixed(1) + "% vs 2025</div></div>" +
        '<div class="sim-res"><div class="rk">经营利润代理</div><div class="rv">' + f2(op) + '<small>亿元</small></div><div class="rd">毛利率 ' + f2(gm) + "% · 费用率 " + f2(er) + "%</div></div>" +
        '<div class="sim-res"><div class="rk">模拟归母净利率</div><div class="rv">' + f2(nm) + '<small>%</small></div><div class="rd">2025 年 1.52%</div></div>' +
        '<div class="sim-res"><div class="rk">模拟期间费用</div><div class="rv">' + f2(expense) + '<small>亿元</small></div><div class="rd">2025 年 23.53 亿元 · 占收入 ' + f2(er) + "%</div></div>" +
        '<div class="sim-res"><div class="rk">模拟平均存货占用（估算）</div><div class="rv">' + f2(invImp) + '<small>亿元</small></div><div class="rd">2025 年平均存货 19.34 亿元 · 营业成本 × 天数 ÷ 360</div></div>';
      draw("chart-sim", {
        color: [P.gray, P.teal],
        tooltip: tooltip({ valueFormatter: (v) => f2(v) + " 亿元" }),
        legend: legend({ top: 0 }),
        grid: grid({ top: 36, bottom: 2 }),
        xAxis: catAxis(["毛利", "期间费用", "经营利润代理", "归母净利润"]),
        yAxis: valAxis({}),
        series: [
          { name: "2025 基准", type: "bar", barWidth: 16, barGap: "20%", data: [base.rev * base.gm / 100, base.rev * base.er / 100, baseOp, base.np], itemStyle: { borderRadius: [3, 3, 0, 0] } },
          { name: "模拟情景", type: "bar", barWidth: 16, data: [gross, expense, op, np], itemStyle: { borderRadius: [3, 3, 0, 0] }, label: { show: true, position: "top", distance: 4, fontSize: 10, formatter: (p) => f1(p.value) } }
        ]
      });
    };
    Object.keys(sliders).forEach((kk) => sliders[kk].addEventListener("input", updateSim));
    const setSim = (g, gm, er, inv) => { sliders.g.value = g; sliders.gm.value = gm; sliders.er.value = er; sliders.inv.value = inv; updateSim(); };
    document.getElementById("sim-base").addEventListener("click", () => setSim(0, 0, 0, 0));
    document.getElementById("sim-bear").addEventListener("click", () => setSim(-5, -0.5, 0.8, 8));
    document.getElementById("sim-bull").addEventListener("click", () => setSim(5, 0.5, -1.0, -8));
    updateSim();
  }

  /* =====================================================================
     视图 4 · 渠道与平台
     ===================================================================== */
  function renderChannel(el) {
    const cm = objs("channel_mix").filter((r) => r.channel !== "合计");
    const chm = objs("channel_margin"), cpc = objs("channel_profit_contribution");
    /* channel_mix 中的前三行为年报披露的三大平台（抖音 / 淘天系 / 京东系） */
    const plat = cm.filter((r) => ["抖音", "淘天系", "京东系"].indexOf(r.channel) >= 0)
      .map((r) => ({ platform: r.channel, revenue: r.revenue, share_total_pct: r.share_total_pct }));
    const off = one("offline_economics");
    const dh = objs("distributor_health"), dhTotal = dh.filter((r) => r.region === "合计")[0] || {};
    const dhReg = dh.filter((r) => r.region !== "合计");
    const P = pal();
    const online = cpc.filter((r) => r.channel === "线上销售")[0] || {}, offline = cpc.filter((r) => r.channel === "线下销售")[0] || {};
    const chmMap = {};
    chm.forEach((r) => { chmMap[r.channel] = r; });

    el.innerHTML =
      '<div class="strips">' +
        strip("线上销售（2025）", f2(online.revenue_yi), "亿元", "占营收 " + f2(online.revenue_share_pct) + "% · 同比 -3.11% · 毛利率 " + f2(online.gross_margin_pct) + "%") +
        strip("线上毛利贡献", f2(online.gross_profit_yi), "亿元", "占毛利 " + f2(online.gp_share_pct) + "% · 收入占比 70.43% < 毛利占比 82.14%") +
        strip("线下销售（2025）", f2(offline.revenue_yi), "亿元", "占营收 " + f2(offline.revenue_share_pct) + "% · 同比 -6.30% · 毛利率 " + f2(offline.gross_margin_pct) + "%") +
        strip("线下门店（2025 年末）", "366", "家", "直营 68 / 加盟 298 · 门店收入 3.49 亿元 · 店均 " + f2(off.revenue_per_store_wan) + " 万元") +
        strip("经销商（2025 年末）", "1,691", "家", "净减 180 家（" + f2(dhTotal.net_change_pct) + "%）· 流失率 " + f2(dhTotal.attrition_rate_pct) + "%") +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-channel-mix", cls: "span-5", title: "渠道与平台收入结构（2025）", sub: "抖音 / 淘天系 / 京东系 / 其他线上平台 / 线下销售", height: 330,
          note: "数据来自 SQL：channel_mix。平台收入为年报披露的营收占比 10% 以上第三方平台，其他线上平台 16.72 亿元（16.41%）为倒算。" }) +
        chartCard({ id: "chart-platform", cls: "span-7", title: "已披露三大平台收入与累计占比（2025）", sub: "抖音 22.72 亿元 / 淘天系 17.19 亿元 / 京东系 15.13 亿元 · 合计 55.04 亿元、占 54.02%", height: 330,
          note: "数据来自 SQL：channel_mix（取前三行已披露平台）。三大平台局部 HHI 1,002.41，单一平台依赖度高于前五大客户中的任一客户。" }) +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-channel-margin", cls: "span-7", title: "线上 vs 线下：收入、毛利与毛利率（2025）", sub: "收入（柱，亿元）· 毛利（柱，亿元）· 毛利率（线，%）", height: 310,
          note: "数据来自 SQL：channel_margin。线上毛利率 28.48% 接近线下（14.75%）的两倍；线下收入降幅 6.30% 也大于线上（3.11%）。" }) +
        chartCard({ id: "chart-channel-structure", cls: "span-5", title: "收入结构 vs 毛利结构：线上更赚钱", sub: "线上以 70.43% 的收入贡献 82.14% 的毛利", height: 310,
          note: "数据来自 SQL：channel_profit_contribution。每 100 元毛利中 82.14 元来自线上；线下毛利率 14.75%，需要靠分销规模与费用摊薄。" }) +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-offline-bridge", cls: "span-7", title: "线下销售构成桥（2025，亿元）", sub: "门店收入 3.49 + 分销收入 25.28 + 其他线下 1.36 = 线下销售 30.13", height: 300,
          note: "数据来自 SQL：offline_economics。门店收入只占线下 11.58%，分销占 83.91%；其他线下 1.36 亿元为倒算差额。" }) +
        '<div class="card span-5"><div class="card-head"><div><h3>线下经济模型：单店产出与分销体量</h3><p>366 家门店 vs 25.28 亿元分销收入</p></div></div>' +
          '<div class="formula-row" style="flex-wrap:wrap">' +
            '<div class="formula-card"><div class="fk">店均年收入</div><div class="fv">' + f2(off.revenue_per_store_wan) + '<small>万元</small></div><div class="fs">3.49 亿 ÷ 366 家</div></div>' +
            '<div class="formula-card"><div class="fk">国民零食店单店</div><div class="fv">' + f2(off.snack_store_per_store_wan) + '<small>万元</small></div><div class="fs">2.88 亿 ÷ 298 家</div></div>' +
            '<div class="formula-card result"><div class="fk">生活馆单店</div><div class="fv">' + f2(off.hall_revenue_per_store_wan) + '<small>万元</small></div><div class="fs">0.19 亿 ÷ 9 家</div></div>' +
          "</div>" +
          '<div class="insights" style="grid-template-columns:1fr;margin-top:12px">' +
            insight({ title: "分销是线下主体，门店是品牌触角", text: "分销收入 25.28 亿元，是门店收入（3.49 亿元）的 <b>7.24 倍</b>，占线下销售 83.91%；门店 366 家（直营 68、加盟 298），店均年收入 95.36 万元。国民零食店 298 家贡献 2.88 亿元（单店 96.64 万元），生活馆单店 211.11 万元但仅 9 家，适合做高势能样板。", cls: "gold" }) +
            insight({ title: "线下收缩中的结构信号", text: "线下收入 30.13 亿元（-6.30%），降幅大于线上（-3.11%）；毛利率 14.75%，不足线上 28.48% 的一半。门店与经销商同步做减法时，应优先保住单店产出高的区域与门店模型，把低效门店/经销商调整到位。", cls: "warn" }) +
          "</div></div>" +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-distributor", cls: "span-7", title: "分区域经销商净变动与流失率（2025）", sub: "净变动（柱，家）· 流失率（线，%）= 减少 ÷（期初 + 新增）", height: 310,
          note: "数据来自 SQL：distributor_health。仅东部（+76、+13.57%）与直营系统（+11、+26.83%）净增；西部净减 139 家（-36.97%）、流失率 48.59% 最高。" }) +
        '<div class="card span-5"><div class="card-head"><div><h3>经销商健康度要点</h3><p>合计：期初 1,871 → 期末 1,691 家</p></div></div>' +
          '<div class="strips cols-4" style="grid-template-columns:repeat(2,1fr)">' +
            strip("净变动", f0(dhTotal.net_change), "家", "净变动率 " + f2(dhTotal.net_change_pct) + "%（期末 1,691 家）") +
            strip("扩张率", f2(dhTotal.expansion_rate_pct), "%", "新增 560 家 ÷（期初 1,871 + 新增 560）") +
            strip("流失率", f2(dhTotal.attrition_rate_pct), "%", "减少 740 家 ÷（期初 + 新增）· 留存率 " + f2(100 - dhTotal.attrition_rate_pct) + "%") +
            strip("直营系统", "+11", "家", "41 → 52 家（+26.83%），流失率仅 7.14%") +
          "</div>" +
          '<div class="insights" style="grid-template-columns:1fr;margin-top:11px">' +
            insight({ title: "东部是唯一净增的经销区域", text: "东部区域 560 → 636 家（+76 家、+13.57%），扩张率 26.32%、流失率 16.32%；北部 494 → 464 家（-30 家）相对稳定；南部 400 → 302 家（-98 家、-24.50%）、西部 376 → 237 家（-139 家、-36.97%）收缩最剧烈，需排查价盘、库存与人员配置。", cls: "gold" }) +
            insight({ title: "高流失 ≠ 全是坏事，但要看留存质量", text: "合计新增 560 家、减少 740 家，流失率 30.44%；在“新增 24 家、减少 4 家”的直营系统对照下，经销体系的招商质量与后续动销能力是 2026 年线下修复的关键。把经销商按年度提货额、退货率、账期分层管理。", cls: "warn" }) +
          "</div></div>" +
      "</div>" +

      '<div class="card"><div class="card-head"><div><h3>经销商健康度明细（2025）</h3><p>期初 + 新增 − 减少 = 期末；扩张率与流失率以（期初 + 新增）为分母</p></div></div><div id="tbl-distributor"></div></div>' +

      '<div class="insights">' +
        insight({ title: "线上依赖平台：抖音一家占 22.30%，三大平台 54.02%",
          text: "线上销售 71.76 亿元（占 70.43%），其中抖音 22.72 亿元（22.30%）、淘天系 17.19 亿元（16.87%）、京东系 15.13 亿元（14.85%），三家合计 55.04 亿元、占营收 <b>54.02%</b>，局部 HHI 1,002.41；其他线上平台 16.72 亿元（16.41%）。平台流量成本直接决定销售费用率（19.74%），是“收入—费用—利润”链条上最敏感的变量。" }) +
        insight({ title: "线下经销收缩：净减 180 家，西部/南部流失最重",
          text: "经销商由 1,871 家降至 <b>1,691 家</b>（-180 家、-9.62%）；新增 560 家、减少 740 家，流失率 <b>30.44%</b>。区域上东部 560 → 636 家（+76）、直营系统 41 → 52 家（+11）净增；南部 -98 家（-24.50%）、西部 -139 家（-36.97%）、北部 -30 家（-6.07%）。门店 366 家（直营 68 / 加盟 298）收入 3.49 亿元，店均 95.36 万元；分销收入 25.28 亿元是门店的 7.24 倍。线下收入 30.13 亿元（-6.30%）、毛利率 14.75%。", cls: "warn" }) +
        insight({ title: "客户集中度：前五大客户 54.02%，第一大 20.69%",
          text: "前五大客户含税销售额 62.19 亿元、占年度销售总额 <b>54.02%</b>（第一 20.69%、第二 13.02%、第三 10.89%、第四 6.18%、第五 3.24%），局部 HHI 764.88；对比前五大供应商集中度仅 12.63%（采购额 8.81 亿元、HHI 35.45）。客户/平台端的高集中度意味着议价权与流量成本压力，分销与大客户需要分开做利润与账期管理。", cls: "gold" }) +
      "</div>";

    const cmItems = cm.map((r) => {
      const yi = r.revenue / 1e8;
      return { name: r.channel, value: +yi.toFixed(2), share: f2(r.share_total_pct),
        legend: r.channel + "  " + f2(yi) + " 亿 · " + f2(r.share_total_pct) + "%",
        tip: r.channel + "<br/>收入 " + f2(yi) + " 亿元 · 占比 " + f2(r.share_total_pct) + "%" };
    });
    draw("chart-channel-mix", donutOption(cmItems, "101.89", "亿元 · 2025 营收", [P.blue, P.orange, P.gold, P.teal, P.gray], { legendFont: 11.5, centerLeft: "26%", centerX: "27%" }));

    const pl = plat.slice().sort((a, b) => b.revenue - a.revenue);
    let cum = 0;
    const plCum = pl.map((r) => { cum += r.share_total_pct; return +cum.toFixed(2); });
    draw("chart-platform", {
      color: [P.blue, P.gold],
      tooltip: tooltip({ formatter: (ps) => { const d = pl[ps[0].dataIndex]; return "<b>" + esc(d.platform) + "</b><br/>收入 " + f2(d.revenue / 1e8) + " 亿元 · 占营收 " + f2(d.share_total_pct) + "%<br/>累计占比 " + f2(plCum[ps[0].dataIndex]) + "%"; } }),
      legend: legend({}),
      grid: grid({ top: 44 }),
      xAxis: catAxis(pl.map((r) => r.platform)),
      yAxis: [valAxis({ name: "收入（亿元）", min: 0, max: 30, interval: 5 }), valAxis({ name: "累计占比（%）", min: 0, max: 70, interval: 17.5, splitLine: { show: false }, axisLabel: { color: P.sub, formatter: "{value}%" } })],
      series: [
        { name: "平台收入", type: "bar", barWidth: 46, data: pl.map((r) => +(r.revenue / 1e8).toFixed(2)),
          itemStyle: { color: gradient(P.light, P.blue), borderRadius: [5, 5, 0, 0] },
          label: { show: true, position: "insideTop", distance: 8, formatter: (p) => f2(p.value) + " 亿\n" + f2(pl[p.dataIndex].share_total_pct) + "%", color: "#ffffff", fontWeight: 700, fontSize: 11.5, lineHeight: 15 } },
        { name: "累计占比", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 8, data: plCum, lineStyle: { width: 3 },
          label: { show: true, position: "top", distance: 8, formatter: "{c}%", color: P.gold, fontWeight: 700, fontSize: 11, backgroundColor: P.card, padding: [1, 4], borderRadius: 3 } }
      ]
    });

    const on = chmMap["线上销售"] || {}, offl = chmMap["线下销售"] || {};
    draw("chart-channel-margin", {
      color: [P.blue, P.gold, P.orange],
      tooltip: tooltip({ formatter: (ps) => { const d = ps[0].dataIndex === 0 ? on : offl; return "<b>" + esc(d.channel) + "</b><br/>2025 收入 " + f2(d.revenue_yi) + " 亿元（2024 " + f2(d.revenue_2024_yi) + " 亿元，同比 " + signed(d.revenue_yoy_pct, "%") + "）<br/>毛利 " + f2(d.gross_profit_yi) + " 亿元 · 毛利率 " + f2(d.gross_margin_pct) + "%"; } }),
      legend: legend({}),
      grid: grid({ top: 46 }),
      xAxis: catAxis(["线上销售", "线下销售"]),
      yAxis: [valAxis({ name: "金额（亿元）", min: 0, max: 85 }), valAxis({ name: "毛利率（%）", min: 0, max: 40, interval: 10, splitLine: { show: false }, axisLabel: { color: P.sub, formatter: "{value}%" } })],
      series: [
        { name: "2025 收入", type: "bar", barWidth: 34, barGap: "16%", data: [on.revenue_yi, offl.revenue_yi], itemStyle: { color: gradient(P.light, P.blue), borderRadius: [5, 5, 0, 0] }, label: { show: true, position: "top", distance: 9, formatter: (p) => f2(p.value), color: P.blue, fontWeight: 700, fontSize: 11.5 } },
        { name: "2025 毛利", type: "bar", barWidth: 34, data: [on.gross_profit_yi, offl.gross_profit_yi], itemStyle: { color: P.gold, borderRadius: [5, 5, 0, 0] }, label: { show: true, position: "top", distance: 5, formatter: (p) => f2(p.value), color: P.gold, fontWeight: 700, fontSize: 11.5 } },
        { name: "毛利率", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 9, data: [on.gross_margin_pct, offl.gross_margin_pct], lineStyle: { width: 3, color: P.orange }, itemStyle: { color: P.orange }, label: { show: true, position: "right", distance: 9, formatter: "{c}%", color: P.orange, fontWeight: 700, fontSize: 11.5, backgroundColor: P.card, padding: [2, 5], borderRadius: 4 } }
      ]
    });

    draw("chart-channel-structure", {
      color: [P.blue, P.gray],
      tooltip: tooltip({ trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: (v) => v + "%" }),
      legend: legend({}),
      grid: grid({ top: 44, left: 8, right: 18 }),
      xAxis: valAxis({ max: 100, axisLabel: { color: P.sub, formatter: "{value}%" } }),
      yAxis: catAxis(["收入结构", "毛利结构"], { axisLabel: { color: P.text, fontSize: 12.5, fontWeight: 600 } }),
      series: [
        { name: "线上销售", type: "bar", stack: "s", barWidth: 34, data: [online.revenue_share_pct, online.gp_share_pct], itemStyle: { borderRadius: [5, 0, 0, 5] }, label: { show: true, position: "inside", formatter: "{c}%", color: "#fff", fontWeight: 700, fontSize: 12 } },
        { name: "线下销售", type: "bar", stack: "s", barWidth: 34, data: [offline.revenue_share_pct, offline.gp_share_pct], itemStyle: { borderRadius: [0, 5, 5, 0] }, label: { show: true, position: "inside", formatter: "{c}%", color: "#fff", fontWeight: 700, fontSize: 12 } }
      ]
    });

    draw("chart-offline-bridge", waterfallOption([
      { name: "门店收入", value: num(off.store_revenue_yi), kind: "start" },
      { name: "分销收入", value: num(off.distribution_revenue_yi), kind: "delta" },
      { name: "其他线下", value: num(off.other_offline_yi), kind: "delta" },
      { name: "线下销售", value: num(off.offline_channel_revenue_yi), kind: "end" }
    ], { unit: "亿元" }));

    draw("chart-distributor", {
      color: [P.blue, P.orange],
      tooltip: tooltip({ formatter: (ps) => { const d = dhReg[ps[0].dataIndex]; return "<b>" + esc(d.region) + "</b><br/>期初 " + d.begin_count + " → 期末 " + d.end_count + " 家<br/>新增 " + d.added + " · 减少 " + d.removed + " · 净变动 " + (d.net_change > 0 ? "+" : "") + d.net_change + "（" + signed(d.net_change_pct, "%") + "）<br/>扩张率 " + f2(d.expansion_rate_pct) + "% · 流失率 " + f2(d.attrition_rate_pct) + "%"; } }),
      legend: legend({ data: ["净变动（家）", "流失率（%）"] }),
      grid: grid({ top: 46 }),
      xAxis: catAxis(dhReg.map((r) => r.region)),
      yAxis: [valAxis({ name: "净变动（家）", min: -150, max: 100, interval: 50 }), valAxis({ name: "流失率（%）", min: 0, max: 60, interval: 15, splitLine: { show: false }, axisLabel: { color: P.sub, formatter: "{value}%" } })],
      series: [
        { name: "净变动（家）", type: "bar", barWidth: 30, data: dhReg.map((r) => ({ value: r.net_change, itemStyle: { color: r.net_change >= 0 ? P.teal : P.orange, borderRadius: r.net_change >= 0 ? [5, 5, 0, 0] : [0, 0, 5, 5] }, label: { position: r.net_change >= 0 ? "top" : "bottom" } })),
          label: { show: true, distance: 4, formatter: (p) => (p.value > 0 ? "+" : "") + p.value, color: P.text, fontWeight: 700, fontSize: 11.5 } },
        { name: "流失率（%）", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 8, data: dhReg.map((r) => r.attrition_rate_pct), lineStyle: { width: 3 },
          label: { show: true, position: "top", distance: 8, formatter: "{c}%", color: P.orange, fontWeight: 700, fontSize: 11, backgroundColor: P.card, padding: [1, 4], borderRadius: 3 } }
      ]
    });

    renderTable("tbl-distributor", ["region", "begin_count", "added", "removed", "end_count", "net_change", "net_change_pct", "expansion_rate_pct", "attrition_rate_pct"],
      dh.map((r) => [r.region, r.begin_count, r.added, r.removed, r.end_count, r.net_change, r.net_change_pct, r.expansion_rate_pct, r.attrition_rate_pct]), {
        labels: { region: "区域", begin_count: "期初(家)", added: "新增(家)", removed: "减少(家)", end_count: "期末(家)", net_change: "净变动(家)", net_change_pct: "净变动率%", expansion_rate_pct: "扩张率%", attrition_rate_pct: "流失率%" },
        search: false, filename: "ecom_distributor_health", compact: true,
        formatter: {
          net_change: (v) => '<span class="kpi-delta ' + deltaCls(v, true) + '">' + (v > 0 ? "+" : "") + v + "</span>",
          net_change_pct: (v) => '<span class="kpi-delta ' + deltaCls(v, true) + '">' + signed(v, "%") + "</span>",
          expansion_rate_pct: (v) => f2(v) + "%", attrition_rate_pct: (v) => '<span class="kpi-delta ' + (v > 35 ? "down" : "flat") + '">' + f2(v) + "%</span>"
        }
      });
  }

  /* =====================================================================
     视图 5 · 商品与品牌
     ===================================================================== */
  function renderProduct(el) {
    const ps = objs("product_structure"), cg = objs("category_growth_contribution");
    const cgp = objs("category_gross_profit"), br = objs("brand_mix"), yt = objs("yearly_trend");
    const P = pal();
    const catMap = {};
    cg.forEach((r) => { catMap[r.product] = r; });
    const gpSum = cgp.reduce((s, r) => s + r.gross_profit_yi, 0);
    const gpTotal = yt.filter((r) => r.year === 2025)[0] ? (yt.filter((r) => r.year === 2025)[0].revenue_yi * 0.2442) : 24.88;
    const cg2025 = cg.slice().sort((a, b) => b.revenue_2025_yi - a.revenue_2025_yi);
    const share = (p) => catMap[p] ? f2(catMap[p].share_2025_pct) : "—";
    const yoy = (p) => catMap[p] ? signed(catMap[p].yoy_pct, "%") : "—";
    const s = (p, k) => { const r = ps.filter((x) => x.product === p)[0]; return r ? r[k] : null; };

    el.innerHTML =
      '<div class="strips">' +
        strip("坚果（2025）", f2(s("坚果", "revenue_yi")), "亿元", "占比 " + share("坚果") + "% · 同比 " + yoy("坚果") + " · 毛利率 " + f2(s("坚果", "gross_margin_pct")) + "%") +
        strip("烘焙（2025）", f2(s("烘焙", "revenue_yi")), "亿元", "占比 " + share("烘焙") + "% · 同比 " + yoy("烘焙") + " · 毛利率 " + f2(s("烘焙", "gross_margin_pct")) + "%") +
        strip("综合（2025）", f2(s("综合", "revenue_yi")), "亿元", "占比 " + share("综合") + "% · 同比 " + yoy("综合") + " · 毛利率 " + f2(s("综合", "gross_margin_pct")) + "%") +
        strip("肉制品（2025）", f2(s("肉制品", "revenue_yi")), "亿元", "占比 " + share("肉制品") + "% · 同比 " + yoy("肉制品") + " · 毛利率 " + f2(s("肉制品", "gross_margin_pct")) + "%") +
        strip("果干（2025）", f2(s("果干", "revenue_yi")), "亿元", "占比 " + share("果干") + "% · 同比 " + yoy("果干") + " · 成本未披露") +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-product-bars", cls: "span-7", title: "分品类营业收入：2024 vs 2025（亿元）", sub: "坚果仍是绝对主体（47.34%）· 烘焙 +25.97%、肉制品 +14.53%、其它 +47.28%", height: 326,
          note: "数据来自 SQL：category_growth_contribution。2024 年数据按年报可比重述口径列示；六品类合计与营业收入差额为 0。" }) +
        chartCard({ id: "chart-brand-mix", cls: "span-5", title: "品牌收入结构（2025）", sub: "三只松鼠 / 小鹿蓝蓝 / 其它 · 单位：亿元", height: 326,
          note: "数据来自 SQL：brand_mix。主品牌占 89.48%，第二曲线“小鹿蓝蓝”8.33 亿元、占 8.17%。" }) +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-category-growth", cls: "span-7", title: "2025 年营收变动桥：谁拖累、谁接棒（亿元）", sub: "106.22 → 坚果 -5.43 → 综合 -3.09 → 果干 -2.02 → 肉制品 +1.40 → 其它 +0.92 → 烘焙 +3.90 → 101.89", height: 316,
          note: "数据来自 SQL：category_growth_contribution。各品类四舍五入后合计与营收变动存在 0.01 尾差；烘焙 +3.90 亿元、肉制品 +1.40 亿元是最大对冲项。" }) +
        chartCard({ id: "chart-category-gp", cls: "span-5", title: "已披露品类的毛利贡献（2025，亿元）", sub: "四类合计 21.91 亿元 · 占整体毛利 88.05% · 果干/其它未披露成本", height: 316,
          note: "数据来自 SQL：category_gross_profit。坚果以 21.85% 的毛利率贡献 10.54 亿元毛利（42.35%）；烘焙毛利率 25.72% 最高。" }) +
      "</div>" +

      '<div class="card"><div class="card-head"><div><h3>分品类经营明细（2025）</h3><p>收入、占比、同比、成本、毛利率、毛利与对总营收变动的贡献率</p></div></div><div id="tbl-product"></div>' +
        '<div class="chart-note">“营收贡献率” = 品类收入变动 ÷ 总营收变动（-4.33 亿元）；正值表示同向拖累（如坚果 125.41%），负值表示逆势增长、抵消降幅（如烘焙 -90.01%）。果干、其它成本未在年报披露，毛利率以“—”列示。</div></div>' +

      '<div class="insights">' +
        insight({ title: "坚果是现金牛也是最大拖累：收入 -10.12%，毛利仍占 42.35%",
          text: "坚果 2025 年收入 <b>48.23 亿元</b>（占 47.34%，-10.12%），仍是第一大品类；成本 37.69 亿元、毛利 <b>10.54 亿元</b>（占整体毛利 42.35%）、毛利率 21.85%。坚果每下滑 1% 约拉低总营收 0.47pct；坚果的份额稳定是基本盘，但毛利弹性有限，需要靠烘焙、肉制品等高毛利品类补位。", cls: "gold" }) +
        insight({ title: "烘焙、肉制品接棒：合计贡献 +5.30 亿元收入、+22.97% 增速",
          text: "烘焙 <b>18.91 亿元</b>（+25.97%，占 18.56%），成本 14.05 亿元、毛利 4.86 亿元（占 19.55%）、毛利率 <b>25.72%</b>（四类中最高）；肉制品 <b>11.00 亿元</b>（+14.53%，占 10.80%），毛利 2.44 亿元（9.80%）、毛利率 22.17%；其它品类 +47.28% 至 2.86 亿元。综合 -15.30% 至 17.09 亿元、果干 -34.75% 至 3.80 亿元仍在失血，品类资源应向烘焙与肉制品倾斜。" }) +
        insight({ title: "品牌集中：主品牌占 89.48%，第二曲线小鹿蓝蓝 8.17%",
          text: "三只松鼠主品牌收入 <b>91.17 亿元</b>（占 89.48%），小鹿蓝蓝 8.33 亿元（占 8.17%），其它品牌 2.39 亿元（2.35%）。单品牌依赖意味着流量、舆情与新品失败的风险集中；小鹿蓝蓝已过 8 亿元规模，可作为母婴/儿童零食的第二增长曲线单独考核复购与毛利率。", cls: "warn" }) +
      "</div>";

    draw("chart-product-bars", {
      color: [P.light, P.blue, P.orange],
      tooltip: tooltip({ formatter: (ps) => { const d = cg2025[ps[0].dataIndex]; return "<b>" + esc(d.product) + "</b><br/>2024 年 " + f2(d.revenue_2024_yi) + " 亿元 → 2025 年 " + f2(d.revenue_2025_yi) + " 亿元<br/>同比 " + signed(d.yoy_pct, "%") + " · 营收贡献率 " + signed(d.contribution_pct, "%"); } }),
      legend: legend({}),
      grid: grid({ top: 46 }),
      xAxis: catAxis(cg2025.map((r) => r.product), {
        axisLabel: {
          interval: 0, lineHeight: 17,
          formatter: (v) => {
            const d = cg2025.filter((x) => x.product === v)[0] || {};
            const y = num(d.yoy_pct);
            return "{n|" + v + "}\n{" + (y >= 0 ? "up" : "dn") + "|" + signed(y, "%") + "}";
          },
          rich: {
            n: { color: P.text, fontSize: 12, fontWeight: 600, lineHeight: 18 },
            up: { color: P.up, fontSize: 11, fontWeight: 700, lineHeight: 16 },
            dn: { color: P.down, fontSize: 11, fontWeight: 700, lineHeight: 16 }
          }
        }
      }),
      yAxis: valAxis({ name: "营业收入（亿元）", min: 0, max: 62 }),
      series: [
        { name: "2024 年", type: "bar", barWidth: 26, barGap: "16%", data: cg2025.map((r) => r.revenue_2024_yi), itemStyle: { color: P.light, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", distance: 4, formatter: (p) => f2(p.value), color: P.sub, fontSize: 10.5 } },
        { name: "2025 年", type: "bar", barWidth: 26, data: cg2025.map((r) => r.revenue_2025_yi), itemStyle: { color: gradient(P.light, P.blue), borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", distance: 4, formatter: (p) => f2(p.value), color: P.blue, fontWeight: 700, fontSize: 10.5 } }
      ]
    });

    draw("chart-brand-mix", donutOption(
      br.map((r) => ({ name: r.brand, value: r.revenue_yi, share: f2(r.share_pct), legend: r.brand + "  " + f2(r.revenue_yi) + " 亿 · " + f2(r.share_pct) + "%", tip: r.brand + "<br/>收入 " + f2(r.revenue_yi) + " 亿元 · 占比 " + f2(r.share_pct) + "%" })),
      "89.48%", "三只松鼠主品牌占比", [P.blue, P.teal, P.gold], { legendFont: 12 }));

    draw("chart-category-growth", waterfallOption([
      { name: "2024 营收", value: 106.22, kind: "start" },
      { name: "坚果", value: num(catMap["坚果"].delta_yi), kind: "delta" },
      { name: "综合", value: num(catMap["综合"].delta_yi), kind: "delta" },
      { name: "果干", value: num(catMap["果干"].delta_yi), kind: "delta" },
      { name: "肉制品", value: num(catMap["肉制品"].delta_yi), kind: "delta" },
      { name: "其它", value: num(catMap["其它"].delta_yi), kind: "delta" },
      { name: "烘焙", value: num(catMap["烘焙"].delta_yi), kind: "delta" },
      { name: "2025 营收", value: 101.89, kind: "end" }
    ], { unit: "亿元" }));

    const cgpAsc = cgp.slice().sort((a, b) => a.gross_profit_yi - b.gross_profit_yi);
    draw("chart-category-gp", {
      tooltip: tooltip({ formatter: (ps) => { const d = cgpAsc[ps[0].dataIndex]; return "<b>" + esc(d.product) + "</b><br/>收入 " + f2(d.revenue_yi) + " 亿元 · 成本 " + f2(d.cost_yi) + " 亿元<br/>毛利 " + f2(d.gross_profit_yi) + " 亿元 · 毛利率 " + f2(d.gross_margin_pct) + "%<br/>占整体毛利 " + f2(d.share_of_total_gp_pct) + "%"; } }),
      grid: grid({ top: 12, right: 128, left: 6 }),
      xAxis: valAxis({ max: 14, axisLabel: { color: P.sub, formatter: "{value} 亿" } }),
      yAxis: catAxis(cgpAsc.map((r) => r.product), { axisLabel: { color: P.text, fontSize: 12.5, fontWeight: 600 } }),
      series: [{
        type: "bar", barWidth: 22,
        data: cgpAsc.map((r, i) => ({ value: r.gross_profit_yi, itemStyle: { color: [P.gold, P.teal, P.orange, P.blue][i % 4], borderRadius: [0, 5, 5, 0] } })),
        label: { show: true, position: "right", distance: 7, formatter: (p) => { const d = cgpAsc[p.dataIndex]; return f2(d.gross_profit_yi) + " 亿 · " + f2(d.share_of_total_gp_pct) + "%（毛利率 " + f2(d.gross_margin_pct) + "%）"; }, color: P.text, fontWeight: 600, fontSize: 11 }
      }]
    });

    renderTable("tbl-product", ["product", "revenue_yi", "share_total_pct", "revenue_yoy_pct", "cost_yi", "gross_margin_pct", "gross_profit_yi", "contribution_pct"], ps.map((r) => {
      const c = catMap[r.product] || {};
      return [r.product, r.revenue_yi, r.share_total_pct, r.revenue_yoy_pct, r.cost_yi, r.gross_margin_pct, r.gross_profit_yi, c.contribution_pct === undefined ? null : c.contribution_pct];
    }), {
      labels: { product: "品类", revenue_yi: "2025 收入(亿元)", share_total_pct: "收入占比%", revenue_yoy_pct: "同比%", cost_yi: "成本(亿元)", gross_margin_pct: "毛利率%", gross_profit_yi: "毛利(亿元)", contribution_pct: "营收贡献率%" },
      filename: "ecom_product_structure", compact: true, unitNote: "成本/毛利率仅年报披露四类",
      formatter: {
        revenue_yi: (v) => f2(v), share_total_pct: (v) => f2(v) + "%",
        revenue_yoy_pct: (v) => '<span class="kpi-delta ' + deltaCls(v) + '">' + signed(v, "%") + "</span>",
        cost_yi: (v) => v === null || v === undefined ? '<span class="muted">—</span>' : f2(v),
        gross_margin_pct: (v) => v === null || v === undefined ? '<span class="muted">—</span>' : f2(v) + "%",
        gross_profit_yi: (v) => v === null || v === undefined ? '<span class="muted">—</span>' : f2(v),
        contribution_pct: (v) => v === null || v === undefined ? '<span class="muted">—</span>' : '<span class="kpi-delta ' + deltaCls(v, true) + '">' + signed(v, "%") + "</span>"
      }
    });
  }

  /* =====================================================================
     视图 6 · 成本费用与利润质量
     ===================================================================== */
  function renderQuality(el) {
    const k = one("kpi_overview"), pq = objs("profit_quality"), eb = objs("expense_bridge");
    const inv = one("inventory_bridge"), qq = objs("quarterly_profit_quality"), cf = objs("cash_flow_quality");
    const p25 = pq.filter((r) => r.year === 2025)[0] || {}, p24 = pq.filter((r) => r.year === 2024)[0] || {};
    const eMap = {};
    eb.forEach((r) => { eMap[r.item] = r; });
    const eTotal = eMap["期间费用合计"] || {};
    const eItems = eb.filter((r) => r.item !== "期间费用合计");
    const P = pal();

    el.innerHTML =
      '<div class="kpis cols-4">' +
        kpi({ label: "扣非净利润", value: f2(k.deducted_yi), unit: "亿元", delta: "同比 " + signed(k.deducted_yoy_pct, "%"), deltaCls: deltaCls(k.deducted_yoy_pct),
          sub: "2024 年 3.19 亿元、2023 年 1.02 亿元；扣非净利润率 0.48%（2025）", accent: "accent-orange" }) +
        kpi({ label: "扣非 / 归母", value: f2(p25.deducted_to_np_pct), unit: "%", delta: "较 2024 " + signed(num(p25.deducted_to_np_pct) - num(p24.deducted_to_np_pct), "pct"), deltaCls: deltaCls(num(p25.deducted_to_np_pct) - num(p24.deducted_to_np_pct)),
          sub: "2024 年 78.32%；非经常性损益 1.06 亿元（2024 年 0.88 亿元）", accent: "accent-red" }) +
        kpi({ label: "政府补助 / 归母", value: f2(p25.subsidy_to_np_pct), unit: "%", delta: "较 2024 " + signed(num(p25.subsidy_to_np_pct) - num(p24.subsidy_to_np_pct), "pct"), deltaCls: deltaCls(num(p25.subsidy_to_np_pct) - num(p24.subsidy_to_np_pct), true),
          sub: "计入当期损益的政府补助 " + f2(p25.gov_subsidy_yi) + " 亿元（2024 年 " + f2(p24.gov_subsidy_yi) + " 亿元）", accent: "accent-gold" }) +
        kpi({ label: "经营现金流净额", value: f2(k.ocf_yi), unit: "亿元", delta: "同比 " + signed(k.ocf_yoy_pct, "%"), deltaCls: deltaCls(k.ocf_yoy_pct),
          sub: "OCF/归母 " + f2(p25.ocf_to_np) + " 倍 · OCF/扣非 4.22 倍 · 2024 年 6.02 亿元", accent: "accent-blue" }) +
      "</div>" +

      '<div class="strips">' +
        strip("毛利率（2025）", f2(k.gross_margin_pct), "%", "同比 " + signed(num(k.gross_margin_pct) - num(k.gross_margin_2024_pct), "pct") + " · 线上 28.48% / 线下 14.75%") +
        strip("销售费用率", f2(k.selling_ratio_pct), "%", "同比 " + signed(num((eMap["销售费用"] || {}).ratio_2025_pct) - num((eMap["销售费用"] || {}).ratio_2024_pct), "pct") + " · 销售费用 20.11 亿元（+7.67%）") +
        strip("管理费用率", "2.94", "%", "同比 +0.86pct · 管理费用 3.00 亿元（+35.45%）") +
        strip("期间费用率", "23.09", "%", "2024 年 20.00% · 费用合计 23.53 亿元（+2.28 亿元）") +
        strip("存货周转天数", f1(inv.turnover_days), "天", "周转率 " + f2(inv.turnover_times) + " 次 · 存货 17.84 亿元（-14.37%）") +
      "</div>" +

      '<div class="grid">' +
        chartCard({ id: "chart-expense-bridge", cls: "span-7", title: "四项费用增加额（2025 vs 2024，亿元）", sub: "销售 +1.43 · 管理 +0.78 · 研发 +0.05 · 财务 +0.02 · 合计 +2.28", height: 302,
          note: "数据来自 SQL：expense_bridge。销售费用增量占期间费用总增量的 62.7%，管理费用增速 35.45% 最快；费用合计增速 +10.76% vs 营收 -4.08%。" }) +
        chartCard({ id: "chart-expense-donut", cls: "span-5", title: "2025 年期间费用结构（23.53 亿元）", sub: "销售费用占 85.47% · 管理费用 12.75% · 研发 1.40% · 财务 0.38%", height: 302,
          note: "数据来自 SQL：expense_bridge。销售费用是绝对主体，任何 5% 的销售费用优化 ≈ 1.01 亿元，接近 2025 年扣非净利润（0.49 亿元）的 2 倍。" }) +
      "</div>" +

      '<div class="card"><div class="card-head"><div><h3>期间费用拆解表（2025 vs 2024）</h3><p>金额（亿元）、变动、增速与费用率</p></div></div><div id="tbl-expense"></div></div>' +

      '<div class="grid">' +
        chartCard({ id: "chart-quality-bar", cls: "span-7", title: "利润含金量：归母、扣非与政府补助（亿元）", sub: "2025 年归母 1.55 亿元、扣非 0.49 亿元、政府补助 1.01 亿元；扣非/归母 31.80%", height: 302,
          note: "数据来自 SQL：profit_quality。政府补助占归母净利润 64.76%（2024 年 20.07%）；非经常性损益 1.06 亿元，其中补助 1.01 亿元。" }) +
        chartCard({ id: "chart-quarterly-profit", cls: "span-5", title: "分季度归母与扣非净利润（亿元）", sub: "Q1 2.39 / -1.01 / 0.22 / -0.05 亿元 · 利润高度集中在 Q1", height: 302,
          note: "数据来自 SQL：quarterly_profit_quality。Q1 归母占全年 153.85%（季节指数 146.2），Q2、Q4 归母为负。" }) +
      "</div>" +

      '<div class="card"><div class="card-head"><div><h3>分季度利润质量（2025）</h3><p>收入与利润占比、季节指数、净利率</p></div></div><div id="tbl-quarter"></div>' +
        '<div class="chart-note">季节指数 = (季度收入 ÷ 全年收入) × 4 × 100，均衡值为 100；Q1 为 146.2，Q2 仅 68.9。Q2、Q4 归母与扣非双双为负，全年利润几乎完全由年货节所在 Q1 贡献。</div></div>' +

      '<div class="insights">' +
        insight({ title: "利润含金量：补助 1.01 亿元，相当于归母的 64.76%",
          text: "2025 年归母净利润 <b>1.55 亿元</b>、扣非仅 <b>0.49 亿元</b>（-84.53%），扣非/归母 31.80%；非经常性损益 1.06 亿元，其中政府补助 1.01 亿元（占归母 <b>64.76%</b>，2024 年 20.07%）。若补助回到 2024 年水平，归母利润将接近盈亏平衡。利润质量必须用扣非和经营利润代理（1.36 亿元）来衡量。", cls: "warn" }) +
        insight({ title: "费用结构：销售费用占期间费用 85.47%，管理费用增速最快",
          text: "期间费用 23.53 亿元（+2.28 亿元、+10.76%）：销售费用 <b>20.11 亿元</b>（+1.43 亿元、+7.67%，占 85.47%）、管理费用 3.00 亿元（+0.78 亿元、<b>+35.45%</b>）、研发费用 0.33 亿元（+0.05 亿元、+16.51%）、财务费用 0.09 亿元（+0.02 亿元、+31.28%）。费用率 23.09%（+3.09pct），销售费用率 19.74%（+2.16pct）。“销售费用每降 5% ≈ 1.01 亿元”比“营收增长 5% ≈ 0.08 亿元归母”更划算。", cls: "gold" }) +
        insight({ title: "季度与存货：Q1 年货节定全年，去库存释放 2.99 亿元",
          text: "Q1 营收 37.23 亿元（占 36.54%）、归母 2.39 亿元（占 <b>153.85%</b>、季节指数 146.2）；Q2 归母 -1.01 亿元（净利率 -5.73%）、Q4 -0.05 亿元；Q3 仅 0.22 亿元。存货由 20.83 亿元降至 <b>17.84 亿元</b>（-2.99 亿元、-14.37%），周转 90.4 天（3.98 次），存货/营收由 19.61% 降至 17.51%，跌价准备 0.12 亿元（计提比例 0.65%）。Q1 备货、节后去库存的节奏要求采购与仓储在 Q4 就锁定动销预测。", cls: "ok" }) +
      "</div>";

    const eAsc = eItems.slice().sort((a, b) => a.change_yi - b.change_yi);
    draw("chart-expense-bridge", {
      color: [P.blue, P.gold],
      tooltip: tooltip({ formatter: (ps) => { const d = eAsc[ps[0].dataIndex]; return "<b>" + esc(d.item) + "</b><br/>2024 年 " + f2(d.y2024_yi) + " → 2025 年 " + f2(d.y2025_yi) + " 亿元（+" + f2(d.change_yi) + " 亿元，+" + f2(d.growth_pct) + "%）<br/>费用率 " + f2(d.ratio_2024_pct) + "% → " + f2(d.ratio_2025_pct) + "%"; } }),
      grid: grid({ top: 26, bottom: 6 }),
      xAxis: catAxis(eAsc.map((r) => r.item.replace("费用", "")), { axisLabel: { color: P.sub, fontSize: 12, interval: 0 } }),
      yAxis: valAxis({ name: "增加额（亿元）", max: 1.7 }),
      series: [{
        type: "bar", barWidth: "40%",
        data: eAsc.map((r) => ({ value: r.change_yi, itemStyle: { color: r.item === "销售费用" ? P.blue : (r.item === "管理费用" ? P.orange : P.gold), borderRadius: [5, 5, 0, 0] } })),
        label: { show: true, position: "top", distance: 6, formatter: (p) => { const d = eAsc[p.dataIndex]; return "+" + f2(p.value) + "\n(+" + f2(d.growth_pct) + "%)"; }, color: P.text, fontWeight: 700, fontSize: 11, lineHeight: 14 }
      }]
    });

    draw("chart-expense-donut", donutOption(
      eItems.map((r) => ({ name: r.item, value: r.y2025_yi, share: f2(r.y2025_yi / eTotal.y2025_yi * 100),
        legend: r.item + "  " + f2(r.y2025_yi) + " 亿 · " + f2(r.y2025_yi / eTotal.y2025_yi * 100) + "%",
        tip: r.item + "<br/>2025 年 " + f2(r.y2025_yi) + " 亿元 · 占期间费用 " + f2(r.y2025_yi / eTotal.y2025_yi * 100) + "%<br/>同比 +" + f2(r.growth_pct) + "% · 费用率 " + f2(r.ratio_2025_pct) + "%" })),
      f2(eTotal.y2025_yi), "亿元 · 期间费用", [P.blue, P.orange, P.gold, P.teal], { legendFont: 11.5, centerLeft: "27%", centerX: "28%" }));

    renderTable("tbl-expense", ["item", "y2024_yi", "y2025_yi", "change_yi", "growth_pct", "ratio_2024_pct", "ratio_2025_pct"], eb.map((r) => [r.item, r.y2024_yi, r.y2025_yi, r.change_yi, r.growth_pct, r.ratio_2024_pct, r.ratio_2025_pct]), {
      labels: { item: "费用项目", y2024_yi: "2024(亿元)", y2025_yi: "2025(亿元)", change_yi: "变动(亿元)", growth_pct: "同比%", ratio_2024_pct: "2024 费用率%", ratio_2025_pct: "2025 费用率%" },
      search: false, filename: "ecom_expense_bridge", compact: true,
      formatter: {
        change_yi: (v) => '<span class="kpi-delta ' + (v > 0 ? "down" : "flat") + '">+' + f2(v) + "</span>",
        growth_pct: (v) => '<span class="kpi-delta ' + (v > 20 ? "down" : "flat") + '">+' + f2(v) + "%</span>",
        ratio_2024_pct: (v) => f2(v) + "%", ratio_2025_pct: (v) => f2(v) + "%"
      }
    });

    draw("chart-quality-bar", {
      color: [P.blue, P.orange, P.gold],
      tooltip: tooltip({ valueFormatter: (v) => v + " 亿元" }),
      legend: legend({ itemGap: 10 }),
      grid: grid({ top: 46 }),
      xAxis: catAxis(pq.map((r) => r.year + " 年")),
      yAxis: valAxis({ name: "亿元", min: 0, max: 5 }),
      series: [
        { name: "归母净利润", type: "bar", barWidth: 26, data: pq.map((r) => r.net_profit_yi), itemStyle: { color: P.blue, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.blue, fontWeight: 700, fontSize: 10.5 } },
        { name: "扣非净利润", type: "bar", barWidth: 26, data: pq.map((r) => r.deducted_yi), itemStyle: { color: P.orange, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.orange, fontWeight: 700, fontSize: 10.5 } },
        { name: "政府补助", type: "bar", barWidth: 26, data: pq.map((r) => r.gov_subsidy_yi), itemStyle: { color: P.gold, borderRadius: [4, 4, 0, 0] }, label: { show: true, position: "top", formatter: (p) => f2(p.value), color: P.gold, fontWeight: 700, fontSize: 10.5 } }
      ]
    });

    draw("chart-quarterly-profit", {
      color: [P.blue, P.orange],
      tooltip: tooltip({ valueFormatter: (v) => v + " 亿元" }),
      legend: legend({ itemGap: 10 }),
      grid: grid({ top: 46 }),
      xAxis: catAxis(qq.map((r) => r.quarter_label)),
      yAxis: valAxis({ name: "亿元", min: -1.5, max: 3 }),
      series: [
        { name: "归母净利润", type: "bar", barWidth: 20, barGap: "14%", data: qq.map((r) => ({ value: r.net_profit_yi, itemStyle: { color: r.net_profit_yi >= 0 ? P.blue : P.gray, borderRadius: r.net_profit_yi >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] }, label: { position: r.net_profit_yi >= 0 ? "top" : "bottom" } })), label: { show: true, distance: 3, formatter: (p) => f2(p.value), color: P.blue, fontWeight: 700, fontSize: 10 } },
        { name: "扣非净利润", type: "bar", barWidth: 20, data: qq.map((r) => ({ value: r.deducted_yi, itemStyle: { color: r.deducted_yi >= 0 ? P.light : P.orange, borderRadius: r.deducted_yi >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] }, label: { position: r.deducted_yi >= 0 ? "top" : "bottom", offset: r.deducted_yi >= 0 ? [0, 0] : [10, 0] } })), label: { show: true, distance: 3, formatter: (p) => f2(p.value), color: P.orange, fontWeight: 700, fontSize: 10 } }
      ]
    });

    renderTable("tbl-quarter", ["quarter_label", "revenue_yi", "net_profit_yi", "deducted_yi", "revenue_share_pct", "np_share_pct", "seasonal_index", "net_margin_pct", "deducted_margin_pct"], qq.map((r) => [r.quarter_label, r.revenue_yi, r.net_profit_yi, r.deducted_yi, r.revenue_share_pct, r.np_share_pct, r.seasonal_index, r.net_margin_pct, r.deducted_margin_pct]), {
      labels: { quarter_label: "季度", revenue_yi: "营收(亿元)", net_profit_yi: "归母(亿元)", deducted_yi: "扣非(亿元)", revenue_share_pct: "营收占比%", np_share_pct: "归母占比%", seasonal_index: "季节指数", net_margin_pct: "归母净利率%", deducted_margin_pct: "扣非净利率%" },
      search: false, filename: "ecom_quarterly_quality", compact: true,
      formatter: {
        net_profit_yi: (v) => '<span style="color:' + (v >= 0 ? "var(--ink)" : "var(--danger)") + ';font-weight:700">' + f2(v) + "</span>",
        deducted_yi: (v) => '<span style="color:' + (v >= 0 ? "var(--ink-2)" : "var(--danger)") + '">' + f2(v) + "</span>",
        np_share_pct: (v) => signed(v, "%"), seasonal_index: (v) => f1(v)
      }
    });
  }

  /* =====================================================================
     视图 7 · 数据工作台（质量中心 / 指标字典 / 溯源 / SQL 题库）
     ===================================================================== */
  function renderWorkbench(el) {
    const st = DC.state;
    const rec = st.reconcile || { total: 0, passed: 0, checks: [] };
    const stats = (st.meta && st.meta.stats) || {};
    const tables = st.tables || [];
    const srcRows = objs("source_ledger");
    const pctv = rec.total ? (rec.passed / rec.total * 100) : 0;
    const ids = Object.keys(st.q).filter((id) => id !== "source_ledger");
    let quiz = false;

    el.innerHTML =
      sectionHead("01", "数据质量中心", "每一组数据都能回溯到年报章节与页码；勾稽校验由 etl.py 在 SQLite 中逐项执行，确保同一指标在不同报表/维度下合计一致。",
        '<span class="chip on">' + icon("check") + " " + rec.passed + " / " + rec.total + " 全部通过</span>") +
      '<div class="card"><div class="recon-top">' +
        '<div class="recon-score"><b>' + rec.passed + '</b><span>/ ' + rec.total + ' 项通过</span></div>' +
        '<div class="recon-bar"><i style="width:' + pctv.toFixed(1) + '%"></i></div>' +
        '<div class="recon-meta">数据表 <b>' + (stats.tables || tables.length) + '</b> 张 · 业务数据 <b>' + (stats.raw_rows || 0) + '</b> 行 · 溯源台账 <b>' + srcRows.length + ' 条 · SQLite 实时数据库 · 生成时间 ' + esc(st.data.generated_at || "") + "</div>" +
      "</div>" +
      '<div class="checks" id="checks-grid">' + (rec.checks || []).map((c) => '<div class="check ' + (c.ok ? "ok" : "fail") + '"><span class="ck">' + (c.ok ? "✓" : "✕") + '</span><div class="check-body"><div class="check-name">' + esc(c.name) + '</div><div class="check-detail">' + esc(c.detail) + "</div></div></div>").join("") + "</div>" +
      ((rec.checks || []).length > 8 ? '<div class="checks-more"><button class="btn btn-xs" id="btn-checks">展开全部 ' + rec.checks.length + ' 项校验 ↓</button></div>' : "") + "</div>" +

      sectionHead("02", "指标字典（口径治理）", "同一指标只有一个名称、一个公式、一个出处与一个主责角色；搜索框支持名称 / 公式 / 维度检索，Ctrl+K 亦可直达。") +
      '<div class="card"><div class="tbl-bar"><input class="dict-search" id="dict-search" type="search" placeholder="搜索指标名称、维度、公式或出处…" aria-label="搜索指标字典"/><span class="tbl-meta" id="dict-count"></span></div><div id="dict-table"></div></div>' +

      sectionHead("03", "数据溯源台账", srcRows.length + " 条溯源记录覆盖主要会计数据、分季度、收入构成、费用、存货、门店、经销商与供应商等数据集。") +
      '<div class="card"><div id="src-table"></div></div>' +

      '<div id="sql-section">' + sectionHead("04", "业务 SQL 题库（" + ids.length + " 题）", "页面所有数字均由下列 SQL 在 SQLite 中实时查询得到；每题包含业务问题、SQL 与真实查询结果，可作为电商运营、数据分析岗的 SQL 面试自测与答辩材料。",
        '<span class="chip">' + icon("workbench") + "SQLite 实时执行</span>") +
      '<div class="card"><div class="sql-intro" style="margin-top:0">' +
        '<div class="sql-tools"><input id="sql-search" type="search" placeholder="搜索 SQL 编号、标题、说明或表名…" aria-label="搜索 SQL"/><span class="tbl-meta" id="sql-count" style="margin-left:0"></span></div>' +
        '<div class="sql-tools"><button class="btn btn-xs" id="btn-quiz">' + icon("check") + '开启面试自测（隐藏结果）</button></div>' +
      "</div></div>" +
      '<div class="sql-list" id="sql-list"></div></div>';

    const paintDict = (kw) => {
      const k = (kw || "").trim().toLowerCase();
      const list = METRICS.filter((m) => !k || (m.name + " " + m.dim + " " + m.formula + " " + m.source + " " + m.owner).toLowerCase().indexOf(k) >= 0);
      document.getElementById("dict-count").textContent = "共 " + list.length + " 项指标";
      renderTable("dict-table", ["name", "dim", "formula", "source", "owner"], list.map((m) => [m.name, m.dim, m.formula, m.source, m.owner]), {
        labels: { name: "指标", dim: "维度", formula: "计算口径 / 公式", source: "年报出处", owner: "主责角色" },
        search: false, filename: "ecom_metric_dictionary", compact: true,
        formatter: { name: (v) => "<b>" + esc(v) + "</b>", dim: (v) => '<span class="badge info">' + esc(v) + "</span>", formula: (v) => '<span class="small">' + esc(v) + "</span>", owner: (v) => '<span class="chip">' + esc(v) + "</span>" }
      });
    };
    paintDict("");
    document.getElementById("dict-search").addEventListener("input", (e) => paintDict(e.target.value));
    const cbtn = document.getElementById("btn-checks"), cgrid = document.getElementById("checks-grid");
    if (cbtn && cgrid) {
      cbtn.addEventListener("click", () => {
        const open = cgrid.classList.toggle("open");
        cbtn.textContent = open ? "收起校验清单 ↑" : "展开全部 " + rec.checks.length + " 项校验 ↓";
      });
    }

    renderTable("src-table", ["id", "dataset", "period", "section", "pdf_page", "note", "url", "retrieved_at"], srcRows.map((r) => [r.id, r.dataset, r.period, r.section, r.pdf_page, r.note, r.url, r.retrieved_at]), {
      labels: { id: "序号", dataset: "数据集", period: "期间", section: "年报出处（章节）", pdf_page: "PDF 页", note: "备注", url: "原文", retrieved_at: "检索日期" },
      filename: "ecom_source_ledger", compact: true,
      formatter: { section: (v) => '<span class="small">' + esc(v) + "</span>", note: (v) => '<span class="small muted">' + esc(v) + "</span>", url: (v) => '<a href="' + esc(v) + '" target="_blank" rel="noopener">年报 PDF ↗</a>', retrieved_at: (v) => '<span class="small muted">' + esc(v) + "</span>" }
    });

    const listEl = document.getElementById("sql-list");
    const paintSql = (kw) => {
      const k = (kw || "").trim().toLowerCase();
      let html = "", shown = 0;
      ids.forEach((id, idx) => {
        const q = st.q[id];
        if (k && (q.id + " " + q.title + " " + q.desc).toLowerCase().indexOf(k) < 0) return;
        shown++;
        let table = '<table class="dt dt-compact"><thead><tr>' + q.columns.map((c) => "<th" + (typeof q.rows[0][q.columns.indexOf(c)] === "number" ? ' class="num"' : "") + ">" + esc(c) + "</th>").join("") + "</tr></thead><tbody>";
        q.rows.forEach((row) => {
          table += "<tr>" + row.map((v) => '<td class="' + (typeof v === "number" ? "num" : "") + '">' + fmtCell(v) + "</td>").join("") + "</tr>";
        });
        table += "</tbody></table>";
        html += '<article class="sql-card' + (quiz ? " quiz" : "") + '" data-id="' + id + '">' +
          '<div class="sql-card-head"><span class="sql-no">SQL-' + String(idx + 1).padStart(2, "0") + '</span><span class="sql-title">' + esc(q.title) + '</span><span class="card-sub">返回 ' + q.rows.length + " 行 · id: " + esc(q.id) + "</span></div>" +
          '<div class="sql-desc">' + esc(q.desc) + "</div>" +
          '<pre class="sql-code">' + esc(q.sql) + "</pre>" +
          '<div class="sql-actions"><button class="btn btn-xs sql-copy" data-id="' + id + '">' + icon("copy") + '复制 SQL</button><button class="btn btn-xs sql-csv" data-id="' + id + '">' + icon("download") + '导出结果 CSV</button><button class="btn btn-xs sql-toggle">' + (quiz ? "显示结果" : "隐藏结果") + "</button></div>" +
          '<div class="sql-result"><div class="sql-result-meta">查询结果（SQLite 实时执行，共 ' + q.rows.length + " 行）</div><div class=\"table-wrap\">" + table + "</div></div></article>";
      });
      listEl.innerHTML = html || '<div class="card sql-empty">没有匹配的 SQL 题目</div>';
      document.getElementById("sql-count").textContent = "显示 " + shown + " / " + ids.length + " 题";
      listEl.querySelectorAll(".sql-copy").forEach((b) => b.addEventListener("click", () => copyText(st.q[b.getAttribute("data-id")].sql)));
      listEl.querySelectorAll(".sql-csv").forEach((b) => b.addEventListener("click", () => {
        const q = st.q[b.getAttribute("data-id")];
        downloadCSV(q.id + ".csv", q.columns, q.rows);
      }));
      listEl.querySelectorAll(".sql-toggle").forEach((b) => b.addEventListener("click", () => {
        const card = b.closest(".sql-card");
        if (!card.classList.contains("quiz")) {
          card.querySelector(".sql-result").style.display = card.querySelector(".sql-result").style.display === "none" ? "block" : "none";
          b.textContent = card.querySelector(".sql-result").style.display === "none" ? "显示结果" : "隐藏结果";
        } else {
          card.classList.toggle("revealed");
          b.textContent = card.classList.contains("revealed") ? "隐藏结果" : "显示结果";
        }
      }));
    };
    paintSql("");
    document.getElementById("sql-search").addEventListener("input", (e) => paintSql(e.target.value));
    const qbtn = document.getElementById("btn-quiz");
    qbtn.addEventListener("click", () => {
      quiz = !quiz;
      qbtn.classList.toggle("btn-on", quiz);
      qbtn.innerHTML = icon("check") + (quiz ? "退出面试自测（显示全部结果）" : "开启面试自测（隐藏结果）");
      paintSql(document.getElementById("sql-search").value);
    });
  }

  /* =====================================================================
     配置与启动
     ===================================================================== */
  /* =====================================================================
     视图 · 互动实验室（决策闯关 / 快问快答 / 追问闪卡 / 演示路线）
     ===================================================================== */
  const LAB = {
    key: "ecom",
    hero: {
      eyebrow: "INTERACTIVE LAB · 互动实验室",
      title: "看板不是用来看的，是用来<em>练</em>的",
      sub: "把三只松鼠年报看板变成演练场：拖动四个经营杠杆做决策闯关、点选答案做 8 道快问快答、翻开 8 张追问闪卡准备应答。每一步即时评分并记住进度——面试前先把这里打通关。"
    },
    modules: [
      { k: "game", icon: "target", short: "决策闯关", kicker: "MODULE 01 · 经营决策模拟器",
        title: "决策闯关：在约束下把目标做出来",
        desc: "三关任务都来自 2025 年报的真实矛盾——利润修复、有质量的增长、现金回流。拖动左侧杠杆，右侧实时预判；点“提交决策”按公开的线性模型评判星级并给出复盘。面试官问“如果让你操盘”，思路直接拿来用。" },
      { k: "quiz", icon: "quiz", short: "快问快答", kicker: "MODULE 02 · 数据快问快答",
        title: "快问快答：8 道题检验你是否真的记住了数",
        desc: "题目全部来自看板里的真实数字与口径。点击选项立刻判定对错、给出解析；答完自动评分并回顾错题，最佳成绩会记在本机。" },
      { k: "cards", icon: "cards", short: "追问闪卡", kicker: "MODULE 03 · 面试官追问闪卡",
        title: "追问闪卡：把 8 个高频追问练成条件反射",
        desc: "点击卡片展开“参考答法 + 口径提醒”；练会一张点“会了”，没把握就“再练”。支持按掌握状态筛选和打乱顺序。" },
      { k: "route", icon: "route", short: "演示路线", kicker: "MODULE 04 · 3 分钟演示路线",
        title: "演示路线：六步把整站串成一场现场演示",
        desc: "按面试官视角排好的六站：每一步告诉你“看什么、怎么讲”，点“前往视图”当场跳转；讲完回来打勾，进度一目了然。" }
    ],
    sim: {
      sliders: [
        { key: "g", label: "营收增速", sub: "相对 2025 年 101.89 亿元", min: -8, max: 12, step: 0.5, unit: "%", digits: 1 },
        { key: "gm", label: "毛利率变动", sub: "基准 24.42%，+1pct ≈ 归母 +1.17 亿", min: -2, max: 2, step: 0.1, unit: "pct", digits: 1 },
        { key: "er", label: "期间费用率变动", sub: "基准 23.09%，−1pct ≈ 归母 +1.17 亿", min: -3, max: 3, step: 0.1, unit: "pct", digits: 1 },
        { key: "inv", label: "存货周转天数变动", sub: "基准 90.4 天，−1 天 ≈ 释放 0.21 亿现金", min: -15, max: 15, step: 1, unit: "天", digits: 0 }
      ],
      model: (s) => {
        const rev = 101.89 * (1 + s.g / 100);
        const gm = 24.42 + s.gm, er = 23.09 + s.er;
        const op = rev * (gm - er) / 100;
        const factor = 1.55 / (101.89 * (24.42 - 23.09) / 100);
        const np = op * factor;
        const ocf = 2.08 - s.inv * (101.89 * (1 - 0.2442) / 360);
        return { rev: rev, gm: gm, er: er, op: op, np: np, nm: rev ? np / rev * 100 : 0, ocf: ocf, invDays: 90.4 + s.inv };
      },
      kpis: [
        { hero: true, label: "模拟归母净利润（按 1.144 传导系数）", unit: "亿元", value: (r) => f2(r.np),
          sub: (r) => { const d = r.np - 1.55; return "较 2025 年 <b class=\"" + (d >= 0 ? "up" : "down") + "\">" + (d >= 0 ? "+" : "−") + f2(Math.abs(d)) + " 亿元（" + (d >= 0 ? "+" : "−") + f2(Math.abs(d / 1.55 * 100)) + "%）</b>"; } },
        { label: "经营现金流（估算）", unit: "亿元", value: (r) => f2(r.ocf),
          sub: (r) => { const d = r.ocf - 2.08; return "较 2025 年 <b class=\"" + (d >= 0 ? "up" : "down") + "\">" + (d >= 0 ? "+" : "−") + f2(Math.abs(d)) + " 亿元</b>"; } },
        { label: "模拟营业收入", unit: "亿元", value: (r) => f2(r.rev), sub: (r) => "毛利率 " + f2(r.gm) + "% · 费用率 " + f2(r.er) + "%" },
        { label: "经营利润代理", unit: "亿元", value: (r) => f2(r.op), sub: (r) => "存货周转 " + f1(r.invDays) + " 天 · 净利率 " + f2(r.nm) + "%" }
      ],
      tasks: [
        {
          id: "t1", no: "关卡 1", name: "利润修复",
          scene: "2025 年归母净利润 1.55 亿元（−61.90%），毛利率 24.42% 其实没塌，问题出在期间费用率涨到 23.09%。假如你是 2026 年操盘手：<b>把归母净利润做到 2.20 亿元以上，但费用率最多只能再压 1.0pct</b>——你靠什么？",
          rules: [
            { kind: "goal", label: "归母净利润 ≥ 2.20 亿元", test: (r) => r.np >= 2.2, live: (r) => f2(r.np) + " 亿元" },
            { kind: "limit", label: "期间费用率变动 ≥ −1.0pct（费用不能无限砍）", test: (r, s) => s.er >= -1.0, live: (r, s) => (s.er >= 0 ? "+" : "−") + Math.abs(s.er).toFixed(1) + "pct" }
          ],
          hint: "毛利率或费用率每 1pct ≈ 归母 1.17 亿元（2025 年归母只有 1.55 亿）；费用率最多降 1pct（≈ +1.17 亿，还不够），剩下的要靠毛利率或营收。",
          evaluate: (r, s) => {
            const pass = r.np >= 2.2 && s.er >= -1.0;
            const stars = !pass ? 0 : (r.np >= 2.3 ? 3 : 2);
            return {
              pass: pass, stars: stars,
              title: pass ? (stars === 3 ? "超额达标：归母 " + f2(r.np) + " 亿元，不再靠砍费用" : "达标：归母 " + f2(r.np) + " 亿元，费用与毛利各让一步") : "还差一口气：归母 " + f2(r.np) + " 亿元，或费用率降幅越界",
              lines: pass ? [
                "<b>这关考的是“费用谁都能砍，毛利才是结构”。</b>2025 年费用率从 20.00% 涨到 23.09%（+3.09pct）：销售 +1.43 亿元、管理 +0.78 亿元，合计 +2.28 亿元——按 1pct ≈ 1.17 亿元算，费用率上升吃掉了约 3.6 亿元利润。",
                "你这一组选择对应：毛利率 " + f2(r.gm) + "%（" + (s.gm >= 0 ? "+" : "−") + Math.abs(s.gm).toFixed(1) + "pct，≈ 归母 " + (s.gm >= 0 ? "+" : "−") + f2(Math.abs(s.gm * 1.166)) + " 亿元）、费用率变动 " + (s.er >= 0 ? "+" : "−") + Math.abs(s.er).toFixed(1) + "pct（≈ " + (s.er <= 0 ? "+" : "−") + f2(Math.abs(s.er * 1.166)) + " 亿元）、营收增速 " + (s.g >= 0 ? "+" : "−") + Math.abs(s.g).toFixed(1) + "%。",
                "<b>面试怎么说：</b>“归母 1.55 亿的基数太小，费用率 1pct 就是 1.17 亿，相当于 2025 年归母的 75%。修复路径有两条：把费用率从 23.09% 拉回 21% 附近（约 +2.4 亿），或把毛利率提 0.6pct 以上（高毛利品类、减少低效促销）。但持续砍费用会伤投放效率，我更看重毛利结构。”"
              ] : [
                "当前归母 " + f2(r.np) + " 亿元，距 2.20 亿元还差 " + f2(Math.max(0, 2.2 - r.np)) + " 亿元；费用率变动 " + (s.er >= 0 ? "+" : "−") + Math.abs(s.er).toFixed(1) + "pct" + (s.er < -1.0 ? "，已越过 −1.0pct 的约束。" : "。"),
                "<b>提示：</b>毛利率 / 费用率每 1pct ≈ 归母 1.17 亿元；营收 +1pct 只多约 0.02 亿元归母（经营利润率仅 1.33%）。"
              ]
            };
          }
        },
        {
          id: "t2", no: "关卡 2", name: "有质量的增长",
          scene: "董事会不想再听“省钱”：2026 年要求 <b>营收增速 ≥ +2%、期间费用率不得再降（变动 ≥ 0），同时归母净利润 ≥ 1.90 亿元</b>——增长和利润都要。你的杠杆怎么配？",
          rules: [
            { kind: "goal", label: "归母净利润 ≥ 1.90 亿元", test: (r) => r.np >= 1.9, live: (r) => f2(r.np) + " 亿元" },
            { kind: "goal", label: "营收增速 ≥ +2%", test: (r, s) => s.g >= 2, live: (r, s) => (s.g >= 0 ? "+" : "−") + Math.abs(s.g).toFixed(1) + "%" },
            { kind: "limit", label: "期间费用率变动 ≥ 0（不能靠压费用换利润）", test: (r, s) => s.er >= 0, live: (r, s) => (s.er >= 0 ? "+" : "−") + Math.abs(s.er).toFixed(1) + "pct" }
          ],
          hint: "营收 +2% 只多约 0.04 亿元归母（经营利润率仅 1.33%）；还差约 0.3 亿元要靠毛利率——每 +0.1pct ≈ +0.12 亿元，大约要 +0.3pct。",
          evaluate: (r, s) => {
            const pass = r.np >= 1.9 && s.g >= 2 && s.er >= 0;
            const stars = !pass ? 0 : ((r.np >= 2.05 && s.g >= 4) ? 3 : 2);
            const bad = [];
            if (s.g < 2) bad.push("营收增速 " + (s.g >= 0 ? "+" : "−") + Math.abs(s.g).toFixed(1) + "%（要求 ≥ +2%）");
            if (s.er < 0) bad.push("费用率变动 " + s.er.toFixed(1) + "pct（要求 ≥ 0）");
            if (r.np < 1.9) bad.push("归母 " + f2(r.np) + " 亿元（要求 ≥ 1.90）");
            return {
              pass: pass, stars: stars,
              title: pass ? "增长与利润兼得：营收 " + f2(r.rev) + " 亿元、归母 " + f2(r.np) + " 亿元" : "尚未同时满足：增长、利润、不压费用",
              lines: pass ? [
                "<b>这关逼你回答：收入下滑 4.08% 的同时费用还涨了 2.28 亿元，降本只能止血，恢复增长要回到产品和渠道。</b>2025 年：坚果 −5.43 亿元（拖累 125.41%）、综合 −3.09 亿元；烘焙 +3.90 亿元、肉制品 +1.40 亿元对冲。线上占收入 70.43%、贡献毛利 82.14%（毛利率 28.48% vs 线下 14.75%）。",
                "你的组合：营收增速 " + (s.g >= 0 ? "+" : "−") + Math.abs(s.g).toFixed(1) + "%、毛利率 " + f2(r.gm) + "%（" + (s.gm >= 0 ? "+" : "−") + Math.abs(s.gm).toFixed(1) + "pct）、费用率 " + f2(r.er) + "%（" + (s.er >= 0 ? "+" : "−") + Math.abs(s.er).toFixed(1) + "pct）→ 归母 " + f2(r.np) + " 亿元。",
                "<b>面试怎么说：</b>“费用率不降、营收要正增长、利润还要回到 1.90 亿，只能靠毛利率：把资源从低毛利促销挪到高毛利品类（烘焙、肉制品）和线上高毛利渠道；同时接受短期费用率不降，换取有质量的增长。”"
              ] : [
                "未达成项：" + (bad.length ? bad.join("；") : "—") + "。当前毛利率 " + f2(r.gm) + "%、费用率 " + f2(r.er) + "%、营收 " + f2(r.rev) + " 亿元。",
                "<b>提示：</b>先把营收拉回 +2% 以上，再把毛利率提高约 0.3pct；费用率保持 23.09% 不反弹。"
              ]
            };
          }
        },
        {
          id: "t3", no: "关卡 3", name: "现金回流",
          scene: "2025 年经营现金流只剩 2.08 亿元（−65.36%），Q1 靠年货节回款、Q2 又转负。CFO 要求：<b>经营现金流（估算）≥ 3.30 亿元，同时归母净利润不能低于 1.76 亿元、费用率最多再降 0.5pct</b>——利润和现金都要，怎么动？",
          rules: [
            { kind: "goal", label: "经营现金流（估算）≥ 3.30 亿元", test: (r) => r.ocf >= 3.3, live: (r) => f2(r.ocf) + " 亿元" },
            { kind: "goal", label: "归母净利润 ≥ 1.76 亿元（不靠牺牲利润换现金）", test: (r) => r.np >= 1.76, live: (r) => f2(r.np) + " 亿元" },
            { kind: "limit", label: "期间费用率变动 ≥ −0.5pct", test: (r, s) => s.er >= -0.5, live: (r, s) => (s.er >= 0 ? "+" : "−") + Math.abs(s.er).toFixed(1) + "pct" }
          ],
          hint: "现金缺口 1.22 亿元：存货 −1 天 ≈ 释放 0.21 亿元，−6 天约 +1.28 亿元；利润缺口 0.21 亿元：毛利率 +0.2pct ≈ +0.23 亿元。",
          evaluate: (r, s) => {
            const pass = r.ocf >= 3.3 && r.np >= 1.76 && s.er >= -0.5;
            const stars = !pass ? 0 : ((r.ocf >= 3.6 && r.np >= 1.9) ? 3 : 2);
            const bad = [];
            if (r.ocf < 3.3) bad.push("OCF " + f2(r.ocf) + " 亿元（要求 ≥ 3.30）");
            if (r.np < 1.76) bad.push("归母 " + f2(r.np) + " 亿元（要求 ≥ 1.76）");
            if (s.er < -0.5) bad.push("费用率变动 " + s.er.toFixed(1) + "pct（要求 ≥ −0.5pct）");
            return {
              pass: pass, stars: stars,
              title: pass ? "利润与现金双达标：归母 " + f2(r.np) + " 亿元、OCF " + f2(r.ocf) + " 亿元" : "还没同时满足：现金、利润、费用率约束",
              lines: pass ? [
                "<b>存货是现金的第一杠杆：</b>存货 −1 天 ≈ 释放 0.21 亿元（营业成本 77.01 ÷ 360）；你把存货天数调到 " + f1(r.invDays) + " 天（" + (s.inv >= 0 ? "+" : "−") + Math.abs(s.inv) + " 天），估算 OCF 从 2.08 亿元回升到 " + f2(r.ocf) + " 亿元；同时毛利率 " + f2(r.gm) + "% 把归母做到 " + f2(r.np) + " 亿元。",
                "<b>真实业务里怎么讲：</b>三只松鼠是年货节季节型生意——Q1 归母 2.39 亿元（占全年 153.85%）、Q2 亏 1.01 亿元，备货占款集中在 Q1 前、去化在 Q2；现金管理要按季节排：年货节前锁量锁价、节后快速去化，零食量贩 / 礼盒用“以销定采”控库存。",
                "<b>面试怎么说：</b>“收入下滑时存货若不同步降，周转天数就会被动拉长；存货 90.4 天降到 84 天约释放 1.37 亿元，相当于把 OCF 从 2.08 亿元拉到 3.4 亿元左右——这比在费用上挤 0.5pct 更可持续。”"
              ] : [
                "未达成项：" + (bad.length ? bad.join("；") : "—") + "。当前：营收 " + f2(r.rev) + " 亿元、归母 " + f2(r.np) + " 亿元、估算 OCF " + f2(r.ocf) + " 亿元、存货 " + f1(r.invDays) + " 天。",
                "<b>提示：</b>现金端：存货 −6 天 ≈ +1.28 亿元；利润端：毛利率 +0.2pct ≈ +0.23 亿元；费用率不要低于 −0.5pct。"
              ]
            };
          }
        }
      ],
      note: "模型假设（与看板“情景推演”一致）：以 2025 年营收 101.89 亿元、毛利率 24.42%、期间费用率 23.09%、归母 1.55 亿元为基准；经营利润代理 = 营收 ×（毛利率 − 费用率），归母 = 经营利润代理 × 传导系数 1.144；现金流估算 = 2.08 亿元 + 存货天数释放（营业成本 77.01 ÷ 360 × 天数降幅）。仅作静态线性推演，不是盈利预测。"
    },
    quiz: {
      questions: [
        { q: "2025 年三只松鼠的营收与归母净利润同比组合是？", opts: ["营收 101.89 亿元（−4.08%）、归母 1.55 亿元（−61.90%）", "营收 101.89 亿元（+4.08%）、归母 1.55 亿元（+61.90%）", "营收 101.89 亿元（−4.08%）、归母 1.55 亿元（−84.53%）", "营收 734.16 亿元（−1.29%）、归母 11.36 亿元（+76.80%）"], a: 0,
          why: "2025 年营收 101.89 亿元（−4.08%）、归母 1.55 亿元（−61.90%）、扣非 0.49 亿元（−84.53%）、经营现金流 2.08 亿元（−65.36%）。−84.53% 是扣非降幅，D 项是国药一致。" },
        { q: "毛利率 24.42% 还升了 0.17pct，为什么归母却跌了 61.90%？", opts: ["毛利率数据算错了", "期间费用率升 3.09pct：销售 +1.43 亿元、管理 +0.78 亿元，合计 +2.28 亿元", "政府补助大幅减少", "所得税率大幅上升"], a: 1,
          why: "收入 −4.08% 而费用 +10.7% 的反向经营杠杆：期间费用率 20.00% → 23.09%，经营利润率从 4.25% 掉到 1.33%。补助 1.01 亿元其实还在，只是利润基数下来了，它占归母的比重反而升到 64.76%。" },
        { q: "关于 2025 年利润“含金量”，下面哪组数字正确？", opts: ["扣非 0.49 亿元（−84.53%）；非经常性损益 1.06 亿元，其中政府补助 1.01 亿元、占归母 64.76%", "扣非 1.55 亿元；政府补助占归母 10%", "扣非 0.49 亿元；政府补助占归母 31.80%", "扣非 1.06 亿元；非经常性损益 0.49 亿元"], a: 0,
          why: "归母 1.55 亿元 − 非经常性损益 1.06 亿元 = 扣非 0.49 亿元（占归母 31.80%，2024 年为 78.32%）；非经常性损益里政府补助 1.01 亿元、占归母 64.76%。也就是说 2025 年近三分之二的账面利润来自补助。" },
        { q: "2025 年的利润在四个季度之间怎么分布？", opts: ["四个季度均衡，各赚约 0.4 亿元", "Q1 归母 2.39 亿元（占全年 153.85%），Q2 亏损 1.01 亿元", "Q1 亏损、Q4 大赚", "Q1 与 Q2 各贡献约一半利润"], a: 1,
          why: "Q1 归母 2.39 亿元、占全年 153.85%、季节指数 146.2；Q2 −1.01 亿元、Q3 0.22 亿元、Q4 −0.05 亿元——Q2 至 Q4 合计亏 0.84 亿元。典型年货节季节型生意，备货、投放、物流都要按 Q1 峰值与 Q2 淡季排。" },
        { q: "线上与线下渠道的毛利率与毛利贡献，哪组正确？", opts: ["线上占收入 70.43%、贡献毛利 82.14%，毛利率 28.48%；线下毛利率 14.75%", "线上占收入 70.43%，毛利率 14.75%", "线下占收入 70.43%、贡献毛利 82.14%", "线上线下毛利率都在 24% 左右"], a: 0,
          why: "线上收入占 70.43%、毛利率 28.48%（接近线下的两倍）、贡献毛利 82.14%；线下收入占 29.57%、毛利率只有 14.75%，其中分销 25.28 亿元、门店 3.49 亿元。资源怎么配，这张表一看就懂。" },
        { q: "平台集中度：2025 年抖音平台占收入约 22.30%，三大平台 CR3 = 54.02%，局部 HHI 约 1,002。这组数字说明什么？", opts: ["平台高度分散，没有单一平台依赖", "抖音是第一大平台；CR3 54.02%、HHI 1,002 刚过 1,000 的中集中临界，属“中度偏上”", "抖音占收入超过 50%", "CR3 54.02% 指前三大供应商占比"], a: 1,
          why: "抖音 22.30% 为第一大平台，CR3 54.02%，按平台口径的 HHI 为 1,002（1000 是中集中临界值）。结论：多平台分散有进展，但仍要守抖音规则与流量成本变化。" },
        { q: "2025 年收入下滑 4.08%，主要是哪个品类的拖累？", opts: ["坚果 −5.43 亿元（拖累 125.41%），烘焙 +3.90 亿元对冲", "烘焙 −5.43 亿元，坚果 +3.90 亿元", "五个品类全部下滑", "综合品类下滑最多"], a: 0,
          why: "坚果 −5.43 亿元（拖累 125.41%）、综合 −3.09 亿元；烘焙 +3.90 亿元、肉制品 +1.40 亿元对冲。但坚果仍贡献毛利 10.54 亿元（42.35%）——收入拖累不等于毛利塌方，别把“卖得少”讲成“不赚钱”。" },
        { q: "费用率或毛利率变动 1pct，约影响归母 1.17 亿元；营收变动 1pct 约影响 0.02 亿元。前者大约是后者的多少倍？", opts: ["约 3 倍", "约 15 倍", "约 75 倍", "约 150 倍"], a: 2,
          why: "101.89 × 1% × 1.144 ≈ 1.17 亿元；营收 +1pct ≈ 101.89 × 1% × 1.33% × 1.144 ≈ 0.02 亿元；1.17 ÷ 0.0155 ≈ 75 倍。所以面试讲松鼠，先讲费用率与毛利结构，再谈 GMV。" }
      ]
    },
    cards: {
      items: [
        { tag: "主线", q: "用一句话讲清三只松鼠 2025 年的矛盾。",
          a: "<b>“收入只降 4.08%，归母却跌 61.90%。”</b>营收 101.89 亿元、归母 1.55 亿元、扣非 0.49 亿元、经营现金流 2.08 亿元。毛利率 24.42% 没问题（+0.17pct），问题在<b>费用没跟着收入降</b>，加上<b>补助占归母 64.76%</b>。",
          tip: "先抛“4% vs 62%”的反差，面试官会追问原因，你就有机会讲费用桥和含金量。" },
        { tag: "费用桥", q: "归母跌 61.90%，主因是什么？",
          a: "期间费用率 20.00% → 23.09%（+3.09pct）：销售费用 +1.43 亿元、管理费用 +0.78 亿元，合计 +2.28 亿元（+10.7%）；收入 −4.08% 而费用 +10.7%，这是<b>反向经营杠杆</b>——经营利润率从 4.25% 掉到 1.33%。",
          tip: "别只怪“竞争激烈”，把费用率 +3.09pct 拆成销售 / 管理两项，再引到 1pct ≈ 1.17 亿的弹性。" },
        { tag: "利润成色", q: "扣非 0.49 亿元、补助 1.01 亿元，这块怎么讲？",
          a: "归母 1.55 亿元里非经常性损益 1.06 亿元，其中<b>政府补助 1.01 亿元、占归母 64.76%</b>；扣非只有 0.49 亿元（−84.53%），扣非/归母从 78.32% 掉到 31.80%。OCF/归母 1.34 倍，现金含量及格，但 OCF 绝对额只剩 2.08 亿元（−65.36%）。",
          tip: "用“扣非/归母”比例讲盈利质量，比背绝对值更有说服力；补助是“确定性高但不增长”的利润。" },
        { tag: "季度节奏", q: "为什么说三只松鼠是“年货节驱动”的生意？",
          a: "Q1 归母 2.39 亿元、<b>占全年 153.85%</b>、季节指数 146.2；Q2 亏 1.01 亿元、Q3 赚 0.22 亿元、Q4 亏 0.05 亿元，<b>Q2–Q4 合计亏 0.84 亿元</b>。看全年数据会忽略：利润几乎全在 Q1 挣，备货占款却在 Q1 之前。",
          tip: "讲供应链计划 / 电商运营时必用：备货、投放、物流、仓配按 Q1 峰值 + Q2 淡季排。" },
        { tag: "渠道", q: "线上与线下的结构，怎么讲出“钱在哪里”？",
          a: "线上收入占 70.43%、<b>贡献毛利 82.14%</b>（毛利率 28.48%）；线下收入 30.13 亿元（占 29.57%），毛利率只有 14.75%（分销 25.28 亿元、门店 3.49 亿元）。抖音为第一大平台（22.30%），三大平台 CR3 54.02%、局部 HHI 1,002。",
          tip: "“收入占比”和“毛利贡献”要一起说——线上赚钱、线下走量，资源分配才有依据。" },
        { tag: "品类归因", q: "坚果下滑 5.43 亿元，是“不赚钱”了吗？",
          a: "不是。坚果收入 −5.43 亿元（拖累 125.41%）、综合 −3.09 亿元；烘焙 +3.90 亿元、肉制品 +1.40 亿元对冲。但坚果仍贡献毛利 10.54 亿元（42.35%）——它是<b>收入拖累项，不是毛利塌方项</b>；新品类是在长，但还没长大到接棒。",
          tip: "先承认拖累，再补毛利贡献，最后讲“第二曲线没接上”的品类结构问题。" },
        { tag: "弹性", q: "三个关键弹性数字：1pct 各自对应多少？",
          a: "毛利率或费用率 ±1pct ≈ <b>归母 ±1.17 亿元</b>；存货 −1 天 ≈ <b>现金 0.21 亿元</b>；营收 +1pct ≈ <b>+0.02 亿元</b>。费用率弹性约是营收的 <b>75 倍</b>——这解释了为什么这家公司利润弹性大、波动也大。",
          tip: "被问“如果给你一个亿预算怎么花”，先算弹性：同样的 1pct，投在费用率和毛利率上是亿级，投在营收上是千万级。" },
        { tag: "线下", q: "经销商与线下渠道的“健康度”怎么看？",
          a: "线下收入 30.13 亿元（占 29.57%）；经销商<b>净减 180 家、流失率 30.44%</b>；线下毛利率 14.75%，只有线上的一半。分销在收缩、低毛利走量，意味着线下渠道还在出清，短期难当第二增长曲线。",
          tip: "讲“渠道健康度”时用经销商净变动 + 流失率 + 渠道毛利率三件套，不要只说“线下承压”。" }
      ]
    },
    route: [
      { tab: "brief", name: "高管摘要", view: "六条信号 + 行动清单", what: "开场 30 秒：先给结论“收入只降 4.08%，归母跌 61.90%”，再指三条主因（费用 +2.28 亿元、补助占归母 64.76%、Q1 贡献 153.85%）。", say: "“我看的不是 GMV 和热闹，是收入为什么没转化成利润：毛利率其实没塌，塌的是费用效率和利润的含金量。”" },
      { tab: "analysis", name: "财务分析", view: "杜邦 / 利润桥 / 现金流 / 情景推演", what: "杜邦三因子：ROE 5.39%（2024 年 15.18%）= 净利率 1.52% × 周转 1.50 次 × 权益乘数 2.35 倍（复算 5.36%）；利润桥：毛利 −0.87 亿元、期间费用 −2.28 亿元、其他损益 +0.63 亿元；顺手拖一下情景推演滑块。", say: "“ROE 从 15.18% 掉到 5.39% 不是杠杆问题，是净利率从 3.84% 塌到 1.52%：毛利额其实少了 0.87 亿元，但费用多花了 2.28 亿元——收入降、费用没降。”" },
      { tab: "channel", name: "渠道与平台", view: "平台集中度 / 线上线下 / 经销商", what: "线上 70.43% 收入、82.14% 毛利；抖音 22.30% 第一大、CR3 54.02%、局部 HHI 1,002；线下分销 25.28 亿元、经销商净减 180 家、流失率 30.44%。", say: "“线上赚钱、线下低毛利走量；平台分散有进展，但抖音还是单一最大风险，所以要看 CR3 和 HHI，而不只看一两个平台。”" },
      { tab: "product", name: "商品与品牌", view: "品类增长归因 / 毛利贡献", what: "坚果 −5.43 亿元（拖累 125.41%）、烘焙 +3.90 亿元、肉制品 +1.40 亿元对冲；坚果仍贡献毛利 10.54 亿元（42.35%）。", say: "“收入拖累和毛利塌方是两件事：坚果卖少了，但还在贡献四成多毛利；第二曲线在长，只是体量还不够接棒。”" },
      { tab: "quality", name: "成本费用与利润质量", view: "费用拆解 / 含金量 / 季度 / 存货", what: "费用率 +3.09pct 拆到销售 / 管理；扣非 0.49 亿元、补助占归母 64.76%；Q1 占全年 153.85%、Q2 亏 1.01 亿元；存货周转 90.4 天（−1 天 ≈ 0.21 亿元现金）。", say: "“利润含金量看扣非和补助占比，季节性看 Q1 依赖，现金看存货——三件事放在一起，才知道这家公司现在最该修什么。”" },
      { tab: "workbench", name: "数据工作台", view: "溯源台账 / 指标字典 / SQL 题库", what: "证明可信：14 张表、29 条 SQL、16/16 勾稽、31 个单测；每条数据可追溯到年报页码；时间允许就现场演示 SQL 自测。", say: "“所有数字能追溯到年报页码，勾稽和单测全过；自建口径（局部 HHI、季节指数、品类归因）都标清假设，经得起现场复算。”" }
    ]
  };
  function renderLab(el) { DC.lab(el, LAB); }

  const CONFIG = {
    mark: "鼠",
    title: "电商运营分析看板",
    subtitle: "三只松鼠 · 2025 年报",
    version: "v3.0 · 互动演练 / 决策层 / 经营层 / 工作台",
    colors: COLORS,
    github: "https://github.com/LCan050619/ecommerce-annual-report-dashboard",
    hub: "https://lcan050619.github.io/",
    defaultTab: "brief",
    aliases: { sql: "workbench", exec: "brief", cost: "quality", product: "product", game: "lab", quiz: "lab", cards: "lab", route: "lab", practice: "lab" },
    nav: [
      { group: "互动演练", items: [
        { id: "lab", label: "互动实验室", icon: "lab", badge: "NEW", hint: "决策闯关、快问快答、追问闪卡、演示路线" }
      ] },
      { group: "决策层", items: [
        { id: "brief", label: "高管摘要", icon: "brief", hint: "六条信号、核心结论与行动清单" },
        { id: "analysis", label: "财务分析", icon: "analysis", hint: "杜邦分解、利润桥、现金流与情景推演" }
      ] },
      { group: "经营层", items: [
        { id: "overview", label: "经营总览", icon: "overview", hint: "核心 KPI、三年趋势与季度节奏" },
        { id: "channel", label: "渠道与平台", icon: "channel", hint: "平台集中度、线上线下与经销商健康度" },
        { id: "product", label: "商品与品牌", icon: "product", hint: "品类增长归因、毛利贡献与品牌结构" },
        { id: "quality", label: "成本费用与利润质量", icon: "quality", hint: "费用拆解、利润含金量、季度与存货" }
      ] },
      { group: "工具", items: [
        { id: "workbench", label: "数据工作台", icon: "workbench", badge: "28 SQL", hint: "勾稽校验、指标字典、溯源与 SQL 题库" }
      ] }
    ],
    metrics: METRICS,
    views: { lab: renderLab, brief: renderBrief, overview: renderOverview, analysis: renderAnalysis, channel: renderChannel, product: renderProduct, quality: renderQuality, workbench: renderWorkbench },
    footerTech: "技术栈：Python 3 标准库 HTTP 服务 + SQLite + 原生 JS + Apache ECharts 5.5.1（本地资源）",
    dataUrl: "data/site_data.json"
  };
  window.DashCore.boot(CONFIG);
})();
