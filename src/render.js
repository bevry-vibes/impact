// SVG banner renderer for all impact scopes, designs, and themes.

import { BANNER_WIDTH, findDesign } from "./config.js";
import { escapeXml, fitFontSize } from "./format.js";
import { themeCss } from "./palettes.js";
import { chartGeometry } from "./series.js";

const FONT_CSS = [
  ".sans{font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",\"Noto Sans\",Helvetica,Arial,sans-serif}",
  ".serif{font-family:Georgia,\"Times New Roman\",serif}",
  ".mono{font-family:ui-monospace,SFMono-Regular,\"SF Mono\",Menlo,Consolas,\"Liberation Mono\",monospace}",
  "text{font-kerning:normal;pointer-events:none}",
].join("");

function esc(value) {
  return escapeXml(value);
}

function areaGradients(accents) {
  return accents
    .map(
      (accent) =>
        `<linearGradient id="area-${accent}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:var(--accent-${accent});stop-opacity:0.34"/><stop offset="100%" style="stop-color:var(--accent-${accent});stop-opacity:0.02"/></linearGradient>`,
    )
    .join("");
}

// Timeline markers: start and end years are always centred on the graph edges and
// carry the strongest emphasis. Intermediate 10-year and 5-year labels are added
// only when their centred text box has enough room and spacing.
function buildTimelineMarkers(points, box = { x: 0, width: 0 }, style = {}) {
  if (!points.length) return [];
  const first = Number(points[0].label);
  const last = Number(points[points.length - 1].label);
  if (!Number.isFinite(first) || !Number.isFinite(last)) return [];
  if (first === last) {
    return [{ year: String(first), fraction: 0.5, kind: "single", emphasis: "edge", labeled: true }];
  }
  const markers = [];
  for (let year = first; year <= last; year += 1) {
    const kind = year % 10 === 0 ? "ten" : year % 5 === 0 ? "five" : "year";
    markers.push({
      year: String(year),
      fraction: (year - first) / (last - first),
      kind,
      emphasis: kind === "year" ? "minor" : "intermediate",
      labeled: false,
    });
  }
  const startMarker = markers[0];
  const endMarker = markers[markers.length - 1];
  startMarker.emphasis = "edge";
  startMarker.labeled = true;
  endMarker.emphasis = "edge";
  endMarker.labeled = true;

  const width = Number(box?.width) || 0;
  const fontSize = Number(style?.tickSize) || 10;
  const labelWidth = (marker) => String(marker.year).length * fontSize * 0.62;
  const gap = Math.max(8, fontSize * 0.8);
  const placed = [];
  if (width > 0) {
    placed.push({ left: -labelWidth(startMarker) / 2, right: labelWidth(startMarker) / 2 });
    placed.push({ left: width - labelWidth(endMarker) / 2, right: width + labelWidth(endMarker) / 2 });
  }
  const canPlace = (marker) => {
    if (width <= 0) return false;
    const center = marker.fraction * width;
    const widthOfLabel = labelWidth(marker);
    const left = center - widthOfLabel / 2;
    const right = center + widthOfLabel / 2;
    for (const rect of placed) {
      if (left < rect.right + gap && right + gap > rect.left) return false;
    }
    placed.push({ left, right });
    return true;
  };
  const candidates = markers
    .filter((marker) => marker.kind === "ten" || marker.kind === "five")
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "ten" ? -1 : 1;
      return a.fraction - b.fraction;
    });
  for (const marker of candidates) {
    if (canPlace(marker)) marker.labeled = true;
  }
  return markers;
}

