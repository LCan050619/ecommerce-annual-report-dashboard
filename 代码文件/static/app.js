/* 电商运营年报数据看板 · 前端逻辑（原生 JS + Apache ECharts） */
(function () {
  "use strict";

  var FONT = '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif';
  var C = {
    blue: "#1f4e79", teal: "#0f6e7a", gold: "#c89b3c", orange: "#b35c00",
    gray: "#8a99ab", lightBlue: "#6c8ebf", navy: "#0f2740", down: "#b93a2b", up: "#157a55"
  };
  var state = { q: {}, meta: null };
  var charts = {};
  var rendered = {};

  /* ---------- 工具 ---------- */
  function objs(id) {
    var q = state.q[id];
    if (!q) return [];
    return q.rows.map(function (r) {
      var o = {};
      q.columns.forEach(function (c, i) { o[c] = r[i]; });
      return o;
    });
  }
  function f2(v) { return v === null || v === undefined ? "—" : Number(v).toFixed(2); }
  function signed(v, suffix) {
    if (v === null || v === undefined) return "—";
    var n = Number(v);
    return (n > 0 ? "+" : "") + n.toFixed(2) + (suffix || "");
  }
  function deltaCls(v, invert) {
    if (v === null || v === undefined || v === 0) return "flat";
    var good = invert ? v < 0 : v > 0;
    return good ? "up" : "down";
  }
  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fmtCell(v) {
    if (v === null || v === undefined) return "—";
    if (typeof v === "number") return Number.isInteger(v) ? String(v) : v.toFixed(2);
    return esc(v);
  }
  function tooltipBase() {
    return {
      trigger: "axis", confine: true,
      backgroundColor: "rgba(15,39,64,.93)", borderWidth: 0,
      textStyle: { color: "#fff", fontSize: 12 },
      axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,110,122,.06)" } }
    };
  }
  function draw(id, option) {
    var el = document.getElementById(id);
    if (!el) return;
    if (!window.echarts) {
      el.innerHTML = '<div style="padding:60px 20px;text-align:center;color:#b93a2b">ECharts 未加载，请检查 static/vendor/echarts.min.js</div>';
      return;
    }
    option.textStyle = Object.assign({ fontFamily: FONT }, option.textStyle || {});
    if (charts[id]) { charts[id].setOption(option, true); return; }
    charts[id] = window.echarts.init(el);
    charts[id].setOption(option);
  }
  function kpiCard(o) {
    var badges = (o.badges || []).map(function (b) {
      return '<span class="kpi-delta ' + (b.cls || "flat") + '">' + esc(b.text) + "</span>";
    }).join("");
    return '<div class="kpi-card ' + (o.accent || "") + '">' +
      '<div class="kpi-label">' + esc(o.label) + "</div>" +
      '<div class="kpi-value">' + esc(o.value) + '<span class="kpi-unit">' + esc(o.unit || "") + "</span></div>" +
      '<div class="kpi-row">' + badges + "</div>" +
      '<div class="kpi-sub">' + esc(o.sub || "") + "</div></div>";
  }
  function insightCard(o) {
    return '<div class="insight ' + (o.cls || "") + '"><h4>' + esc(o.title) + "</h4><p>" + o.text + "</p></div>";
  }
  function stripItem(k, v, unit, s) {
    return '<div class="strip-item"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) +
      "<small>" + esc(unit) + '</small></div><div class="s">' + esc(s) + "</div></div>";
  }

  /* ---------- 01 运营总览 ---------- */
  function renderOverview() {
    var k = objs("kpi_overview")[0], inv = objs("inventory_turnover")[0];
    var gmChange = k.gross_margin_pct - k.gross_margin_2024_pct;
    document.getElementById("kpi-overview").innerHTML =
      kpiCard({ label: "营业收入（2025）", value: f2(k.revenue_yi), unit: "亿元",
        badges: [{ text: "同比 " + signed(k.revenue_yoy_pct, "%"), cls: deltaCls(k.revenue_yoy_pct) }],
        sub: "2024 年：106.22 亿元；2023 年：71.15 亿元", accent: "" }) +
      kpiCard({ label: "归母净利润（2025）", value: f2(k.net_profit_yi), unit: "亿元",
        badges: [{ text: "同比 " + signed(k.net_profit_yoy_pct, "%"), cls: deltaCls(k.net_profit_yoy_pct) }],
        sub: "净利率 " + f2(k.net_margin_pct) + "%；每股收益 0.39 元", accent: "accent-orange" }) +
      kpiCard({ label: "扣非净利润（2025）", value: f2(k.deducted_yi), unit: "亿元",
        badges: [{ text: "同比 " + signed(k.deducted_yoy_pct, "%"), cls: deltaCls(k.deducted_yoy_pct) }],
        sub: "扣非净利率 " + f2(k.deducted_yi / k.revenue_yi * 100) + "%；归母与扣非差额即非经常性损益", accent: "accent-orange" }) +
      kpiCard({ label: "毛利率（2025）", value: f2(k.gross_margin_pct), unit: "%",
        badges: [{ text: "较 2024 " + signed(gmChange, "pct"), cls: deltaCls(gmChange) }],
        sub: "2024 年：" + f2(k.gross_margin_2024_pct) + "%；毛利端基本稳定", accent: "accent-teal" }) +
      kpiCard({ label: "线上收入占比（2025）", value: f2(k.online_share_pct), unit: "%",
        badges: [{ text: "线上收入 71.76 亿元", cls: "flat" }],
        sub: "线上收入同比 -3.11%；抖音为第一大平台", accent: "accent-teal" }) +
      kpiCard({ label: "存货周转天数（2025）", value: f2(inv.turnover_days), unit: "天",
        badges: [{ text: "周转率 " + f2(inv.turnover_times) + " 次", cls: "flat" }],
        sub: "营业成本 77.01 亿元 ÷ 平均存货 19.34 亿元 × 360 天", accent: "accent-gold" });

    var yt = objs("yearly_trend");
    draw("chart-trend", {
      color: [C.blue, C.orange, C.gold],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v === null ? "—" : v + " 亿元"; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 12, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: yt.map(function (r) { return r.year + " 年"; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#5b6d82" } },
      yAxis: [
        { type: "value", name: "营收（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
        { type: "value", name: "利润（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { show: false }, axisLabel: { color: "#8293a6" } }
      ],
      series: [
        { name: "营业收入", type: "bar", barWidth: 38, data: yt.map(function (r) { return r.revenue_yi; }),
          itemStyle: { color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2f6690" }, { offset: 1, color: "#1f4e79" }]), borderRadius: [5, 5, 0, 0] },
          label: { show: true, position: "top", formatter: "{c}", color: "#1f4e79", fontWeight: 700, fontSize: 11 } },
        { name: "归母净利润", type: "line", yAxisIndex: 1, smooth: true, symbol: "circle", symbolSize: 8,
          data: yt.map(function (r) { return r.net_profit_yi; }), lineStyle: { width: 3 },
          label: { show: true, position: "top", formatter: "{c}", color: C.orange, fontWeight: 700, fontSize: 11, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } },
        { name: "扣非净利润", type: "line", yAxisIndex: 1, smooth: true, symbol: "circle", symbolSize: 7,
          data: yt.map(function (r) { return r.deducted_yi; }), lineStyle: { width: 2.5, type: "dashed" },
          label: { show: true, position: "bottom", formatter: "{c}", color: "#8d6b1d", fontSize: 11, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } }
      ]
    });

    var q = objs("quarterly_2025");
    draw("chart-quarter", {
      color: [C.blue, C.orange, C.gold],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v === null ? "—" : v + " 亿元"; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 10, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: q.map(function (r) { return r.quarter_label; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#5b6d82" } },
      yAxis: [
        { type: "value", name: "营收（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
        { type: "value", name: "净利润（亿元）", min: -2, max: 3, interval: 1,
          nameTextStyle: { color: "#8293a6", fontSize: 11 }, splitLine: { show: false }, axisLabel: { color: "#8293a6" } }
      ],
      series: [
        { name: "营业收入", type: "bar", barWidth: 34, data: q.map(function (r) { return r.revenue_yi; }),
          itemStyle: { color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2f6690" }, { offset: 1, color: "#1f4e79" }]), borderRadius: [5, 5, 0, 0] },
          label: { show: true, position: "top", formatter: "{c}", color: "#1f4e79", fontWeight: 700, fontSize: 11 } },
        { name: "归母净利润", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 8,
          data: q.map(function (r) { return r.net_profit_yi; }), lineStyle: { width: 3 },
          label: { show: true, position: "top", formatter: "{c}", color: C.orange, fontSize: 11, fontWeight: 700, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } },
        { name: "扣非净利润", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 7,
          data: q.map(function (r) { return r.deducted_yi; }), lineStyle: { width: 2.5, type: "dashed" },
          label: { show: true, position: "bottom", formatter: "{c}", color: "#8d6b1d", fontSize: 11, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } }
      ]
    });

    document.getElementById("insight-overview").innerHTML =
      insightCard({ title: "规模微降、利润承压：问题在费用与结构，不在毛利",
        text: "2025 年营收 <b>101.89 亿元</b>（" + signed(k.revenue_yoy_pct, "%") + "），归母净利润 <b>1.55 亿元</b>（" + signed(k.net_profit_yoy_pct, "%") + "），扣非净利润仅 <b>0.49 亿元</b>（" + signed(k.deducted_yoy_pct, "%") + "）；毛利率 24.42% 还提升了 0.17pct，说明毛利端稳住，利润下滑主要来自费用率抬升与收入规模收缩。" }) +
      insightCard({ title: "线上占比七成，抖音成第一大单一平台",
        text: "线上收入 <b>71.76 亿元</b>，占总营收 <b>70.43%</b>；其中抖音 <b>22.72 亿元</b>（22.30%）、淘天系 17.19 亿元（16.87%）、京东系 15.13 亿元（14.85%）。内容电商已是第一大平台，运营重心从“货架搜索”转向“内容+投放 ROI”。", cls: "gold" }) +
      insightCard({ title: "季度节奏：Q1 定全年，Q2/Q4 转亏",
        text: "Q1 营收 37.23 亿元（占全年 36.54%）、归母 2.39 亿元；Q2 营收 17.54 亿元、归母 -1.01 亿元；Q4 营收 24.30 亿元却仍亏 0.05 亿元。年货节与双 11 大促的投放节奏、备货与费用确认值得重点复盘。", cls: "warn" });
  }

  /* ---------- 02 渠道与平台 ---------- */
  function donutOption(items, centerTitle, centerSub, colors) {
    var map = {};
    items.forEach(function (it) { map[it.name] = it; });
    return {
      color: colors,
      tooltip: { trigger: "item", confine: true, backgroundColor: "rgba(15,39,64,.93)", borderWidth: 0,
        textStyle: { color: "#fff", fontSize: 12 },
        formatter: function (p) { var d = map[p.name]; return p.name + "<br/>收入 " + d.value.toFixed(2) + " 亿元 · 占比 " + d.share + "%"; } },
      legend: { orient: "vertical", right: 8, top: "middle", itemGap: 15, icon: "circle", itemWidth: 9, itemHeight: 9,
        textStyle: { fontSize: 12, color: "#3d4f63" },
        formatter: function (name) { var d = map[name]; return name + "  " + d.value.toFixed(2) + " 亿 · " + d.share + "%"; } },
      title: { text: centerTitle, subtext: centerSub, left: "29%", top: "40%", textAlign: "center",
        textStyle: { fontSize: 21, fontWeight: 800, color: C.navy }, subtextStyle: { fontSize: 11.5, color: "#7d8ea1" } },
      series: [{
        type: "pie", radius: ["46%", "68%"], center: ["32%", "52%"],
        avoidLabelOverlap: true, label: { show: false }, labelLine: { show: false },
        itemStyle: { borderColor: "#fff", borderWidth: 3, borderRadius: 5 },
        emphasis: { scale: true, scaleSize: 6 },
        data: items.map(function (it) { return { name: it.name, value: it.value }; })
      }]
    };
  }

  function renderChannel() {
    var k = objs("kpi_overview")[0], cm = objs("channel_mix").filter(function (r) { return r.channel !== "合计"; });
    var cmg = objs("channel_margin"), cus = objs("customer_concentration"), dis = objs("distributor_flow");
    var totalYi = k.revenue_yi;

    var onlineRev = cmg.filter(function (r) { return r.channel === "线上销售"; })[0] || {};
    var douyin = cm.filter(function (r) { return r.channel === "抖音"; })[0] || {};
    document.getElementById("strip-channel").innerHTML =
      stripItem("线上销售收入", f2(onlineRev.revenue_yi), "亿元", "同比 " + signed(onlineRev.revenue_yoy_pct, "%")) +
      stripItem("线上收入占比", f2(k.online_share_pct), "%", "线下占比 " + f2(100 - k.online_share_pct) + "%") +
      stripItem("抖音平台收入", f2(douyin.revenue / 1e8), "亿元", "占营收 " + f2(douyin.share_total_pct) + "% · 第一大平台") +
      stripItem("线上毛利率", f2(onlineRev.gross_margin_pct), "%", "线下毛利率 " + f2((cmg.filter(function (r) { return r.channel === "线下销售"; })[0] || {}).gross_margin_pct) + "%") +
      stripItem("前五大客户占比", "54.02", "%", "合计销售额 62.18 亿元");

    draw("chart-channel-mix", donutOption(
      cm.map(function (r) { return { name: r.channel, value: r.revenue / 1e8, share: r.share_total_pct }; }),
      f2(totalYi), "亿元 · 2025 营收",
      [C.blue, C.teal, C.gold, C.lightBlue, C.orange]
    ));

    draw("chart-channel-margin", {
      color: [C.blue, "#b8c6d6", C.orange],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v === null ? "—" : v; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 10, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: cmg.map(function (r) { return r.channel; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12.5 } },
      yAxis: [
        { type: "value", name: "收入（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
        { type: "value", name: "毛利率（%）", min: 0, max: 35, nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { show: false }, axisLabel: { color: "#8293a6", formatter: "{value}%" } }
      ],
      series: [
        { name: "2025 收入", type: "bar", barWidth: 34, data: cmg.map(function (r) { return r.revenue_yi; }),
          itemStyle: { borderRadius: [4, 4, 0, 0], color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2f6690" }, { offset: 1, color: "#1f4e79" }]) },
          label: { show: true, position: "insideTop", distance: 6, formatter: "{c}", color: "#ffffff", fontWeight: 700, fontSize: 11 } },
        { name: "2024 收入", type: "bar", barWidth: 34, data: cmg.map(function (r) { return r.revenue_2024_yi; }),
          itemStyle: { borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", formatter: "{c}", color: "#7a8b9e", fontSize: 11 } },
        { name: "2025 毛利率", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 9,
          data: cmg.map(function (r) { return r.gross_margin_pct; }), lineStyle: { width: 3 },
          label: { show: true, position: "right", distance: 8, formatter: "{c}%", color: C.orange, fontWeight: 700, fontSize: 12, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } }
      ]
    });

    draw("chart-customer", {
      color: [C.blue, C.gold],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v === null ? "—" : v; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 12, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: cus.map(function (r) { return r.customer_label; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#4b5c70" } },
      yAxis: [
        { type: "value", name: "销售额（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
        { type: "value", name: "累计占比（%）", min: 0, max: 65, nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { show: false }, axisLabel: { color: "#8293a6", formatter: "{value}%" } }
      ],
      series: [
        { name: "销售额", type: "bar", barWidth: 34, data: cus.map(function (r) { return r.amount_yi; }),
          itemStyle: { borderRadius: [4, 4, 0, 0], color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2f6690" }, { offset: 1, color: "#1f4e79" }]) },
          label: { show: true, position: "top", formatter: "{c}", color: "#1f4e79", fontWeight: 700, fontSize: 11 } },
        { name: "累计占比", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 8,
          data: cus.map(function (r) { return r.cumulative_share_pct; }), lineStyle: { width: 3 },
          label: { show: true, position: "top", formatter: "{c}%", color: "#8d6b1d", fontWeight: 700, fontSize: 11 } }
      ]
    });

    var rev = dis.filter(function (r) { return r.region !== "合计"; }).slice().reverse();
    draw("chart-distributor", {
      color: ["#b8c6d6", C.teal],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v + " 家"; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 34, top: 40, bottom: 6, containLabel: true },
      xAxis: { type: "value", splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
      yAxis: { type: "category", data: rev.map(function (r) { return r.region.replace("区域", ""); }),
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12 } },
      series: [
        { name: "期初", type: "bar", barWidth: 11, data: rev.map(function (r) { return r.begin_count; }),
          itemStyle: { borderRadius: [0, 4, 4, 0] } },
        { name: "期末", type: "bar", barWidth: 11, data: rev.map(function (r) { return r.end_count; }),
          itemStyle: { borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", formatter: "{c}", color: C.teal, fontWeight: 700, fontSize: 11 } }
      ]
    });

    var so = objs("store_overview");
    function sv(metric, item) {
      var row = so.filter(function (r) { return r.metric === metric && r.item === item; })[0];
      return row ? row.display_value : null;
    }
    document.getElementById("store-grid").innerHTML =
      '<div class="store-item"><div class="sk">门店总数（按经营业态）</div><div class="sv">' + so.filter(function (r) { return r.metric === "门店数量" && r.item === "合计"; })[0].display_value + '<small>家</small></div><div class="sd">直营 ' + sv("门店数量", "直营") + ' 家 · 加盟 ' + sv("门店数量", "加盟") + ' 家；按品牌：国民零食店 298、生活馆 9、爱折扣 58 等</div></div>' +
      '<div class="store-item"><div class="sk">门店收入（2025）</div><div class="sv">' + f2(sv("门店收入", "门店合计")) + '<small>亿元</small></div><div class="sd">国民零食店 ' + f2(sv("门店收入", "国民零食店")) + ' 亿元 · 生活馆 ' + f2(sv("门店收入", "生活馆")) + ' 亿元 · 其他 ' + f2(sv("门店收入", "其他")) + ' 亿元</div></div>' +
      '<div class="store-item"><div class="sk">整体分销业务收入</div><div class="sv">' + f2(sv("分销收入", "整体分销业务")) + '<small>亿元</small></div><div class="sd">线下基本盘；经销商原则上先款后货，2025 年推行“鼠销宝”数字化签约</div></div>' +
      '<div class="store-item"><div class="sk">期末经销商数量</div><div class="sv">1,691<small>家</small></div><div class="sd">期初 1,871 家，净减 180 家（增加 560 / 减少 740）；东部区域逆势净增 76 家</div></div>';

    document.getElementById("insight-channel").innerHTML =
      insightCard({ title: "线上比线下更赚钱，但两端都在收缩",
        text: "线上毛利率 <b>28.48%</b>，比线下的 14.75% 高近一倍；但线上收入同比 -3.11%、线下 -6.30%，线下降幅更大。对运营的启示：线上是利润与现金流的发动机，线下的重点是单店模型与分销健康度，而不是继续铺量。" }) +
      insightCard({ title: "平台集中度高：前三平台贡献 54.02% 营收",
        text: "抖音 22.72 亿元 + 淘天系 17.19 亿元 + 京东系 15.13 亿元 = 55.04 亿元，占总营收 54.02%；前五大客户占比同样是 54.02%。平台议价能力强，运营必须算清每个平台的 <b>ROI、毛利率与退货率</b>，避免用亏损换规模。", cls: "warn" }) +
      insightCard({ title: "渠道做“减法”：经销商净减 180 家，门店 366 家",
        text: "经销商由 1,871 家降至 1,691 家（+560/-740），东部净增 76 家、西部净减 139 家；门店 366 家（直营 68、加盟 298），门店收入 3.49 亿元、分销 25.28 亿元。渠道调整期更需要精细化运营：盯动销、库存与单店产出。", cls: "gold" });
  }

  /* ---------- 03 商品与品牌 ---------- */
  function renderProduct() {
    var ps = objs("product_structure"), bm = objs("brand_mix");
    var totalRev = ps.reduce(function (s, r) { return s + r.revenue_yi; }, 0);

    draw("chart-product", {
      color: [C.blue, C.orange],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v === null || v === undefined ? "—" : v; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 12, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: ps.map(function (r) { return r.product; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12.5 } },
      yAxis: [
        { type: "value", name: "收入（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
        { type: "value", name: "毛利率（%）", min: 15, max: 30, nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { show: false }, axisLabel: { color: "#8293a6", formatter: "{value}%" } }
      ],
      series: [
        { name: "2025 营收", type: "bar", barWidth: 36, data: ps.map(function (r) { return r.revenue_yi; }),
          itemStyle: { borderRadius: [5, 5, 0, 0], color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2f6690" }, { offset: 1, color: "#1f4e79" }]) },
          label: { show: true, position: "top", formatter: function (p) { return p.value + "（" + ps[p.dataIndex].share_total_pct + "%）"; }, color: "#1f4e79", fontWeight: 700, fontSize: 11 } },
        { name: "毛利率", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 9,
          data: ps.map(function (r) { return r.gross_margin_pct; }), connectNulls: false, lineStyle: { width: 3 },
          label: { show: true, position: "bottom", formatter: function (p) { return p.value === null || p.value === undefined ? "" : p.value + "%"; }, color: C.orange, fontWeight: 700, fontSize: 11, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } }
      ]
    });

    draw("chart-brand", donutOption(
      bm.map(function (r) { return { name: r.brand, value: r.revenue_yi, share: r.share_pct }; }),
      f2(totalRev), "亿元 · 2025 营收",
      [C.blue, C.gold, "#9aa9ba"]
    ));

    var yoy = ps.slice().sort(function (a, b) { return a.revenue_yoy_pct - b.revenue_yoy_pct; });
    draw("chart-product-yoy", {
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v + "%"; } }),
      grid: { left: 12, right: 54, top: 16, bottom: 6, containLabel: true },
      xAxis: { type: "value", min: -45, max: 60, splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6", formatter: "{value}%" } },
      yAxis: { type: "category", data: yoy.map(function (r) { return r.product; }),
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12.5 } },
      series: [{
        type: "bar", barWidth: 18,
        data: yoy.map(function (r) {
          return { value: r.revenue_yoy_pct, itemStyle: { color: r.revenue_yoy_pct >= 0 ? C.teal : C.orange, borderRadius: r.revenue_yoy_pct >= 0 ? [0, 5, 5, 0] : [5, 0, 0, 5] } };
        }),
        label: { show: true, position: "right", formatter: function (p) { return (p.value > 0 ? "+" : "") + p.value + "%"; }, color: "#34465b", fontWeight: 700, fontSize: 11.5 }
      }]
    });

    var gmRows = ps.filter(function (r) { return r.gross_margin_pct !== null && r.gross_margin_pct !== undefined; })
      .slice().sort(function (a, b) { return b.gross_margin_pct - a.gross_margin_pct; });
    draw("chart-product-margin", {
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v + "%"; } }),
      grid: { left: 8, right: 12, top: 22, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: gmRows.map(function (r) { return r.product; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12.5 } },
      yAxis: { type: "value", min: 0, max: 30, splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6", formatter: "{value}%" } },
      series: [{
        type: "bar", barWidth: 38,
        data: gmRows.map(function (r) { return r.gross_margin_pct; }),
        itemStyle: { borderRadius: [5, 5, 0, 0], color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2a9d8f" }, { offset: 1, color: "#0f6e7a" }]) },
        label: { show: true, position: "top", formatter: "{c}%", color: C.teal, fontWeight: 700, fontSize: 12 }
      }]
    });

    document.getElementById("insight-product").innerHTML =
      insightCard({ title: "坚果基本盘下滑，烘焙 + 肉制品接棒第二曲线",
        text: "坚果收入 <b>48.23 亿元</b>（" + signed(ps.filter(function (r) { return r.product === "坚果"; })[0].revenue_yoy_pct, "%") + "），占比仍达 47.34%；烘焙 <b>18.91 亿元</b>（+25.97%）、肉制品 11.00 亿元（+14.53%）正增长，果干下滑 34.75%。货品结构从“单一大单品”向多品类矩阵迁移，是运营做货盘组合的机会。" }) +
      insightCard({ title: "高增长与高毛利重合：烘焙是“量利双升”品类",
        text: "烘焙毛利率 25.72%（同比 +4.50pct）最高，肉制品 22.17%（+1.77pct）；而综合品类毛利率 23.83%（-5.15pct）、坚果 21.85%（-2.13pct）。活动资源、直播坑位与搜索词投放应向“高增长 + 高毛利”品类倾斜，坚果则要控促销折扣、守毛利。", cls: "gold" }) +
      insightCard({ title: "主品牌依赖度 89.48%，小鹿蓝蓝占比 8.17%",
        text: "三只松鼠主品牌收入 91.17 亿元（89.48%），小鹿蓝蓝 8.33 亿元（8.17%），其它 2.39 亿元。第二品牌仍在培育期，运营上可用主品牌流量带新品牌，但要注意人群标签与价格带区隔，避免左右手互搏。", cls: "warn" });
  }

  /* ---------- 04 成本费用与利润质量 ---------- */
  function renderQuality() {
    var pq = objs("profit_quality"), exp = objs("expense_ratios"), inv = objs("inventory_turnover")[0];
    var p24 = pq.filter(function (r) { return r.year === 2024; })[0];
    var p25 = pq.filter(function (r) { return r.year === 2025; })[0];

    document.getElementById("kpi-quality").innerHTML =
      kpiCard({ label: "扣非净利润 / 归母净利润", value: f2(p25.deducted_to_np_pct), unit: "%",
        badges: [{ text: "2024 年：" + f2(p24.deducted_to_np_pct) + "%", cls: "down" }],
        sub: "扣非 0.49 亿元 ÷ 归母 1.55 亿元；非经常性损益 1.06 亿元", accent: "accent-orange" }) +
      kpiCard({ label: "政府补助 / 归母净利润", value: f2(p25.subsidy_to_np_pct), unit: "%",
        badges: [{ text: "2024 年：" + f2(p24.subsidy_to_np_pct) + "%", cls: "down" }],
        sub: "政府补助 1.01 亿元，接近归母净利润的 2/3", accent: "accent-gold" }) +
      kpiCard({ label: "经营现金流 / 归母净利润", value: f2(p25.ocf_to_np), unit: "倍",
        badges: [{ text: "2024 年：" + f2(p24.ocf_to_np) + " 倍", cls: "flat" }],
        sub: "经营现金流净额 2.08 亿元，同比 -65.36%", accent: "accent-teal" }) +
      kpiCard({ label: "存货周转天数（2025）", value: f2(inv.turnover_days), unit: "天",
        badges: [{ text: "周转率 " + f2(inv.turnover_times) + " 次", cls: "flat" }],
        sub: "平均存货 19.34 亿元 · 期末账面价值 17.84 亿元", accent: "accent-teal" });

    draw("chart-expense", {
      color: [C.blue, "#b8c6d6"],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v + "%"; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 12, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: exp.map(function (r) { return r.item; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12.5 } },
      yAxis: { type: "value", name: "费用率（%）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
        splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6", formatter: "{value}%" } },
      series: [
        { name: "2025 费用率", type: "bar", barWidth: 26, data: exp.map(function (r) { return r.ratio_2025_pct; }),
          itemStyle: { borderRadius: [4, 4, 0, 0], color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#2f6690" }, { offset: 1, color: "#1f4e79" }]) },
          labelLayout: { hideOverlap: true },
          label: { show: true, position: "top", formatter: "{c}%", color: "#1f4e79", fontWeight: 700, fontSize: 11 } },
        { name: "2024 费用率", type: "bar", barWidth: 26, data: exp.map(function (r) { return r.ratio_2024_pct; }),
          itemStyle: { borderRadius: [4, 4, 0, 0] },
          labelLayout: { hideOverlap: true },
          label: { show: true, position: "top", formatter: "{c}%", color: "#7a8b9e", fontSize: 11 } }
      ]
    });

    draw("chart-quality", {
      color: [C.blue, C.teal, C.gold, C.orange],
      tooltip: Object.assign(tooltipBase(), { valueFormatter: function (v) { return v === null ? "—" : v; } }),
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 12, color: "#4b5c70" } },
      grid: { left: 8, right: 10, top: 46, bottom: 6, containLabel: true },
      xAxis: { type: "category", data: pq.map(function (r) { return String(r.year) + " 年"; }),
        axisLine: { lineStyle: { color: "#c9d6e3" } }, axisTick: { show: false }, axisLabel: { color: "#4b5c70", fontSize: 12.5 } },
      yAxis: [
        { type: "value", name: "金额（亿元）", nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { lineStyle: { color: "#edf2f7" } }, axisLabel: { color: "#8293a6" } },
        { type: "value", name: "扣非/归母（%）", min: 0, max: 100, nameTextStyle: { color: "#8293a6", fontSize: 11 },
          splitLine: { show: false }, axisLabel: { color: "#8293a6", formatter: "{value}%" } }
      ],
      series: [
        { name: "归母净利润", type: "bar", barWidth: 22, data: pq.map(function (r) { return r.net_profit_yi; }),
          itemStyle: { borderRadius: [3, 3, 0, 0] },
          labelLayout: { hideOverlap: true },
          label: { show: true, position: "top", formatter: "{c}", color: "#1f4e79", fontWeight: 700, fontSize: 10.5 } },
        { name: "扣非净利润", type: "bar", barWidth: 22, data: pq.map(function (r) { return r.deducted_yi; }),
          itemStyle: { borderRadius: [3, 3, 0, 0] },
          labelLayout: { hideOverlap: true },
          label: { show: true, position: "top", formatter: "{c}", color: C.teal, fontWeight: 700, fontSize: 10.5 } },
        { name: "政府补助", type: "bar", barWidth: 22, data: pq.map(function (r) { return r.gov_subsidy_yi; }),
          itemStyle: { borderRadius: [3, 3, 0, 0] },
          labelLayout: { hideOverlap: true },
          label: { show: true, position: "top", formatter: "{c}", color: "#8d6b1d", fontWeight: 700, fontSize: 10.5 } },
        { name: "扣非/归母", type: "line", yAxisIndex: 1, symbol: "circle", symbolSize: 9,
          data: pq.map(function (r) { return r.deducted_to_np_pct; }), lineStyle: { width: 3, color: C.orange },
          label: { show: true, position: "right", distance: 8, formatter: "{c}%", color: C.orange, fontWeight: 700, fontSize: 12, backgroundColor: "rgba(255,255,255,.9)", padding: [2, 4], borderRadius: 3 } }
      ]
    });

    document.getElementById("strip-inventory").innerHTML =
      stripItem("存货期末账面价值", f2(inv.closing_inventory_yi), "亿元", "跌价准备 " + f2(inv.provision_yi) + " 亿元") +
      stripItem("存货期初账面价值", f2(inv.opening_inventory_yi), "亿元", "2024 年末余额") +
      stripItem("存货账面余额", f2(inv.closing_gross_yi), "亿元", "计提比例 " + f2(inv.provision_ratio_pct) + "%") +
      stripItem("营业成本（2025）", f2(inv.operating_cost_yi), "亿元", "同比 -4.30%") +
      stripItem("存货周转", f2(inv.turnover_times) + " 次 / " + f2(inv.turnover_days) + " 天", "", "营业成本 ÷ 平均存货；360 天口径");

    var selling = exp.filter(function (r) { return r.item === "销售费用"; })[0];
    document.getElementById("insight-quality").innerHTML =
      insightCard({ title: "利润含金量下降：扣非只占归母 31.80%",
        text: "2025 年归母 1.55 亿元，扣非仅 <b>0.49 亿元</b>（占比 " + f2(p25.deducted_to_np_pct) + "%，2024 年还有 " + f2(p24.deducted_to_np_pct) + "%）；政府补助 <b>1.01 亿元</b>，相当于归母净利润的 " + f2(p25.subsidy_to_np_pct) + "%。看经营质量应以扣非和主业现金流为主，不能只看归母。", cls: "warn" }) +
      insightCard({ title: "费用刚性：销售费用率升至 19.74%，吃掉利润",
        text: "销售费用 20.11 亿元（" + signed(selling.yoy_pct, "%") + "），费用率从 " + f2(selling.ratio_2024_pct) + "% 升至 <b>" + f2(selling.ratio_2025_pct) + "%</b>；管理费用同比 +35.45%、研发 +16.51%。收入下滑 4.08% 而销售费用仍增 7.67%，费用率被动抬升约 2 个百分点，是利润下滑的最直接原因。" }) +
      insightCard({ title: "现金含量 1.34 倍尚健康；库存与备货是运营重点",
        text: "经营现金流净额 2.08 亿元（-65.36%），OCF/归母 1.34 倍仍高于 1；期末存货账面价值 17.84 亿元（较期初 20.83 亿元下降），周转天数约 90.4 天、跌价准备计提比例 0.65%。年货节备货与临期管理是 Q4–Q1 的库存主线。", cls: "gold" });
  }

  /* ---------- 05 SQL 题库与数据溯源 ---------- */
  function renderSql() {
    var src = objs("source_ledger");
    var html = '<table class="dt"><thead><tr><th>序号</th><th>数据集</th><th>期间</th><th>年报出处（章节）</th><th>PDF 页</th><th>备注</th><th class="nw">原文</th></tr></thead><tbody>';
    src.forEach(function (r) {
      html += "<tr><td>" + r.id + "</td><td>" + esc(r.dataset) + "</td><td>" + esc(r.period) + "</td><td>" + esc(r.section) +
        "</td><td>" + esc(r.pdf_page || "—") + "</td><td>" + esc(r.note) + '</td><td class="url nw"><a href="' + esc(r.url) + '" target="_blank" rel="noopener">年报 PDF ↗</a></td></tr>';
    });
    html += "</tbody></table>";
    document.getElementById("source-table").innerHTML = html;

    var ids = Object.keys(state.q).filter(function (id) { return id !== "source_ledger" && id !== "meta"; });
    var out = "";
    ids.forEach(function (id, idx) {
      var q = state.q[id];
      var table = '<table class="dt"><thead><tr>' + q.columns.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>";
      q.rows.forEach(function (row) {
        table += "<tr>" + row.map(function (v) { return '<td class="' + (typeof v === "number" ? "num" : "") + '">' + fmtCell(v) + "</td>"; }).join("") + "</tr>";
      });
      table += "</tbody></table>";
      out += '<div class="sql-card">' +
        '<div class="sql-card-head"><span class="sql-no">SQL-' + String(idx + 1).padStart(2, "0") + '</span><span class="sql-title">' + esc(q.title) + '</span><span class="card-sub">返回 ' + q.rows.length + ' 行</span></div>' +
        '<div class="sql-desc">' + esc(q.desc) + "</div>" +
        '<pre class="sql-code">' + esc(q.sql) + "</pre>" +
        '<div class="sql-result-meta">查询结果（SQLite 实时执行）</div><div class="table-wrap">' + table + "</div></div>";
    });
    document.getElementById("sql-list").innerHTML = out;
  }

  /* ---------- 标签切换 ---------- */
  var renderers = { overview: renderOverview, channel: renderChannel, product: renderProduct, quality: renderQuality, sql: renderSql };

  function activate(name) {
    if (!renderers[name]) name = "overview";
    Array.prototype.forEach.call(document.querySelectorAll(".tab-btn"), function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === name);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".panel"), function (p) {
      p.classList.toggle("active", p.id === "panel-" + name);
    });
    if (!rendered[name]) {
      renderers[name]();
      rendered[name] = true;
    }
    setTimeout(function () {
      Object.keys(charts).forEach(function (k) {
        try { charts[k].resize(); } catch (e) { /* ignore */ }
      });
    }, 60);
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll(".tab-btn"), function (b) {
      b.addEventListener("click", function () {
        var name = b.getAttribute("data-tab");
        activate(name);
        try { history.replaceState(null, "", "?tab=" + name); } catch (e) { /* file:// 场景忽略 */ }
      });
    });
    fetch("/api/queries").then(function (r) { return r.json(); }).then(function (data) {
      state.meta = data.meta || {};
      (data.queries || []).forEach(function (q) { state.q[q.id] = q; });
      var st = document.getElementById("meta-statement");
      if (st) st.textContent = state.meta.statement || "";
      var note = document.querySelector(".tab-note");
      if (note && state.meta.company) {
        note.textContent = "数据母体：" + state.meta.company.replace("股份有限公司", "") + "《" + state.meta.report + "》";
      }
      var tab = new URLSearchParams(window.location.search).get("tab") || "overview";
      activate(tab);
    }).catch(function (err) {
      document.querySelector(".page").insertAdjacentHTML("afterbegin",
        '<div class="card" style="border-left:5px solid #b93a2b">加载数据失败：' + esc(err && err.message ? err.message : err) + "</div>");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
