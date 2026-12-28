// Shared helpers for the public impact overview and record pages. Data comes from window.IMPACT_MOCKUP.
(function () {
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (cents) => {
    const v = Number(cents) || 0;
    return "$" + (v / 100).toLocaleString("en-US", { minimumFractionDigits: v % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  };
  const num = (value) => new Intl.NumberFormat("en-US").format(Math.round(Number(value) || 0));
  const siteData = (site) => {
    const all = window.IMPACT_MOCKUP;
    return {
      site: all.sites[site] || all.sites.balupton,
      hero: all.hero[site] || all.hero.balupton,
      ecosystems: all.ecosystems.filter((eco) => eco.sites.includes(site)).map((eco) => {
        const override = eco.siteOverrides?.[site];
        return override ? { ...eco, ...override } : eco;
      }),
      all,
    };
  };
  function sparkline(points, options = {}) {
    const width = options.width || 180;
    const height = options.height || 42;
    const color = options.color || "currentColor";
    const values = (points || []).map((p) => Number(p.value) || 0);
    if (!values.length) return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true"><line x1="2" y1="${height - 4}" x2="${width - 2}" y2="${height - 4}" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="3 3"/></svg>`;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = values.length > 1 ? (width - 6) / (values.length - 1) : 0;
    const coords = values.map((value, index) => [3 + index * step, height - 5 - ((value - min) / span) * (height - 12)]);
    const path = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    const area = `${path} L${(coords.at(-1)[0]).toFixed(1)} ${height - 2} L${coords[0][0].toFixed(1)} ${height - 2} Z`;
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" preserveAspectRatio="none" role="img" aria-label="${esc(options.label || "Trend")}"><path d="${area}" fill="${color}" fill-opacity=".10"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${coords.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="${color}"><title>${esc(points[i].label)}: ${options.format ? esc(options.format(points[i].value)) : num(points[i].value)}</title></circle>`).join("")}</svg>`;
  }
  function barChart(points, options = {}) {
    const width = options.width || 560;
    const height = options.height || 190;
    const color = options.color || "currentColor";
    const values = (points || []).map((p) => Number(p.value) || 0);
    if (!values.length) return `<p class="mock-empty">No chart series recorded.</p>`;
    const max = Math.max(...values, 1);
    const gap = 8;
    const left = 8;
    const bottom = 30;
    const top = 12;
    const barWidth = Math.max(8, (width - left - 8 - gap * Math.max(0, values.length - 1)) / values.length);
    return `<svg class="mock-bar-chart" viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="${esc(options.label || "Bar chart")}">${points.map((p, i) => {
      const value = Number(p.value) || 0;
      const barHeight = Math.max(2, ((value / max) * (height - top - bottom)));
      const x = left + i * (barWidth + gap);
      const y = height - bottom - barHeight;
      return `<g><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="4" fill="${color}" fill-opacity="${options.opacity || ".82"}"><title>${esc(p.label)}: ${options.format ? esc(options.format(value)) : options.money ? money(value) : num(value)}</title></rect><text x="${(x + barWidth / 2).toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity=".65">${esc(String(p.label).slice(0, 8))}</text></g>`;
    }).join("")}</svg>`;
  }
  function lineChart(points, options = {}) {
    const width = options.width || 560;
    const height = options.height || 190;
    const color = options.color || "currentColor";
    const values = (points || []).map((p) => Number(p.value) || 0);
    if (!values.length) return `<p class="mock-empty">No chart series recorded.</p>`;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const left = 12;
    const right = 12;
    const top = 16;
    const bottom = 28;
    const step = values.length > 1 ? (width - left - right) / (values.length - 1) : 0;
    const coords = values.map((value, i) => [left + i * step, height - bottom - ((value - min) / span) * (height - top - bottom)]);
    const path = coords.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    return `<svg class="mock-line-chart" viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="${esc(options.label || "Line chart")}">${[0.25, 0.5, 0.75].map((p) => `<line x1="${left}" y1="${(top + (height - top - bottom) * p).toFixed(1)}" x2="${width - right}" y2="${(top + (height - top - bottom) * p).toFixed(1)}" stroke="currentColor" stroke-opacity=".08"/>`).join("")}<path d="${path}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${coords.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${color}"><title>${esc(points[i].label)}: ${options.format ? esc(options.format(points[i].value)) : num(points[i].value)}</title></circle>`).join("")}${coords.map(([x, y], i) => i % Math.max(1, Math.ceil(points.length / 6)) === 0 || i === points.length - 1 ? `<text x="${x.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity=".6">${esc(points[i].label)}</text>` : "").join("")}</svg>`;
  }
  window.MockupCommon = { esc, money, num, siteData, sparkline, barChart, lineChart };
})();