function renderLeftLegend(plot, style) {
  const topY = plot.y;
  const midY = plot.y + plot.height / 2;
  const bottomY = plot.y + plot.height;
  const offset = style.legendSize * 0.32;
  const gridLines = [
    `<line x1="${plot.x.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${topY.toFixed(1)}" stroke="var(--grid)" stroke-width="1"/>`,
    `<line x1="${plot.x.toFixed(1)}" y1="${midY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${midY.toFixed(1)}" stroke="var(--grid)" stroke-width="1"/>`,
  ];
  if (style.baselineGrid) {
    gridLines.push(
      `<line x1="${plot.x.toFixed(1)}" y1="${bottomY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${bottomY.toFixed(1)}" stroke="var(--rule)" stroke-width="1"/>`,
    );
  }
  const labels = [
    { y: topY + offset, text: "100%" },
    { y: midY + offset, text: "50%" },
  ]
    .map(
      (label) =>
        `<text x="${(plot.x - 6).toFixed(1)}" y="${label.y.toFixed(1)}" class="${style.legendClass}" font-size="${style.legendSize}" fill="var(--faint)" text-anchor="end">${label.text}</text>`,
    )
    .join("");
  return gridLines.join("") + labels;
}

function renderTimelineGuides(markers, box) {
  return markers
    .filter((marker) => (marker.kind === "five" || marker.kind === "ten") && marker.emphasis !== "edge")
    .map((marker) => {
      const x = box.x + marker.fraction * box.width;
      const ten = marker.kind === "ten";
      return `<line x1="${x.toFixed(1)}" y1="${box.y}" x2="${x.toFixed(1)}" y2="${(box.y + box.height).toFixed(1)}" stroke="${ten ? "var(--rule)" : "var(--grid)"}" stroke-width="1"${ten ? "" : ' stroke-dasharray="2 3"'}/>`;
    })
    .join("");
}

function renderTimelineAxis(markers, box, { offset, size, className }) {
  const baseline = box.y + box.height;
  const ticks = markers
    .map((marker) => {
      const x = box.x + marker.fraction * box.width;
      const edge = marker.emphasis === "edge";
      const length = edge ? 8.5 : marker.kind === "ten" ? 6.5 : marker.kind === "five" ? 5.5 : 3.5;
      const color = edge ? "var(--text)" : marker.kind === "ten" ? "var(--muted)" : "var(--faint)";
      const opacity = edge ? "0.9" : marker.kind === "year" ? "0.65" : "0.9";
      const strokeWidth = edge ? "1.5" : marker.kind === "ten" ? "1.2" : "1";
      return `<line x1="${x.toFixed(1)}" y1="${baseline.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(baseline + length).toFixed(1)}" stroke="${color}" stroke-width="${strokeWidth}" stroke-opacity="${opacity}" stroke-linecap="round"/>`;
    })
    .join("");
  const labels = markers
    .filter((marker) => marker.labeled)
    .map((marker) => {
      const x = box.x + marker.fraction * box.width;
      const edge = marker.emphasis === "edge";
      const ten = marker.kind === "ten";
      const fontSize = edge ? size + 0.5 : ten ? Math.max(8.5, size - 0.5) : Math.max(8.5, size - 1);
      const fill = edge ? "var(--text)" : ten ? "var(--muted)" : "var(--faint)";
      const weight = edge ? ' font-weight="700"' : ten ? ' font-weight="600"' : "";
      return `<text x="${x.toFixed(1)}" y="${(baseline + offset).toFixed(1)}" class="${className} time-label" font-size="${fontSize}"${weight} fill="${fill}" text-anchor="middle">${esc(marker.year)}</text>`;
    })
    .join("");
  return ticks + labels;
}

function renderBars(points, box, accent) {
  const values = points.map((point) => point.value);
  if (!values.length) return "";
  const max = Math.max(...values, 1);
  const n = values.length;
  const slot = box.width / n;
  const barWidth = Math.max(2.5, Math.min(11, slot * 0.58));
  const baseline = box.y + box.height;
  return values
    .map((value, index) => {
      if (value <= 0) return "";
      const height = Math.max(1.2, (value / max) * box.height);
      const x = box.x + slot * index + (slot - barWidth) / 2;
      const y = baseline - height;
      const radius = Math.min(2.6, barWidth / 2, height);
      const opacity = index === n - 1 ? "1" : "0.82";
      return `<path d="M${x.toFixed(2)} ${baseline.toFixed(2)} L${x.toFixed(2)} ${(y + radius).toFixed(2)} Q${x.toFixed(2)} ${y.toFixed(2)} ${(x + radius).toFixed(2)} ${y.toFixed(2)} L${(x + barWidth - radius).toFixed(2)} ${y.toFixed(2)} Q${(x + barWidth).toFixed(2)} ${y.toFixed(2)} ${(x + barWidth).toFixed(2)} ${(y + radius).toFixed(2)} L${(x + barWidth).toFixed(2)} ${baseline.toFixed(2)} Z" fill="var(--accent-${accent})" fill-opacity="${opacity}"/>`;
    })
    .join("");
}

