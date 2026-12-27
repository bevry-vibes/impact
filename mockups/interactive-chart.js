(function () {
  const { esc, num } = window.MockupCommon || { esc: (v) => String(v ?? ""), num: (v) => String(v ?? "") };
  if (!document.getElementById("interactive-chart-style")) {
    const style = document.createElement("style");
    style.id = "interactive-chart-style";
    style.textContent = `
      .ic-root { position:relative; outline:none; }
      .ic-root:focus-visible { box-shadow:0 0 0 2px color-mix(in srgb, currentColor 35%, transparent); border-radius:8px; }
      .ic-root svg { display:block; width:100%; height:auto; overflow:visible; }
      .ic-root .ic-overlay { cursor:crosshair; }
      .ic-tooltip { position:absolute; z-index:3; pointer-events:none; opacity:0; transition:opacity .12s ease; background:#1e2a24; color:#fffdf8; border-radius:10px; padding:7px 9px; min-width:110px; max-width:220px; box-shadow:0 10px 28px rgba(0,0,0,.18); font:11px/1.35 ui-sans-serif,system-ui,sans-serif; }
      .ic-root.ic-has-active .ic-tooltip { opacity:1; }
      .ic-tooltip .ic-tip-label { color:rgba(255,253,248,.68); font-size:9.5px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; }
      .ic-tooltip .ic-tip-value { font:600 17px/1.1 Georgia,serif; margin-top:2px; }
      .ic-tooltip .ic-tip-metric { color:rgba(255,253,248,.72); font-size:9.5px; margin-top:1px; }
    `;
    document.head.appendChild(style);
  }
  function compact(value) {
    const n = Number(value) || 0;
    if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B";
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
    return String(Math.round(n));
  }
  function render(container, points, options = {}) {
    if (!container) return null;
    points = (points || []).map((point) => ({ ...point, value: Number(point.value) || 0 }));
    const width = options.width || 600;
    const height = options.height || 190;
    const margin = { top: 18, right: 16, bottom: 30, left: 52 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;
    const color = options.color || "#1f6b4f";
    const type = options.type || (points.length > 9 ? "line" : "bar");
    const format = options.format || num;
    const axisFormat = options.formatAxis || compact;
    const values = points.map((p) => p.value);
    const maxValue = Math.max(...values, 1);
    const minValue = 0;
    const valueSpan = maxValue - minValue || 1;
    const step = points.length > 1 ? plotW / (points.length - 1) : 0;
    const barSlot = points.length ? plotW / points.length : plotW;
    const barW = Math.max(8, barSlot * 0.62);
    const xCenter = (i) => type === "bar" ? margin.left + i * barSlot + barSlot / 2 : margin.left + i * step;
    const yOf = (value) => margin.top + plotH - ((value - minValue) / valueSpan) * plotH;
    const aria = options.label || "Metric chart";

    if (!points.length) {
      container.innerHTML = '<p class="note" style="color:var(--muted);font-size:12px">No public yearly series recorded for this metric yet.</p>';
      return null;
    }

    const grid = [0, 0.5, 1].map((ratio) => {
      const y = margin.top + plotH - ratio * plotH;
      return `<line x1="${margin.left}" y1="${y.toFixed(1)}" x2="${width - margin.right}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity=".10"/><text x="${margin.left - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="currentColor" fill-opacity=".55">${esc(axisFormat(ratio * maxValue))}</text>`;
    }).join("");
    const maxLabels = options.maxLabels || 7;
    const labelStep = Math.max(1, Math.ceil(points.length / maxLabels));
    const xLabels = points.map((p, i) => {
      if (i % labelStep !== 0 && i !== points.length - 1) return "";
      const anchor = i === 0 ? "start" : i === points.length - 1 ? "end" : "middle";
      const x = type === "bar" ? xCenter(i) : xCenter(i);
      return `<text x="${x.toFixed(1)}" y="${height - 8}" text-anchor="${anchor}" font-size="9.5" fill="currentColor" fill-opacity=".55">${esc(String(p.label).slice(0, 10))}</text>`;
    }).join("");

    let seriesMarkup = "";
    if (type === "line") {
      const coords = points.map((p, i) => [xCenter(i), yOf(p.value)]);
      const path = coords.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
      const area = `${path} L${coords[coords.length - 1][0].toFixed(1)} ${(margin.top + plotH).toFixed(1)} L${coords[0][0].toFixed(1)} ${(margin.top + plotH).toFixed(1)} Z`;
      seriesMarkup = `<path d="${area}" fill="${color}" fill-opacity=".09"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${coords.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${color}" data-dot="${i}"/>`).join("")}`;
    } else {
      seriesMarkup = points.map((p, i) => {
        const x = xCenter(i) - barW / 2;
        const y = yOf(p.value);
        const h = Math.max(2, margin.top + plotH - y);
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3.5" fill="${color}" fill-opacity=".78" data-bar="${i}"/>`;
      }).join("");
    }

    container.classList.add("ic-root");
    container.tabIndex = 0;
    container.setAttribute("role", "img");
    container.setAttribute("aria-label", aria);
    container.innerHTML = `<div class="ic-tooltip" aria-hidden="true"></div><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(aria)}">${grid}${seriesMarkup}${xLabels}<line class="ic-guide-v" x1="0" y1="${margin.top}" x2="0" y2="${margin.top + plotH}" stroke="currentColor" stroke-opacity=".38" stroke-dasharray="3 3" stroke-width="1" style="display:none"/><line class="ic-guide-h" x1="${margin.left}" y1="0" x2="${width - margin.right}" y2="0" stroke="currentColor" stroke-opacity=".28" stroke-dasharray="3 3" stroke-width="1" style="display:none"/><circle class="ic-active-dot" cx="0" cy="0" r="5" fill="${color}" stroke="#fffdf8" stroke-width="2.2" style="display:none"/><rect class="ic-overlay" x="${margin.left}" y="${margin.top}" width="${plotW}" height="${plotH}" fill="transparent"/></svg>`;
    const svg = container.querySelector("svg");
    const tooltip = container.querySelector(".ic-tooltip");
    const guideV = container.querySelector(".ic-guide-v");
    const guideH = container.querySelector(".ic-guide-h");
    const activeDot = container.querySelector(".ic-active-dot");
    const bars = [...container.querySelectorAll("[data-bar]")];
    const dots = [...container.querySelectorAll("[data-dot]")];
    let activeIndex = -1;
    let linkedController = options.controller || null;

    function setTooltip(point, i) {
      tooltip.innerHTML = `<div class="ic-tip-label">${esc(point.label)}</div><div class="ic-tip-value">${esc(format(point.value))}</div><div class="ic-tip-metric">${esc(options.label || "")}</div>`;
      const x = xCenter(i);
      const y = yOf(point.value);
      tooltip.style.left = ((x / width) * 100).toFixed(2) + "%";
      tooltip.style.top = ((y / height) * 100).toFixed(2) + "%";
      tooltip.style.transform = i > points.length / 2 ? "translate(calc(-100% - 12px), -115%)" : "translate(12px, -115%)";
    }
    function activate(i, silent) {
      if (i < 0 || i >= points.length) { clear(silent); return; }
      activeIndex = i;
      const point = points[i];
      const x = xCenter(i);
      const y = yOf(point.value);
      guideV.setAttribute("x1", x.toFixed(1));
      guideV.setAttribute("x2", x.toFixed(1));
      guideV.style.display = "";
      guideH.setAttribute("y1", y.toFixed(1));
      guideH.setAttribute("y2", y.toFixed(1));
      guideH.style.display = "";
      activeDot.setAttribute("cx", x.toFixed(1));
      activeDot.setAttribute("cy", y.toFixed(1));
      activeDot.style.display = "";
      bars.forEach((bar, idx) => { bar.setAttribute("fill-opacity", idx === i ? "1" : ".45"); });
      dots.forEach((dot, idx) => { dot.setAttribute("r", idx === i ? "4.6" : "3"); dot.setAttribute("fill-opacity", idx === i ? "1" : ".55"); });
      setTooltip(point, i);
      container.classList.add("ic-has-active");
      if (!silent) {
        if (typeof options.onHover === "function") options.onHover(point, i, api);
      }
    }
    function clear(silent) {
      activeIndex = -1;
      guideV.style.display = "none";
      guideH.style.display = "none";
      activeDot.style.display = "none";
      bars.forEach((bar) => bar.setAttribute("fill-opacity", ".78"));
      dots.forEach((dot) => { dot.setAttribute("r", "3"); dot.setAttribute("fill-opacity", "1"); });
      container.classList.remove("ic-has-active");
      if (!silent && typeof options.onLeave === "function") options.onLeave(api);
    }
    function indexFromEvent(event) {
      const rect = svg.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * width;
      let best = 0;
      let bestDist = Infinity;
      points.forEach((_, i) => {
        const dist = Math.abs(xCenter(i) - x);
        if (dist < bestDist) { bestDist = dist; best = i; }
      });
      return best;
    }
    const overlay = container.querySelector(".ic-overlay");
    overlay.addEventListener("pointermove", (event) => activate(indexFromEvent(event)));
    container.addEventListener("pointerleave", () => clear());
    container.addEventListener("focus", () => { if (activeIndex < 0) activate(options.initialIndex ?? points.length - 1); });
    container.addEventListener("blur", () => clear());
    container.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); activate(Math.max(0, activeIndex < 0 ? points.length - 1 : activeIndex - 1)); }
      else if (event.key === "ArrowRight") { event.preventDefault(); activate(Math.min(points.length - 1, activeIndex < 0 ? 0 : activeIndex + 1)); }
      else if (event.key === "Escape") clear();
    });
    const api = {
      points,
      activate: (i) => activate(i, true),
      clear: () => clear(true),
      activateByLabel: (label) => { const i = points.findIndex((p) => String(p.label) === String(label)); if (i >= 0) activate(i, true); else clear(true); },
      getActive: () => (activeIndex >= 0 ? points[activeIndex] : null),
    };
    return api;
  }
  window.InteractiveChart = { render };
})();
