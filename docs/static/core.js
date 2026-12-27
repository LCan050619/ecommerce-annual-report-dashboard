/* 年报洞察工作台 · 通用前端内核（零依赖，原生 JS + Apache ECharts） */
(function () {
  "use strict";

  const FONT = '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif';
  const BASE_LIGHT = {
    text: "#31455a", sub: "#7b8ea2", axis: "#93a5b7", grid: "#e7eef4", line: "#d3dfe9",
    tooltipBg: "rgba(10,24,38,.94)", tooltipText: "#ffffff",
    blue: "#1f5f8b", teal: "#12808a", gold: "#bd8f35", orange: "#c25e1a",
    light: "#93b6d1", gray: "#9aabbb", navy: "#10263b", down: "#c0432f", up: "#17805c",
    good: "#17805c", bad: "#c0432f", neutral: "#93a5b7"
  };
  const BASE_DARK = {
    text: "#cfdbe6", sub: "#8fa2b6", axis: "#5f778d", grid: "#1c3044", line: "#294156",
    tooltipBg: "rgba(6,13,22,.97)", tooltipText: "#f2f7fb",
    blue: "#5aa7dc", teal: "#3cb8aa", gold: "#dcb65e", orange: "#e68448",
    light: "#7ba7c8", gray: "#71859a", navy: "#e9f1f8", down: "#f07a6e", up: "#4fc48f",
    good: "#4fc48f", bad: "#f07a6e", neutral: "#6d8399"
  };

  const ICONS = {
    brief: '<path d="M3 13h10M3 9h10M3 5h6" /><circle cx="13.5" cy="12.5" r="2.5"/>',
    overview: '<rect x="2.5" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="2.5" width="4.6" height="4.6" rx="1"/><rect x="2.5" y="8.9" width="4.6" height="4.6" rx="1"/><rect x="8.9" y="8.9" width="4.6" height="4.6" rx="1"/>',
    analysis: '<path d="M2.5 13.5h11M4 13.5V8.5M7 13.5V5M10 13.5V7.5M13 13.5V3.5"/>',
    procurement: '<circle cx="3" cy="4" r="1.2"/><circle cx="3" cy="12.6" r="1.2"/><path d="M4.3 4H14l-1.5 5.2H5.4L4.3 4zM5.5 9.2l-1 2.2h9.2"/>',
    warehouse: '<path d="M2 6.5 8 2.5l6 4V14H2V6.5z"/><path d="M5.5 14V9.5h5V14"/><path d="M2 6.5h12"/>',
    channel: '<path d="M2.5 6 4 2.5h8L13.5 6"/><path d="M2.5 6h11v1.2a1.8 1.8 0 0 1-3.6 0 1.8 1.8 0 0 1-3.8 0 1.8 1.8 0 0 1-3.6 0V6z"/><path d="M3.5 8.4V13.5h9V8.4"/>',
    product: '<path d="M8 1.8 13.6 4.8v6.4L8 14.2 2.4 11.2V4.8L8 1.8z"/><path d="M2.4 4.8 8 7.8l5.6-3M8 7.8v6.4"/>',
    quality: '<path d="M8 1.8 13.2 3.8v4.1c0 3-2.1 5.1-5.2 6.3-3.1-1.2-5.2-3.3-5.2-6.3V3.8L8 1.8z"/><path d="m5.6 7.9 1.7 1.7 3.1-3.3"/>',
    notes: '<path d="M3 2.5h7.5L13 5v8.5H3V2.5z"/><path d="M10 2.5V5.5h3M5 8h6M5 10.5h6"/>',
    playbook: '<path d="M2.5 3.5h4.2c.8 0 1.3.6 1.3 1.3v8.7c0-.8-.5-1.3-1.3-1.3H2.5V3.5zM13.5 3.5h-4.2c-.8 0-1.3.6-1.3 1.3v8.7c0-.8.5-1.3 1.3-1.3h4.2V14z"/>',
    workbench: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="m5 6.5 2 1.5-2 1.5M8.5 10h3"/>',
    search: '<circle cx="7" cy="7" r="4.3"/><path d="m10.4 10.4 3.1 3.1"/>',
    sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/>',
    moon: '<path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8z"/>',
    print: '<path d="M4.5 6V2.5h7V6"/><rect x="2" y="6" width="12" height="5.5" rx="1.2"/><path d="M4.5 9.5h7v4h-7v-4z"/>',
    external: '<path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v3.2H3.3V4.5h3.2"/>',
    alert: '<path d="M8 2 14 13H2L8 2z"/><path d="M8 6.2v3.2M8 11.2v.4"/>',
    arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
    download: '<path d="M8 2v8M4.8 7.2 8 10.4l3.2-3.2M2.5 13.5h11"/>',
    menu: '<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/>',
    check: '<path d="m3 8.4 3.2 3.2L13 4.8"/>',
    copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.2"/><path d="M10.5 5.5V3.8c0-.7-.5-1.3-1.2-1.3H3.8c-.7 0-1.3.6-1.3 1.3v5.5c0 .7.6 1.2 1.3 1.2h1.7"/>',
    close: '<path d="m3.5 3.5 9 9M12.5 3.5l-9 9"/>',
    link: '<path d="M6.6 9.4a2.7 2.7 0 0 0 3.8 0l2.1-2.1a2.7 2.7 0 0 0-3.8-3.8l-.9.9" /><path d="M9.4 6.6a2.7 2.7 0 0 0-3.8 0L3.5 8.7a2.7 2.7 0 0 0 3.8 3.8l.9-.9" />'
  };

  const state = {
    data: null, q: {}, meta: {}, reconcile: null, tables: [], tab: null,
    theme: "light", rendered: {}, charts: {}, activeAlerts: {}
  };
  let config = null;

  /* ================= 基础工具 ================= */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s === null || s === undefined ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const num = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    if (isNaN(n)) return null;
    return Math.abs(n) < 0.0005 ? 0 : n;
  };
  const f1 = (v) => { const n = num(v); return n === null ? "—" : n.toFixed(1); };
  const f2 = (v) => { const n = num(v); return n === null ? "—" : n.toFixed(2); };
  const f0 = (v) => { const n = num(v); return n === null ? "—" : Math.round(n).toLocaleString("en-US"); };
  const pct = (v, d) => { const n = num(v); return n === null ? "—" : n.toFixed(d === undefined ? 2 : d) + "%"; };
  const signed = (v, suffix, d) => {
    const n = num(v);
    if (n === null) return "—";
    const digits = d === undefined ? 2 : d;
    return (n > 0 ? "+" : "") + n.toFixed(digits) + (suffix || "");
  };
  const deltaCls = (v, invert) => {
    const n = num(v);
    if (n === null || n === 0) return "flat";
    const good = invert ? n < 0 : n > 0;
    return good ? "up" : "down";
  };
  const fmtCell = (v) => {
    if (v === null || v === undefined) return "—";
    if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("en-US") : v.toFixed(2);
    return esc(v);
  };
  const icon = (name, cls) => '<svg class="ic ' + (cls || "") + '" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";

  const objs = (id) => {
    const q = state.q[id];
    if (!q) return [];
    return q.rows.map((r) => {
      const o = {};
      q.columns.forEach((c, i) => { o[c] = r[i]; });
      return o;
    });
  };
  const one = (id) => objs(id)[0] || {};

  const csvCell = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const downloadCSV = (filename, columns, rows) => {
    const lines = [columns.map(csvCell).join(",")];
    rows.forEach((r) => lines.push(r.map(csvCell).join(",")));
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  };
  const copyText = (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast("已复制到剪贴板")).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  };
  const fallbackCopy = (text) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;left:-999px;top:0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast("已复制到剪贴板"); } catch (e) { toast("复制失败，请手动选择"); }
    ta.remove();
  };
  let toastTimer = null;
  const toast = (msg) => {
    let el = $("dash-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "dash-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  };

  /* ================= 调色与图表 ================= */
  const isDark = () => state.theme === "dark";
  const pal = () => {
    const d = isDark();
    const base = Object.assign({ card: d ? "#101e2e" : "#ffffff" }, d ? BASE_DARK : BASE_LIGHT);
    const c = (config && config.colors) || {};
    ["blue", "teal", "gold", "orange", "light"].forEach((k) => {
      if (!c[k]) return;
      if (d && c[k + "Dark"]) base[k] = c[k + "Dark"]; else base[k] = c[k];
    });
    return base;
  };

  const tooltip = (extra) => {
    const P = pal();
    return Object.assign({
      trigger: "axis", confine: true, backgroundColor: P.tooltipBg, borderWidth: 0, padding: [9, 12],
      textStyle: { color: P.tooltipText, fontSize: 12, lineHeight: 18 },
      axisPointer: { type: "shadow", shadowStyle: { color: isDark() ? "rgba(255,255,255,.045)" : "rgba(18,60,90,.05)" } }
    }, extra || {});
  };
  const legend = (extra) => {
    const P = pal();
    return Object.assign({
      top: 0, left: 0, itemWidth: 12, itemHeight: 8, itemGap: 14, icon: "roundRect",
      textStyle: { fontSize: 12, color: P.sub }
    }, extra || {});
  };
  const grid = (extra) => {
    const P = pal();
    return Object.assign({ left: 6, right: 10, top: 42, bottom: 4, containLabel: true }, extra || {});
  };
  const catAxis = (data, extra) => {
    const P = pal();
    return Object.assign({
      type: "category", data: data, axisLine: { lineStyle: { color: P.line } }, axisTick: { show: false },
      axisLabel: { color: P.sub, fontSize: 12 }
    }, extra || {});
  };
  const valAxis = (extra) => {
    const P = pal();
    return Object.assign({
      type: "value", splitLine: { lineStyle: { color: P.grid } }, axisLabel: { color: P.sub, fontSize: 11.5 },
      nameTextStyle: { color: P.sub, fontSize: 11 }, axisLine: { show: false }
    }, extra || {});
  };

  const draw = (id, option) => {
    const el = $(id);
    if (!el) return null;
    if (!window.echarts) {
      el.innerHTML = '<div class="chart-error">ECharts 未加载，请检查 static/vendor/echarts.min.js</div>';
      return null;
    }
    const P = pal();
    option.textStyle = Object.assign({ fontFamily: FONT }, option.textStyle || {});
    if (option.toolbox === undefined) option.toolbox = { show: false };
    if (state.charts[id]) {
      state.charts[id].setOption(option, true);
      return state.charts[id];
    }
    const inst = window.echarts.init(el, null, { renderer: "canvas" });
    inst.setOption(option);
    state.charts[id] = inst;
    return inst;
  };

  const gradient = (c1, c2) => new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: c1 }, { offset: 1, color: c2 }]);
  const hGradient = (c1, c2) => new window.echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: c1 }, { offset: 1, color: c2 }]);

  const spark = (values, color, w) => {
    const vs = values.map(num).filter((v) => v !== null);
    if (vs.length < 2) return "";
    const W = w || 92, H = 30, mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), span = (mx - mn) || 1;
    const pts = vs.map((v, i) => [((i / (vs.length - 1)) * W).toFixed(1), (H - 3 - ((v - mn) / span) * (H - 6)).toFixed(1)]);
    const line = pts.map((p) => p[0] + "," + p[1]).join(" ");
    const last = pts[pts.length - 1];
    return '<svg class="spark" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<polygon points="0,' + H + " " + line + " " + W + "," + H + '" fill="' + color + '" opacity=".10"/>' +
      '<polyline points="' + line + '" fill="none" stroke="' + color + '" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.5" fill="' + color + '"/></svg>';
  };

  /* 通用瀑布图：items = [{name, value, kind: 'start'|'delta'|'end'}]，value 为金额（已换算单位） */
  const waterfallOption = (items, opts) => {
    const P = pal();
    opts = opts || {};
    const unit = opts.unit || "";
    const names = [], base = [], bars = [], running = [];
    let acc = 0;
    items.forEach((it) => {
      names.push(it.name);
      if (it.kind === "start" || it.kind === "end") {
        base.push(0);
        bars.push({ value: it.value, itemStyle: { color: it.kind === "start" ? P.gray : P.blue, borderRadius: [4, 4, 0, 0] }, raw: it, run: it.value });
        acc = it.value;
      } else {
        const start = it.value >= 0 ? acc : acc + it.value;
        base.push(Math.min(acc, acc + it.value));
        const positive = it.value >= 0;
        bars.push({
          value: Math.abs(it.value),
          itemStyle: { color: positive ? (opts.upColor || P.up) : (opts.downColor || P.down), borderRadius: [3, 3, 0, 0] },
          raw: it, run: acc + it.value, start: start
        });
        acc += it.value;
      }
      running.push(acc);
    });
    return {
      tooltip: tooltip({
        trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: isDark() ? "rgba(255,255,255,.04)" : "rgba(18,60,90,.05)" } },
        formatter: (ps) => {
          const b = bars[ps[0].dataIndex], it = b.raw;
          const val = it.kind === "delta" ? (it.value > 0 ? "+" : "") + it.value.toFixed(2) : it.value.toFixed(2);
          return "<b>" + esc(it.name) + "</b><br/>" + (it.kind === "delta" ? "变动 " : "金额 ") + val + " " + unit +
            (it.kind === "delta" ? "<br/>累计 " + b.run.toFixed(2) + " " + unit : "") + (it.note ? "<br/><span style='opacity:.8'>" + esc(it.note) + "</span>" : "");
        }
      }),
      grid: grid({ top: 26, bottom: 6, left: 6, right: 10 }),
      xAxis: catAxis(names, { axisLabel: { color: P.sub, fontSize: 11.5, interval: 0, lineHeight: 15, formatter: (v) => v.length > 9 ? v.slice(0, 8) + "…" : v } }),
      yAxis: valAxis({ name: unit, nameTextStyle: { color: P.sub, fontSize: 11, padding: [0, 0, 0, 0] } }),
      series: [
        { type: "bar", stack: "wf", silent: true, itemStyle: { color: "transparent" }, emphasis: { disabled: true }, data: base, tooltip: { show: false } },
        {
          type: "bar", stack: "wf", barWidth: "46%", data: bars,
          label: {
            show: true, position: "top", fontSize: 11, fontWeight: 700, color: P.text,
            formatter: (p) => { const it = p.data.raw; return (it.kind === "delta" && it.value > 0 ? "+" : "") + it.value.toFixed(2); }
          }
        }
      ]
    };
  };

  /* 通用环形图 items: [{name, value, share, legend, tip}] */
  const donutOption = (items, centerTitle, centerSub, colors, opts) => {
    const P = pal();
    opts = opts || {};
    const map = {};
    items.forEach((it) => { map[it.name] = it; });
    return {
      color: colors && colors.length ? colors : [P.blue, P.teal, P.gold, P.orange, P.light, P.gray],
      tooltip: {
        trigger: "item", confine: true, backgroundColor: P.tooltipBg, borderWidth: 0, padding: [9, 12],
        textStyle: { color: P.tooltipText, fontSize: 12 },
        formatter: (p) => { const d = map[p.name]; return d.tip || (esc(p.name) + "<br/>" + d.value + " · " + d.share + "%"); }
      },
      legend: {
        orient: "vertical", right: opts.legendRight === undefined ? 6 : opts.legendRight, top: "middle", itemGap: 12,
        icon: "circle", itemWidth: 8, itemHeight: 8, textStyle: { fontSize: opts.legendFont || 12, color: P.text },
        formatter: (name) => { const d = map[name]; return d.legend || (name + "  " + d.value + " · " + d.share + "%"); }
      },
      title: {
        text: centerTitle, subtext: centerSub, left: opts.centerLeft || "29%", top: opts.centerTop || "37%", textAlign: "center",
        textStyle: { fontSize: opts.titleSize || 21, fontWeight: 800, color: P.navy, fontFamily: FONT },
        subtextStyle: { fontSize: 11.5, color: P.sub }
      },
      series: [{
        type: "pie", radius: ["45%", "67%"], center: [opts.centerX || "30%", "52%"],
        avoidLabelOverlap: true, label: { show: false }, labelLine: { show: false },
        itemStyle: { borderColor: isDark() ? "#111f2f" : "#ffffff", borderWidth: 3, borderRadius: 5 },
        emphasis: { scale: true, scaleSize: 6 },
        data: items.map((it) => ({ name: it.name, value: it.value }))
      }]
    };
  };

  /* ================= HTML 组件 ================= */
  /* 联动属性：传 go（目标视图）+ focus（目标区块选择器）+ goLabel（定位说明）即可整卡点击跳转 */
  const linkAttrs = (o) => o && o.go ? ' data-go="' + esc(o.go) + '"' + (o.focus ? ' data-focus="' + esc(o.focus) + '"' : "") + (o.goLabel ? ' data-go-label="' + esc(o.goLabel) + '"' : "") + ' role="button" tabindex="0"' : "";
  const kpi = (o) => {
    const badge = o.delta ? '<span class="kpi-delta ' + (o.deltaCls || "flat") + '">' + esc(o.delta) + "</span>" : "";
    const badge2 = o.delta2 ? '<span class="kpi-delta flat">' + esc(o.delta2) + "</span>" : "";
    return '<div class="kpi ' + (o.accent || "") + (o.go ? " is-link" : "") + '"' + linkAttrs(o) + ">" +
      '<div class="kpi-top"><span class="kpi-label">' + esc(o.label) + "</span>" + (o.spark || "") + "</div>" +
      '<div class="kpi-value">' + esc(o.value) + (o.unit ? '<span class="kpi-unit">' + esc(o.unit) + "</span>" : "") + "</div>" +
      ((badge || badge2) ? '<div class="kpi-row">' + badge + badge2 + "</div>" : "") +
      (o.sub ? '<div class="kpi-sub">' + o.sub + "</div>" : "") +
      (o.foot ? '<div class="kpi-foot">' + o.foot + "</div>" : "") +
      (o.go ? '<div class="kpi-go"><span>联动到：' + esc(o.goLabel || "关联分析") + "</span>" + icon("arrow") + "</div>" : "") + "</div>";
  };
  const strip = (k, v, unit, s, o) => '<div class="strip' + (o && o.go ? " is-link" : "") + '"' + linkAttrs(o) + '><div class="strip-k">' + esc(k) + '</div><div class="strip-v">' + esc(v) +
    (unit ? "<small>" + esc(unit) + "</small>" : "") + '</div><div class="strip-s">' + esc(s || "") +
    (o && o.go ? '<span class="strip-go">' + esc(o.goLabel || "查看") + icon("arrow") + "</span>" : "") + "</div></div>";
  const insight = (o) => '<div class="insight ' + (o.cls || "") + (o.go ? " is-link" : "") + '"' + linkAttrs(o) + '><div class="insight-head"><span class="insight-dot"></span><h4>' + esc(o.title) +
    '</h4>' + (o.tag ? '<span class="tag">' + esc(o.tag) + "</span>" : "") + (o.go ? '<span class="insight-go">' + esc(o.goLabel || "关联分析") + icon("arrow") + "</span>" : "") + '</div><p>' + o.text + "</p></div>";
  const chartCard = (o) => '<div class="card ' + (o.cls || "") + '"><div class="card-head"><div><h3>' + esc(o.title) + "</h3>" +
    (o.sub ? "<p>" + esc(o.sub) + "</p>" : "") + "</div>" + (o.right || "") + '</div><div class="chart" id="' + o.id + '" style="height:' + (o.height || 320) + 'px"></div>' +
    (o.note ? '<div class="chart-note">' + o.note + "</div>" : "") + "</div>";
  const sectionHead = (no, title, desc, right) => '<div class="sec-head"><div class="sec-title"><span class="sec-no">' + esc(no) + "</span><div><h2>" + esc(title) + "</h2>" +
    (desc ? "<p>" + desc + "</p>" : "") + "</div></div>" + (right ? '<div class="sec-right">' + right + "</div>" : "") + "</div>";

  /* 通用可排序表格：支持列名映射、数字识别、CSV 导出 */
  const renderTable = (mount, columns, rows, opts) => {
    const el = typeof mount === "string" ? $(mount) : mount;
    if (!el) return;
    opts = opts || {};
    const labels = opts.labels || {};
    const fmt = opts.formatter || {};
    const numeric = {};
    columns.forEach((c) => {
      numeric[c] = rows.some((r) => typeof r[columns.indexOf(c)] === "number");
      if (opts.align && opts.align[c]) numeric[c] = opts.align[c] === "num";
    });
    let sortCol = null, sortDir = 1, keyword = "";
    const wrap = document.createElement("div");
    wrap.className = "tbl";
    const bar = document.createElement("div");
    bar.className = "tbl-bar";
    const search = opts.search === false ? null : document.createElement("input");
    if (search) {
      search.className = "tbl-search";
      search.type = "search";
      search.placeholder = opts.searchPlaceholder || "筛选表格…";
      search.setAttribute("aria-label", "筛选表格");
      bar.appendChild(search);
      bar.appendChild(document.createElement("span"));
    } else {
      bar.appendChild(document.createElement("span"));
    }
    const meta = document.createElement("span");
    meta.className = "tbl-meta";
    bar.appendChild(meta);
    if (opts.csv !== false) {
      const btn = document.createElement("button");
      btn.className = "btn btn-ghost btn-xs";
      btn.innerHTML = icon("download") + "导出 CSV";
      btn.addEventListener("click", () => downloadCSV((opts.filename || "table") + ".csv", columns.map((c) => labels[c] || c), viewRows()));
      bar.appendChild(btn);
    }
    wrap.appendChild(bar);
    const box = document.createElement("div");
    box.className = "table-wrap";
    wrap.appendChild(box);
    el.innerHTML = "";
    el.appendChild(wrap);

    const idxOf = (c) => columns.indexOf(c);
    const viewRows = () => {
      let data = rows.slice();
      if (keyword) {
        const kw = keyword.toLowerCase();
        data = data.filter((r) => r.some((v) => String(v === null || v === undefined ? "" : v).toLowerCase().indexOf(kw) >= 0));
      }
      if (sortCol !== null) {
        const i = idxOf(sortCol);
        data.sort((a, b) => {
          const va = a[i], vb = b[i];
          if (va === vb) return 0;
          if (va === null || va === undefined) return 1;
          if (vb === null || vb === undefined) return -1;
          if (typeof va === "number" && typeof vb === "number") return (va - vb) * sortDir;
          return String(va).localeCompare(String(vb), "zh-Hans-CN") * sortDir;
        });
      }
      return data;
    };
    const paint = () => {
      const data = viewRows();
      meta.textContent = "共 " + data.length + " 行" + (opts.unitNote ? " · " + opts.unitNote : "");
      let h = '<table class="dt' + (opts.compact ? " dt-compact" : "") + '"><thead><tr>';
      columns.forEach((c) => {
        const active = sortCol === c;
        h += '<th class="' + (numeric[c] ? "num " : "") + (active ? "sorted" : "") + '" data-col="' + esc(c) + '">' + esc(labels[c] || c) +
          (active ? '<span class="sort-ic">' + (sortDir > 0 ? "▲" : "▼") + "</span>" : "") + "</th>";
      });
      h += "</tr></thead><tbody>";
      if (!data.length) {
        h += '<tr><td colspan="' + columns.length + '" class="empty">没有匹配的记录</td></tr>';
      }
      data.forEach((r) => {
        h += "<tr>";
        columns.forEach((c, i) => {
          const v = r[i];
          const fn = fmt[c];
          const cell = fn ? fn(v, r) : fmtCell(v);
          h += '<td class="' + (numeric[c] ? "num" : "") + (typeof v === "string" && v.length > 26 ? " wrap" : "") + '">' + cell + "</td>";
        });
        h += "</tr>";
      });
      h += "</tbody></table>";
      box.innerHTML = h;
      box.querySelectorAll("th").forEach((th) => {
        th.addEventListener("click", () => {
          const c = th.getAttribute("data-col");
          if (sortCol === c) sortDir = -sortDir; else { sortCol = c; sortDir = numeric[c] ? -1 : 1; }
          paint();
        });
      });
    };
    if (search) {
      search.addEventListener("input", () => { keyword = search.value.trim(); paint(); });
    }
    paint();
  };

  /* ================= 主题 / 外壳 / 交互 ================= */
  const applyTheme = (theme) => {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("dash-theme", theme); } catch (e) { /* ignore */ }
    const btn = $("btn-theme");
    if (btn) {
      btn.innerHTML = icon(theme === "dark" ? "sun" : "moon");
      btn.setAttribute("title", theme === "dark" ? "切换浅色模式" : "切换深色模式");
    }
  };

  const disposeCharts = () => {
    Object.keys(state.charts).forEach((k) => {
      try { state.charts[k].dispose(); } catch (e) { /* ignore */ }
    });
    state.charts = {};
    state.rendered = {};
  };

  const toggleTheme = () => {
    const cur = state.tab;
    disposeCharts();
    applyTheme(isDark() ? "light" : "dark");
    if (cur) activate(cur, true, { quiet: true, keepBanner: true });
  };

  const buildShell = () => {
    const nav = $("side-nav");
    let h = "";
    config.nav.forEach((group) => {
      h += '<div class="nav-group"><div class="nav-group-title">' + esc(group.group) + "</div>";
      group.items.forEach((it) => {
        h += '<button class="nav-item" data-tab="' + it.id + '" title="' + esc(it.hint || it.label) + '">' + icon(it.icon) +
          "<span>" + esc(it.label) + "</span>" + (it.badge ? '<em class="nav-badge">' + esc(it.badge) + "</em>" : "") + "</button>";
      });
      h += "</div>";
    });
    nav.innerHTML = h;

    const brandMark = $("brand-mark");
    if (brandMark) brandMark.textContent = config.mark;
    $("brand-title").textContent = config.title;
    $("brand-sub").textContent = config.subtitle;

    const foot = $("side-foot");
    if (foot) {
      foot.innerHTML = '<div class="side-foot-row">' +
        '<button class="side-btn" id="btn-print" title="打印当前页 / 另存为 PDF">' + icon("print") + "<span>打印 / 导出 PDF</span></button>" +
        (config.github ? '<a class="side-btn" href="' + config.github + '" target="_blank" rel="noopener" title="GitHub 仓库">' + icon("external") + "<span>GitHub 仓库</span></a>" : "") +
        (config.hub ? '<a class="side-btn" href="' + config.hub + '" target="_blank" rel="noopener" title="返回作品集主页">' + icon("arrow") + "<span>作品集主页</span></a>" : "") +
        "</div>" +
        '<div class="side-ver">' + esc(config.version || "") + "</div>";
      $("btn-print").addEventListener("click", () => window.print());
    }

    const topActions = $("top-actions");
    topActions.innerHTML =
      '<button class="cmd-btn" id="btn-cmd" title="命令面板（Ctrl + K）">' + icon("search") + '<span>搜索页面 / 指标 / SQL</span><kbd>Ctrl K</kbd></button>' +
      '<button class="icon-btn" id="btn-theme" title="切换主题"></button>' +
      (config.github ? '<a class="icon-btn" href="' + config.github + '" target="_blank" rel="noopener" title="GitHub 仓库">' + icon("external") + "</a>" : "");
    $("btn-cmd").addEventListener("click", openPalette);
    $("btn-theme").addEventListener("click", toggleTheme);

    const panels = $("app-main");
    let rail = "", p = "", prevGroup = null;
    const allItems = [];
    config.nav.forEach((g) => g.items.forEach((it) => allItems.push(Object.assign({ group: g.group }, it))));
    allItems.forEach((it, i) => {
      if (i > 0 && prevGroup !== null && it.group !== prevGroup) rail += '<span class="rail-sep" aria-hidden="true"></span>';
      prevGroup = it.group;
      rail += '<button type="button" class="rail-item" role="tab" data-rail="' + it.id + '" title="' + esc(it.hint || it.label) + '">' + icon(it.icon) + "<span>" + esc(it.label) + "</span></button>";
      p += '<section class="panel" id="panel-' + it.id + '"><div class="view" id="view-' + it.id + '"></div></section>';
    });
    panels.innerHTML = '<div class="view-rail-wrap"><div class="view-rail" id="view-rail" role="tablist" aria-label="视图快速切换">' + rail + "</div></div>" +
      '<div class="link-banner" id="link-banner" role="status" aria-live="polite"></div>' + p;

    nav.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => { activate(b.getAttribute("data-tab")); closeSidebar(); });
    });
    $("view-rail").addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest(".rail-item") : null;
      if (b) { activate(b.getAttribute("data-rail")); closeSidebar(); }
    });
    const mbtn = $("btn-menu");
    if (mbtn) mbtn.addEventListener("click", () => document.body.classList.toggle("side-open"));
    const mask = $("side-mask");
    if (mask) mask.addEventListener("click", closeSidebar);
  };
  const closeSidebar = () => document.body.classList.remove("side-open");

  const navItems = () => {
    const out = [];
    config.nav.forEach((g) => g.items.forEach((it) => out.push(Object.assign({ group: g.group }, it))));
    return out;
  };

  const activate = (id, force, opts) => {
    opts = opts || {};
    const items = navItems();
    const alias = (config.aliases || {})[id] || id;
    let tab = items.filter((t) => t.id === alias)[0];
    if (!tab) tab = items[0];
    const prev = state.tab;
    state.tab = tab.id;
    document.querySelectorAll(".nav-item").forEach((b) => {
      const on = b.getAttribute("data-tab") === tab.id;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    const el = $("view-" + tab.id);
    if (el) stagger(el);
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + tab.id));
    syncRail(tab.id);
    const crumb = $("crumb-current");
    if (crumb) crumb.textContent = tab.label;
    document.title = tab.label + " · " + config.title;
    if (prev !== tab.id) {
      try { history.replaceState(null, "", "?tab=" + tab.id + (window.location.hash || "")); } catch (e) { /* ignore */ }
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    let fresh = false;
    if (!state.rendered[tab.id] || force) {
      try {
        config.views[tab.id](el, D);
        state.rendered[tab.id] = true;
        appendLinks(el, tab.id);
        stagger(el);
        fresh = true;
      } catch (err) {
        el.innerHTML = '<div class="card err-card"><b>页面渲染出错：</b>' + esc(err && err.message ? err.message : err) + "</div>";
        console.error(err);
      }
    }
    if (!opts.quiet && fresh) countUp(el);
    if (opts.from) showLinkBanner(opts.from, opts.label || tab.label);
    else if (!opts.keepBanner) hideLinkBanner();
    if (opts.focus) focusTarget(opts.focus, tab.id);
    setTimeout(() => resizeCharts(), 70);
    setTimeout(() => resizeCharts(), 380);
  };

  /* ================= 联动与交互（v3.1） ================= */
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const syncRail = (id) => {
    const rail = $("view-rail");
    if (!rail) return;
    rail.querySelectorAll(".rail-item").forEach((b) => {
      const on = b.getAttribute("data-rail") === id;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      if (on && b.scrollIntoView) {
        try { b.scrollIntoView({ inline: "center", block: "nearest", behavior: reduceMotion() ? "auto" : "smooth" }); } catch (e) { /* ignore */ }
      }
    });
  };

  const showLinkBanner = (fromId, label) => {
    const el = $("link-banner");
    if (!el) return;
    const items = navItems();
    const from = items.filter((t) => t.id === fromId)[0];
    const to = items.filter((t) => t.id === state.tab)[0] || { label: state.tab };
    el.innerHTML = '<span class="lb-ic">' + icon("link") + '</span><span class="lb-txt">已从 <b>「' + esc(from ? from.label : fromId) + "」</b> 联动到 <b>「" + esc(to.label) + "」</b>" +
      (label ? " · 已定位：<b>" + esc(label) + "</b>" : "") + "</span>" +
      '<span class="lb-act">' + (from ? '<button type="button" class="lb-btn" data-lb-back="' + esc(fromId) + '" data-go-label="返回上一视图">返回 ' + esc(from.label) + icon("arrow") + "</button>" : "") +
      '<button type="button" class="lb-btn lb-close" data-lb-close="1" title="关闭联动提示" aria-label="关闭联动提示">' + icon("close") + "</button></span>";
    el.classList.add("show");
    el.querySelectorAll("[data-lb-back]").forEach((b) => b.addEventListener("click", () => activate(b.getAttribute("data-lb-back"))));
    el.querySelectorAll("[data-lb-close]").forEach((b) => b.addEventListener("click", hideLinkBanner));
  };
  const hideLinkBanner = () => { const el = $("link-banner"); if (el) { el.classList.remove("show"); el.innerHTML = ""; } };

  const focusTarget = (sel, tabId) => {
    if (!sel) return;
    const panel = $("panel-" + tabId);
    if (!panel) return;
    let node = null;
    try { node = panel.querySelector(sel); } catch (e) { node = null; }
    if (!node) return;
    setTimeout(() => {
      try { node.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }); } catch (e) { node.scrollIntoView(); }
      node.classList.remove("focus-flash");
      void node.offsetWidth;
      node.classList.add("focus-flash");
      setTimeout(() => node.classList.remove("focus-flash"), 3000);
    }, 150);
  };

  /* 每个视图底部自动追加「关联视图」，由 config.links[视图] 配置 */
  const appendLinks = (el, tabId) => {
    const links = (config.links || {})[tabId];
    if (!links || !links.length) return;
    const items = navItems();
    el.insertAdjacentHTML("beforeend",
      '<section class="view-links" aria-label="关联视图">' +
        '<div class="vl-head"><span class="vl-kicker">' + icon("link") + '继续追问 · 联动其他板块</span><h3>这一页看完了，下一步可以点开这些板块</h3></div>' +
        '<div class="vl-grid">' + links.map((lk) => {
          const t = items.filter((x) => x.id === lk.to)[0] || { label: lk.to, group: "视图" };
          return '<button type="button" class="view-link" data-go="' + esc(lk.to) + '"' + (lk.focus ? ' data-focus="' + esc(lk.focus) + '"' : "") + ' data-go-label="' + esc(lk.label || lk.why || t.label) + '">' +
            '<span class="vl-top"><em class="vl-group">' + esc(lk.group || t.group || "视图") + "</em>" + icon("arrow") + "</span>" +
            '<b class="vl-to">' + esc(t.label) + "</b>" +
            '<span class="vl-why">' + esc(lk.why || "") + "</span></button>";
        }).join("") + "</div></section>");
  };

  /* 子区块依次入场：给 .view 的直接子元素排入场序号 */
  const stagger = (el) => {
    if (!el) return;
    Array.prototype.forEach.call(el.children, (ch, i) => { ch.style.setProperty("--i", Math.min(i, 12)); });
  };

  /* 数字滚动（KPI / 指标条）：首次渲染时从 0 滚到目标值 */
  const countUp = (el) => {
    if (!el || !window.requestAnimationFrame || reduceMotion()) return;
    el.querySelectorAll(".kpi-value, .strip-v").forEach((node) => {
      if (node.getAttribute("data-cu") === "1") return;
      const tn = Array.prototype.filter.call(node.childNodes, (n) => n.nodeType === 3 && /\d/.test(n.nodeValue || ""))[0];
      if (!tn) return;
      const raw = tn.nodeValue;
      const m = raw.match(/-?[\d,]+(?:\.\d+)?/);
      if (!m) return;
      const txt = m[0], target = parseFloat(txt.replace(/,/g, ""));
      if (!isFinite(target) || Math.abs(target) < 1) return;
      const dec = (txt.split(".")[1] || "").length, comma = txt.indexOf(",") >= 0;
      const pre = raw.slice(0, m.index), post = raw.slice(m.index + txt.length);
      const fmt = (v) => { let x = v.toFixed(dec); if (comma) x = Number(x).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }); return pre + x + post; };
      node.setAttribute("data-cu", "1");
      const t0 = performance.now(), dur = 640;
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        tn.nodeValue = fmt(target * e);
        if (p < 1) requestAnimationFrame(tick); else tn.nodeValue = raw;
      };
      tn.nodeValue = fmt(0);
      requestAnimationFrame(tick);
    });
  };

  /* 全局点击联动（所有 [data-go] 元素）与键盘可达性 */
  const onGlobalClick = (e) => {
    const goEl = e.target.closest ? e.target.closest("[data-go]") : null;
    if (!goEl) return;
    const tab = goEl.getAttribute("data-go");
    const alias = (config.aliases || {})[tab] || tab;
    if (!config.views[alias] && !(config.views || {})[alias]) return;
    e.preventDefault();
    activate(tab, false, { focus: goEl.getAttribute("data-focus"), label: goEl.getAttribute("data-go-label"), from: state.tab });
  };
  const onGlobalKey = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const t = e.target;
    if (!t || !t.closest) return;
    const goEl = t.closest("[data-go][role='button'], .view-link");
    if (goEl && goEl === t) { e.preventDefault(); goEl.click(); }
  };
  /* 点击水波纹：给按钮类元素一个按下的触点反馈 */
  const RIP_SEL = ".btn,.hero-btn,.link-btn,.rail-item,.kpi.is-link,.strip.is-link,.insight.is-link,.view-link,.icon-btn,.cmd-btn,.side-btn,.palette-item,.chip,.alert[data-go],.verdict[data-go],.sql-copy,.sql-toggle,.sql-csv,.lb-btn,.hero-chip[data-go]";
  const onRipple = (e) => {
    if (e.button !== 0 || reduceMotion()) return;
    const host = e.target.closest ? e.target.closest(RIP_SEL) : null;
    if (!host || host.disabled) return;
    host.classList.add("rip");
    const r = host.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 1.08;
    const sp = document.createElement("span");
    sp.className = "ripple";
    sp.style.width = sp.style.height = size + "px";
    sp.style.left = (e.clientX - r.left - size / 2) + "px";
    sp.style.top = (e.clientY - r.top - size / 2) + "px";
    host.appendChild(sp);
    setTimeout(() => { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 660);
  };

  const resizeCharts = () => {
    Object.keys(state.charts).forEach((k) => {
      const inst = state.charts[k];
      const dom = inst.getDom();
      if (dom && dom.offsetParent !== null) { try { inst.resize(); } catch (e) { /* ignore */ } }
    });
  };

  /* ================= 命令面板 ================= */
  let paletteOpen = false, paletteItems = [], paletteIdx = 0;
  const openPalette = () => {
    const ov = $("palette");
    if (!ov) return;
    ov.classList.add("open");
    paletteOpen = true;
    const input = $("palette-input");
    input.value = "";
    renderPalette("");
    setTimeout(() => input.focus(), 30);
  };
  const closePalette = () => {
    const ov = $("palette");
    if (!ov) return;
    ov.classList.remove("open");
    paletteOpen = false;
  };
  const renderPalette = (kw) => {
    const q = kw.trim().toLowerCase();
    const items = [];
    navItems().forEach((t) => {
      if (!q || (t.label + " " + (t.hint || "") + " " + t.group).toLowerCase().indexOf(q) >= 0) {
        items.push({ kind: "页面", label: t.label, desc: t.group + (t.hint ? " · " + t.hint : ""), act: () => activate(t.id) });
      }
    });
    (config.metrics || []).forEach((m) => {
      if (!q || (m.name + " " + m.formula + " " + (m.dim || "")).toLowerCase().indexOf(q) >= 0) {
        items.push({ kind: "指标", label: m.name, desc: m.formula, act: () => { activate("workbench"); setTimeout(() => { const s = $("dict-search"); if (s) { s.value = m.name; s.dispatchEvent(new Event("input")); s.scrollIntoView({ block: "center" }); } }, 80); } });
      }
    });
    Object.keys(state.q).forEach((id) => {
      if (id === "source_ledger") return;
      const x = state.q[id];
      if (!q || (x.id + " " + x.title + " " + x.desc).toLowerCase().indexOf(q) >= 0) {
        items.push({ kind: "SQL", label: "SQL · " + x.title, desc: x.desc, act: () => { activate("workbench"); setTimeout(() => { const s = $("sql-search"); if (s) { s.value = x.id; s.dispatchEvent(new Event("input")); s.scrollIntoView({ block: "start" }); } }, 80); } });
      }
    });
    if (!q) {
      items.push({ kind: "操作", label: "切换浅色 / 深色主题", desc: "Theme", act: toggleTheme });
      items.push({ kind: "操作", label: "打印当前页 / 另存为 PDF", desc: "Print", act: () => window.print() });
    }
    paletteItems = items.slice(0, 40);
    paletteIdx = 0;
    paintPalette();
  };
  const paintPalette = () => {
    const box = $("palette-list");
    if (!paletteItems.length) {
      box.innerHTML = '<div class="palette-empty">没有匹配的页面、指标或 SQL</div>';
      return;
    }
    box.innerHTML = paletteItems.map((it, i) => '<button class="palette-item' + (i === paletteIdx ? " active" : "") + '" data-i="' + i + '">' +
      '<span class="palette-kind k-' + it.kind + '">' + esc(it.kind) + '</span><span class="palette-main"><b>' + esc(it.label) + "</b><small>" + esc(it.desc || "") + "</small></span>" +
      '<span class="palette-enter">↵</span></button>').join("");
    box.querySelectorAll(".palette-item").forEach((b) => {
      b.addEventListener("click", () => { const it = paletteItems[Number(b.getAttribute("data-i"))]; closePalette(); if (it) it.act(); });
    });
  };
  const paletteKey = (e) => {
    if (!paletteOpen) return;
    if (e.key === "Escape") { closePalette(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); paletteIdx = Math.min(paletteIdx + 1, paletteItems.length - 1); paintPalette(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); paletteIdx = Math.max(paletteIdx - 1, 0); paintPalette(); }
    else if (e.key === "Enter") { e.preventDefault(); const it = paletteItems[paletteIdx]; closePalette(); if (it) it.act(); }
  };

  /* ================= 数据加载与启动 ================= */
  const D = {
    get state() { return state; },
    get config() { return config; },
    pal, isDark, esc, num, f0, f1, f2, pct, signed, deltaCls, fmtCell, icon, objs, one,
    tooltip, legend, grid, catAxis, valAxis, draw, gradient, hGradient, spark,
    waterfallOption, donutOption, kpi, strip, insight, chartCard, sectionHead,
    renderTable, downloadCSV, copyText, toast, go: (id, opts) => activate(id, false, opts), toggleTheme
  };
  window.Dash = D;
  const renderDataMeta = () => {
    const st = state.data.meta.stats || {};
    const el = $("meta-statement");
    if (el) el.textContent = state.data.meta.statement || "";
    const stat = $("side-stats");
    if (stat) {
      stat.innerHTML = '<div><b>' + (st.sql_business || 0) + "</b><span>业务 SQL</span></div>" +
        '<div><b>' + (st.reconcile_passed || 0) + "/" + (st.reconcile_total || 0) + "</b><span>勾稽通过</span></div>" +
        '<div><b>' + (st.tables || 0) + "</b><span>数据表</span></div>";
    }
    const foot = $("foot-meta");
    if (foot) {
      foot.textContent = (config.footerTech || "") + " · " + (st.sql_total || 0) + " 条 SQL（" + (st.sql_business || 0) + " 业务 + 1 溯源）· " +
        (st.reconcile_total || 0) + " 项勾稽校验 · 数据表 " + (st.tables || 0) + " 张 · 数据整理截至 " + (state.data.meta.retrieved_at || "") + " · 仅用于学习型作品演示";
    }
    const period = $("side-period");
    if (period) period.textContent = "数据更新 " + (state.data.generated_at || "");
  };

  const boot = (cfg) => {
    config = cfg;
    let saved = "light";
    try { saved = localStorage.getItem("dash-theme") || "light"; } catch (e) { /* ignore */ }
    const urlTheme = new URLSearchParams(window.location.search).get("theme");
    if (urlTheme === "dark" || urlTheme === "light") saved = urlTheme;
    applyTheme(saved === "dark" ? "dark" : "light");
    buildShell();
    // 命令面板骨架
    const ov = document.createElement("div");
    ov.id = "palette";
    ov.className = "palette-ov";
    ov.innerHTML = '<div class="palette" role="dialog" aria-modal="true" aria-label="命令面板"><div class="palette-top">' + icon("search") +
      '<input id="palette-input" type="text" placeholder="搜索页面、指标、SQL 题目或操作…" autocomplete="off" spellcheck="false"/><kbd>ESC</kbd></div><div class="palette-list" id="palette-list"></div>' +
      '<div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => { if (e.target === ov) closePalette(); });
    $("palette-input").addEventListener("input", (e) => renderPalette(e.target.value));
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); if (paletteOpen) closePalette(); else openPalette(); }
      else paletteKey(e);
    });
    let rtm = null;
    window.addEventListener("resize", () => { clearTimeout(rtm); rtm = setTimeout(resizeCharts, 140); });
    document.addEventListener("click", onGlobalClick);
    document.addEventListener("keydown", onGlobalKey);
    document.addEventListener("pointerdown", onRipple);

    const dataUrl = config.dataUrl || "data/site_data.json";
    fetch(dataUrl, { cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status + "（" + dataUrl + "）");
      return r.json();
    }).then((data) => {
      state.data = data;
      state.meta = data.meta || {};
      state.reconcile = data.reconcile || { total: 0, passed: 0, checks: [] };
      state.tables = data.tables || [];
      state.q = {};
      (data.queries || []).forEach((qq) => { state.q[qq.id] = qq; });
      renderDataMeta();
      const sp = new URLSearchParams(window.location.search);
      const wanted = sp.get("tab") || config.defaultTab || navItems()[0].id;
      activate(wanted, false, sp.get("focus") ? { focus: "#" + sp.get("focus").replace(/^#/, "") } : null);
      if (window.location.hash) {
        const anchor = document.getElementById(window.location.hash.slice(1));
        if (anchor) setTimeout(() => anchor.scrollIntoView(), 260);
      }
    }).catch((err) => {
      $("app-main").innerHTML = '<div class="card err-card" style="margin:24px auto;max-width:720px"><b>数据加载失败：</b>' + esc(err && err.message ? err.message : err) +
        '<br/><span>本地请通过 <code>python app.py</code> 或 <code>python -m http.server</code> 访问；静态站点请确认 <code>data/site_data.json</code> 已生成。</span></div>';
    });
  };

  window.DashCore = { boot };
})();