function renderArea(points, box, accent, { lineWidth, dotRadius, dotFill, areaFill }) {
  const geometry = chartGeometry(points.map((point) => point.value), box, { headroom: 0 });
  if (!geometry) return "";
  const area = areaFill ? `fill="${areaFill}" fill-opacity="0.10"` : `fill="url(#area-${accent})"`;
  return `<path d="${geometry.area}" ${area}/><path d="${geometry.line}" fill="none" stroke="var(--accent-${accent})" stroke-width="${lineWidth}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${geometry.last[0].toFixed(2)}" cy="${geometry.last[1].toFixed(2)}" r="${dotRadius}" fill="${dotFill}" stroke="var(--accent-${accent})" stroke-width="${Math.max(2, lineWidth)}"/>`;
}

function renderPanelChart(panel, box, style) {
  if (!panel.points.length) return "";
  const gutter = style.legendGutter ?? 32;
  const plot = { x: box.x + gutter, y: box.y, width: box.width - gutter, height: box.height };
  const markers = buildTimelineMarkers(panel.points, plot, style);
  const common = {
    lineWidth: style.lineWidth,
    dotRadius: style.dotRadius,
    dotFill: style.dotFill,
    areaFill: style.areaFill,
  };
  let chart = renderLeftLegend(plot, style);
  chart += renderTimelineGuides(markers, plot);
  if (panel.chart === "bars") chart += renderBars(panel.points, plot, panel.accent);
  else chart += renderArea(panel.points, plot, panel.accent, common);
  chart += renderTimelineAxis(markers, plot, {
    offset: style.tickOffset,
    size: style.tickSize,
    className: style.tickClass,
  });
  chart += `<rect class="chart-hitbox" x="${plot.x.toFixed(2)}" y="${plot.y.toFixed(2)}" width="${plot.width.toFixed(2)}" height="${plot.height.toFixed(2)}" fill="transparent" pointer-events="all"/>`;
  return `<g class="chart" data-panel="${esc(panel.id)}" data-plot-x="${plot.x.toFixed(2)}" data-plot-y="${plot.y.toFixed(2)}" data-plot-width="${plot.width.toFixed(2)}" data-plot-height="${plot.height.toFixed(2)}">${chart}</g>`;
}

function avatarDefs(model, x, y, size, radius, clipId, options = {}) {
  const base = `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}"/></clipPath><rect x="${x - 0.5}" y="${y - 0.5}" width="${size + 1}" height="${size + 1}" rx="${radius + 0.5}" fill="var(--surface)" stroke="var(--avatar-ring)" stroke-width="1"/>`;
  if (model.avatar) return base;
  const end = options.solid ? "var(--accent-a)" : "var(--accent-b)";
  return `${base}<linearGradient id="monogram" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" style="stop-color:var(--accent-a)"/><stop offset="100%" style="stop-color:${end}"/></linearGradient>`;
}

function avatarMarkup(model, x, y, size, radius, clipId) {
  if (model.avatar) {
    return `<image href="${model.avatar}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
  }
  const fontSize = Math.round(size * 0.52);
  const cx = (x + size / 2).toFixed(2);
  const baseline = (y + size / 2 + fontSize * 0.36).toFixed(2);
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="url(#monogram)"/><text x="${cx}" y="${baseline}" text-anchor="middle" class="sans" font-size="${fontSize}" font-weight="700" fill="#FFFFFF">${esc(model.monogram || model.name.slice(0, 1))}</text>`;
}

function renderAurora(model, height) {
  const defs = `
    <clipPath id="frame-clip"><rect width="1200" height="${height}" rx="24"/></clipPath>
    ${avatarDefs(model, 28, 24, 46, 14, "avatar-clip")}
    <radialGradient id="glow-a" cx="50%" cy="50%" r="50%"><stop offset="0%" style="stop-color:var(--glow-a);stop-opacity:var(--glow-a-opacity)"/><stop offset="100%" style="stop-color:var(--glow-a);stop-opacity:0"/></radialGradient>
    <radialGradient id="glow-b" cx="50%" cy="50%" r="50%"><stop offset="0%" style="stop-color:var(--glow-b);stop-opacity:var(--glow-b-opacity)"/><stop offset="100%" style="stop-color:var(--glow-b);stop-opacity:0"/></radialGradient>
    ${areaGradients(["a", "b", "c"])}
  `;
  const cardGap = 16;
  const cardWidth = (BANNER_WIDTH - 48 - cardGap * 2) / 3;
  const cardY = 92;
  const cardHeight = 204;
  const cards = model.panels
    .map((panel, index) => {
      const x = 24 + index * (cardWidth + cardGap);
      const valueSize = fitFontSize(panel.value, cardWidth - 40, 44, { factor: 0.6, min: 24 });
      const chartBox = { x: x + 20, y: cardY + 128, width: cardWidth - 40, height: 52 };
      const chart = renderPanelChart(panel, chartBox, {
        lineWidth: 2.5,
        dotRadius: 4,
        dotFill: "var(--surface)",
        tickOffset: 17,
        tickSize: 11,
        tickClass: "sans",
        legendGutter: 34,
        legendSize: 9,
        legendClass: "sans",
      });
      return `
        <rect x="${x.toFixed(2)}" y="${cardY}" width="${cardWidth.toFixed(2)}" height="${cardHeight}" rx="18" fill="var(--surface)" stroke="var(--surface-stroke)" stroke-width="1"/>
        <circle cx="${(x + 26).toFixed(2)}" cy="${cardY + 27}" r="4" fill="var(--accent-${panel.accent})"/>
        <text x="${(x + 36).toFixed(2)}" y="${cardY + 31}" class="sans" font-size="12.5" font-weight="700" letter-spacing="1.4" fill="var(--muted)">${esc(panel.label)}</text>
        <text x="${(x + 20).toFixed(2)}" y="${cardY + 86}" class="sans metric-value" data-panel="${esc(panel.id)}" font-size="${valueSize}" font-weight="700" fill="var(--text)">${esc(panel.value)}</text>
        <text x="${(x + 20).toFixed(2)}" y="${cardY + 112}" class="sans" font-size="13" fill="var(--muted)">${esc(panel.caption)}</text>
        ${chart}
      `;
    })
    .join("");
  return {
    defs,
    body: `
      <g clip-path="url(#frame-clip)">
        <rect width="1200" height="${height}" fill="var(--bg)"/>
        <circle cx="130" cy="0" r="420" fill="url(#glow-a)"/>
        <circle cx="1080" cy="${height}" r="460" fill="url(#glow-b)"/>
      </g>
      <rect x="0.5" y="0.5" width="1199" height="${height - 1}" rx="23.5" fill="none" stroke="var(--frame)" stroke-width="1"/>
      ${avatarMarkup(model, 28, 24, 46, 14, "avatar-clip")}
      <text x="88" y="46" class="sans" font-size="22" font-weight="700" fill="var(--text)">${esc(model.name)}</text>
      <text x="88" y="68" class="sans" font-size="13.5" fill="var(--muted)">${esc(model.subtitle)}</text>
      <text x="1172" y="44" class="sans" font-size="13" fill="var(--muted)" text-anchor="end">${esc(model.metaRight[0])}</text>
      <text x="1172" y="66" class="sans" font-size="12.5" fill="var(--faint)" text-anchor="end">${esc(model.metaRight[1])}</text>
      ${cards}
    `,
  };
}

function renderLedger(model, height) {
  const defs = `
    ${avatarDefs(model, 36, 32, 44, 12, "avatar-clip", { solid: true })}
  `;
  const dividerX = 330;
  const colWidth = (1200 - dividerX - 24) / 3;
  const description = model.descriptionLines
    .map(
      (line, index) =>
        `<text x="36" y="${178 + index * 19}" class="sans" font-size="13" fill="var(--muted)">${esc(line)}</text>`,
    )
    .join("");
  const meta = model.ledgerMeta
    .map(
      (line, index) =>
        `<text x="36" y="${262 + index * 18}" class="sans" font-size="11.5" fill="var(--faint)">${esc(line)}</text>`,
    )
    .join("");
  const columns = model.panels
    .map((panel, index) => {
      const colX = dividerX + index * colWidth;
      const contentX = colX + 24;
      const contentWidth = colWidth - 46;
      const valueSize = fitFontSize(panel.value, contentWidth, 42, { factor: 0.56, min: 22 });
      const chartBox = { x: contentX, y: 142, width: contentWidth, height: 96 };
      const chart = renderPanelChart(panel, chartBox, {
        lineWidth: 2.2,
        dotRadius: 3.5,
        dotFill: "var(--bg)",
        areaFill: `var(--accent-${panel.accent})`,
        baselineGrid: true,
        tickOffset: 20,
        tickSize: 10.5,
        tickClass: "mono",
        legendGutter: 36,
        legendSize: 8.5,
        legendClass: "mono",
      });
      const divider = index > 0 ? `<line x1="${colX.toFixed(1)}" y1="28" x2="${colX.toFixed(1)}" y2="292" stroke="var(--rule)" stroke-width="1"/>` : "";
      return `
        ${divider}
        <text x="${contentX}" y="48" class="sans" font-size="11" font-weight="700" letter-spacing="1.7" fill="var(--muted)">${esc(panel.label)}</text>
        <text x="${(colX + colWidth - 22).toFixed(1)}" y="48" class="mono" font-size="10.5" fill="var(--faint)" text-anchor="end">0${index + 1}</text>
        <text x="${contentX}" y="100" class="serif metric-value" data-panel="${esc(panel.id)}" font-size="${valueSize}" font-weight="700" fill="var(--text)">${esc(panel.value)}</text>
        <text x="${contentX}" y="124" class="sans" font-size="12" fill="var(--muted)">${esc(panel.caption)}</text>
        ${chart}
      `;
    })
    .join("");
  return {
    defs,
    body: `
      <rect x="0.75" y="0.75" width="1198.5" height="${height - 1.5}" rx="16" fill="var(--bg)" stroke="var(--frame)" stroke-width="1.5"/>
      ${avatarMarkup(model, 36, 32, 44, 12, "avatar-clip")}
      <text x="36" y="108" class="sans" font-size="11" font-weight="700" letter-spacing="2" fill="var(--accent-a)">${esc(model.kicker)}</text>
      <text x="36" y="148" class="serif" font-size="${fitFontSize(model.name, 266, 32, { factor: 0.66, min: 18 })}" font-weight="700" fill="var(--text)">${esc(model.name)}</text>
      ${description}
      ${meta}
      <line x1="${dividerX}" y1="28" x2="${dividerX}" y2="292" stroke="var(--rule)" stroke-width="1"/>
      ${columns}
    `,
  };
}

function renderCompact(model, height) {
  const defs = `
    ${avatarDefs(model, 24, 26, 40, 12, "avatar-clip")}
    <clipPath id="frame-clip"><rect width="1200" height="${height}" rx="16"/></clipPath>
    <linearGradient id="accent-bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" style="stop-color:var(--accent-a)"/><stop offset="50%" style="stop-color:var(--accent-b)"/><stop offset="100%" style="stop-color:var(--accent-c)"/></linearGradient>
    ${areaGradients(["a", "b", "c"])}
  `;
  const brandWidth = 296;
  const metricsX = 316;
  const colWidth = (1200 - metricsX - 20) / 3;
  const columns = model.panels
    .map((panel, index) => {
      const colX = metricsX + index * colWidth;
      const contentX = colX + 16;
      const contentWidth = colWidth - 32;
      const valueSize = fitFontSize(panel.value, contentWidth, 36, { factor: 0.6, min: 20 });
      const chartBox = { x: contentX, y: 112, width: contentWidth, height: 36 };
      const chart = renderPanelChart(panel, chartBox, {
        lineWidth: 2,
        dotRadius: 3,
        dotFill: "var(--bg)",
        tickOffset: 21,
        tickSize: 10,
        tickClass: "mono",
        legendGutter: 30,
        legendSize: 8,
        legendClass: "mono",
      });
      const divider = index > 0 ? `<line x1="${colX.toFixed(1)}" y1="26" x2="${colX.toFixed(1)}" y2="${height - 26}" stroke="var(--rule)" stroke-width="1"/>` : "";
      return `
        ${divider}
        <text x="${contentX}" y="42" class="mono" font-size="11" font-weight="600" letter-spacing="1.3" fill="var(--muted)">${esc(panel.label)}</text>
        <text x="${contentX}" y="82" class="sans metric-value" data-panel="${esc(panel.id)}" font-size="${valueSize}" font-weight="700" fill="var(--text)">${esc(panel.value)}</text>
        <text x="${contentX}" y="101" class="sans" font-size="12" fill="var(--muted)">${esc(panel.caption)}</text>
        ${chart}
      `;
    })
    .join("");
  return {
    defs,
    body: `
      <g clip-path="url(#frame-clip)">
        <rect width="1200" height="${height}" fill="var(--bg)"/>
        <rect x="0" y="0" width="1200" height="3" fill="url(#accent-bar)"/>
      </g>
      <rect x="0.75" y="0.75" width="1198.5" height="${height - 1.5}" rx="15.25" fill="none" stroke="var(--frame)" stroke-width="1.5"/>
      ${avatarMarkup(model, 24, 26, 40, 12, "avatar-clip")}
      <text x="76" y="47" class="sans" font-size="${fitFontSize(model.name, 210, 20.5, { factor: 0.58, min: 14 })}" font-weight="700" fill="var(--text)">${esc(model.name)}</text>
      <text x="76" y="67" class="sans" font-size="12.5" fill="var(--muted)">${esc(model.compactSubtitle)}</text>
      <text x="76" y="86" class="sans" font-size="11" fill="var(--faint)">${esc(model.metaRight[0])}</text>
      <line x1="${brandWidth}" y1="26" x2="${brandWidth}" y2="${height - 26}" stroke="var(--rule)" stroke-width="1"/>
      ${columns}
    `,
  };
}

export function renderBanner(model, options = {}) {
  if (!model) return null;
  const design = findDesign(options.design ?? "aurora");
  const theme = options.theme ?? "auto";
  if (!design) throw new Error(`Unknown design: ${options.design}`);
  if (!["auto", "light", "dark"].includes(theme)) throw new Error(`Unknown theme: ${theme}`);
  const height = design.height;
  let rendered;
  if (design.id === "aurora") rendered = renderAurora(model, height);
  else if (design.id === "ledger") rendered = renderLedger(model, height);
  else rendered = renderCompact(model, height);
  const style = `${themeCss(design.id, theme)}${FONT_CSS}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}" viewBox="0 0 1200 ${height}" role="img" aria-labelledby="banner-title banner-desc"><title id="banner-title">${esc(model.ariaTitle)}</title><desc id="banner-desc">${esc(model.ariaDescription)}</desc><style>${style}</style><defs>${rendered.defs}</defs>${rendered.body}</svg>`;
}

export { renderArea, renderBars, buildTimelineMarkers };
