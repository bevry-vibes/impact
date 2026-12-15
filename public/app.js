// Landing page interactions: live metrics, interactive inline SVG graphs, theme switching, and copy buttons.

const SITE_ORIGIN = "https://impact.bevry.me";
const state = { theme: "auto" };
const jsonCache = new Map();

function formatNumber(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatCurrencyCents(cents) {
  const value = Math.round(Number(cents) || 0);
  const dollars = Math.floor(Math.abs(value) / 100);
  const remainder = Math.abs(value) % 100;
  const sign = value < 0 ? "-" : "";
  return remainder === 0 ? `${sign}$${formatNumber(dollars)}` : `${sign}$${formatNumber(dollars)}.${String(remainder).padStart(2, "0")}`;
}

function formatPanelValue(value, type) {
  return type === "currency" ? formatCurrencyCents(value) : formatNumber(value);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

const PANEL_SERIES = {
  npm: {
    packages: ["packages", "count", "number"],
    monthly: ["monthlyDownloads", "downloads", "number"],
    allTime: ["allTimeDownloads", "downloads", "number"],
  },
  repo: {
    repositories: ["repositories", "count", "number"],
    stars: ["stars", "stars", "number"],
    contributors: ["contributors", "contributors", "number"],
    commits: ["commitsByBalupton", "count", "number"],
    issues: ["issuesByBalupton", "count", "number"],
  },
  sponsors: {
    activeSponsors: ["activeSponsors", "count", "number"],
    monthlySponsorship: ["monthlySponsorship", "cents", "currency"],
    totalSponsorship: ["totalSponsorship", "cents", "currency"],
  },
  discourse: {
    topics: ["topics", "count", "number"],
    posts: ["posts", "count", "number"],
    views: ["views", "count", "number"],
  },
};

function panelConfig(scope, panelId) {
  const kind = scope.startsWith("npm/") ? "npm" : scope.startsWith("repos/") ? "repo" : scope.startsWith("sponsors") ? "sponsors" : "discourse";
  return PANEL_SERIES[kind]?.[panelId] || null;
}

async function loadSummary() {
  try {
    const response = await fetch("/v1/index.json");
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const bevry = data.metrics.npm.bevryme;
    const balupton = data.metrics.npm.balupton;
    const creations = data.metrics.repos["bevry-creations"];
    const contributions = data.metrics.repos["balupton-contributions"];
    const sponsors = data.metrics.sponsors;
    const opencollective = data.metrics.sponsorsBySource?.opencollective;
    const discourse = data.metrics.discourse;
    setText("summary-bevryme-packages", formatNumber(bevry.packageCount));
    setText("summary-bevryme-monthly", formatNumber(bevry.monthlyDownloads));
    setText("summary-bevryme-alltime", formatNumber(bevry.allTimeDownloads));
    setText("summary-balupton-packages", formatNumber(balupton.packageCount));
    setText("summary-balupton-monthly", formatNumber(balupton.monthlyDownloads));
    setText("summary-balupton-alltime", formatNumber(balupton.allTimeDownloads));
    setText("summary-bevry-creations-repos", formatNumber(creations.repositories));
    setText("summary-bevry-creations-stars", formatNumber(creations.stars));
    setText("summary-bevry-creations-contributors", formatNumber(creations.contributors));
    setText("summary-balupton-contributions-repos", formatNumber(contributions.repositories));
    setText("summary-balupton-contributions-commits", formatNumber(contributions.commitsByBalupton));
    setText("summary-balupton-contributions-issues", formatNumber(contributions.issuesByBalupton));
    if (sponsors) {
      setText("summary-sponsors-monthly", formatCurrencyCents(sponsors.monthlySponsorshipCents));
      setText("summary-sponsors-active", formatNumber(sponsors.activeSponsors));
      setText("summary-sponsors-total", formatCurrencyCents(sponsors.totalSponsorshipCents));
    }
    if (opencollective) {
      setText("summary-opencollective-total", formatCurrencyCents(opencollective.totalSponsorshipCents));
      setText("summary-opencollective-active", formatNumber(opencollective.activeSponsors));
      setText("summary-opencollective-monthly", formatCurrencyCents(opencollective.monthlySponsorshipCents));
    }
    if (discourse) {
      setText("summary-discourse-topics", formatNumber(discourse.topics));
      setText("summary-discourse-posts", formatNumber(discourse.posts));
      setText("summary-discourse-views", formatNumber(discourse.views));
    }
    const sourceList = document.getElementById("sponsor-sources-list");
    if (sourceList && data.metrics.sponsorSources) {
      sourceList.innerHTML = Object.entries(data.metrics.sponsorSources)
        .map(([, source]) => {
          const status = source.status === "available" ? "available" : source.status === "unavailable" ? "unavailable" : "no revenue history API";
          const detail = source.note || source.error || "";
          const extras = [];
          if (source.patrons != null) extras.push(`${source.patrons} patrons`);
          if (source.windows?.last30Days) extras.push(`${formatCurrencyCents(source.windows.last30Days.totalCents)} last 30d`);
          if (source.windows?.last365Days) extras.push(`${formatCurrencyCents(source.windows.last365Days.totalCents)} last 365d`);
          if (source.error) extras.push(source.error);
          const extra = extras.length ? ` · ${extras.join(" · ")}` : "";
          return `<li><strong>${escapeHtml(source.label)}</strong> (${escapeHtml(source.account || "link")}) — ${escapeHtml(status)}${escapeHtml(extra)}. ${escapeHtml(detail)}</li>`;
        })
        .join("");
    }
    const updated = new Date(data.generatedAt);
    const dateLabel = Number.isNaN(updated.getTime())
      ? data.generatedAt
      : updated.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const through = bevry.downloadsThrough
      ? new Date(`${bevry.downloadsThrough}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
      : "latest complete month";
    setText("data-updated", `Data updated ${dateLabel} · downloads through ${through}`);
  } catch (error) {
    setText("data-updated", "Summary unavailable. Open /v1/index.json for raw data.");
  }
}

async function loadJson(path) {
  if (!jsonCache.has(path)) {
    jsonCache.set(
      path,
      fetch(path).then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
        return response.json();
      }),
    );
  }
  return jsonCache.get(path);
}

const SVG_NS = "http://www.w3.org/2000/svg";

function attachChartInteraction(container, chart, scope, data) {
  const panelId = chart.dataset.panel;
  const config = panelConfig(scope, panelId);
  if (!config) return;
  const [seriesKey, valueKey, valueType] = config;
  const series = data.series?.[seriesKey];
  if (!Array.isArray(series) || series.length === 0) return;
  const values = series.map((point) => Number(point[valueKey]) || 0);
  const labels = series.map((point) => String(point.year));
  const n = values.length;
  const plot = {
    x: Number(chart.dataset.plotX),
    y: Number(chart.dataset.plotY),
    width: Number(chart.dataset.plotWidth),
    height: Number(chart.dataset.plotHeight),
  };
  const hitbox = chart.querySelector(".chart-hitbox");
  if (!hitbox) return;
  const timeLabels = [...chart.querySelectorAll(".time-label")];
  const edgeLabel = timeLabels[0];
  const labelY = edgeLabel ? Number(edgeLabel.getAttribute("y")) : plot.y + plot.height + 17;
  const labelClass = edgeLabel ? edgeLabel.getAttribute("class").replace(/\btime-label\b/, "").trim() : "sans";
  const labelSize = edgeLabel ? edgeLabel.getAttribute("font-size") || "11" : "11";
  const metricValue = container.querySelector(`.metric-value[data-panel="${panelId}"]`);
  const originalValueText = metricValue ? metricValue.textContent : null;

  const hoverGroup = document.createElementNS(SVG_NS, "g");
  hoverGroup.setAttribute("class", "chart-hover");
  hoverGroup.setAttribute("pointer-events", "none");
  hoverGroup.style.display = "none";
  const hoverLine = document.createElementNS(SVG_NS, "line");
  hoverLine.setAttribute("stroke", "var(--muted)");
  hoverLine.setAttribute("stroke-width", "1");
  hoverLine.setAttribute("stroke-dasharray", "3 2");
  const hoverDot = document.createElementNS(SVG_NS, "circle");
  hoverDot.setAttribute("r", "4");
  hoverDot.setAttribute("fill", "var(--surface)");
  hoverDot.setAttribute("stroke", "var(--text)");
  hoverDot.setAttribute("stroke-width", "2");
  const hoverLabel = document.createElementNS(SVG_NS, "text");
  hoverLabel.setAttribute("class", `${labelClass} hover-time-label`.trim());
  hoverLabel.setAttribute("font-size", labelSize);
  hoverLabel.setAttribute("font-weight", "700");
  hoverLabel.setAttribute("fill", "var(--text)");
  hoverLabel.setAttribute("text-anchor", "middle");
  hoverLabel.setAttribute("y", String(labelY));
  hoverGroup.append(hoverLine, hoverDot, hoverLabel);
  chart.appendChild(hoverGroup);

  let currentIndex = n - 1;
  let maxValue = Math.max(...values, 1);
  function show(index) {
    currentIndex = Math.max(0, Math.min(n - 1, index));
    const fraction = n <= 1 ? 0.5 : currentIndex / (n - 1);
    const x = plot.x + fraction * plot.width;
    const value = values[currentIndex];
    const y = plot.y + plot.height - Math.max(0, Math.min(1, value / maxValue)) * plot.height;
    hoverLine.setAttribute("x1", x.toFixed(2));
    hoverLine.setAttribute("x2", x.toFixed(2));
    hoverLine.setAttribute("y1", plot.y.toFixed(2));
    hoverLine.setAttribute("y2", (plot.y + plot.height).toFixed(2));
    hoverDot.setAttribute("cx", x.toFixed(2));
    hoverDot.setAttribute("cy", y.toFixed(2));
    hoverLabel.setAttribute("x", x.toFixed(2));
    hoverLabel.textContent = labels[currentIndex];
    hoverGroup.style.display = "";
    for (const label of timeLabels) label.style.opacity = "0";
    if (metricValue) metricValue.textContent = formatPanelValue(value, valueType);
  }
  function clear() {
    hoverGroup.style.display = "none";
    for (const label of timeLabels) label.style.opacity = "";
    if (metricValue && originalValueText != null) metricValue.textContent = originalValueText;
    currentIndex = n - 1;
  }
  function indexFromPointer(event) {
    const rect = hitbox.getBoundingClientRect();
    if (!rect.width) return currentIndex;
    const fraction = (event.clientX - rect.left) / rect.width;
    return Math.round(Math.max(0, Math.min(1, fraction)) * (n - 1));
  }
  hitbox.setAttribute("tabindex", "0");
  hitbox.setAttribute("role", "img");
  hitbox.setAttribute("aria-label", `Time series from ${labels[0]} to ${labels[n - 1]}. Hover or use left and right arrow keys to inspect values.`);
  hitbox.addEventListener("pointermove", (event) => show(indexFromPointer(event)));
  hitbox.addEventListener("pointerdown", (event) => {
    hitbox.focus({ preventScroll: true });
    show(indexFromPointer(event));
  });
  hitbox.addEventListener("pointerleave", () => {
    if (document.activeElement !== hitbox) clear();
  });
  hitbox.addEventListener("focus", () => show(currentIndex));
  hitbox.addEventListener("blur", () => clear());
  hitbox.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      show(currentIndex - 1);
      event.preventDefault();
    } else if (event.key === "ArrowRight") {
      show(currentIndex + 1);
      event.preventDefault();
    } else if (event.key === "Home") {
      show(0);
      event.preventDefault();
    } else if (event.key === "End") {
      show(n - 1);
      event.preventDefault();
    } else if (event.key === "Escape") {
      clear();
      hitbox.blur();
    }
  });
}

function attachChartInteractions(container, scope, data) {
  for (const chart of container.querySelectorAll(".chart")) attachChartInteraction(container, chart, scope, data);
}

async function loadPreview(container) {
  const { scope, design, json } = container.dataset;
  const sequence = String(Number(container.dataset.sequence || 0) + 1);
  container.dataset.sequence = sequence;
  const parameters = new URLSearchParams({ design, theme: state.theme });
  const url = `/v1/${scope}.svg?${parameters.toString()}`;
  try {
    const [svgResponse, data] = await Promise.all([fetch(url), loadJson(json)]);
    if (!svgResponse.ok) throw new Error(`HTTP ${svgResponse.status} for ${url}`);
    const svgText = await svgResponse.text();
    if (container.dataset.sequence !== sequence) return;
    container.innerHTML = svgText;
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("Preview did not include an SVG");
    svg.classList.add("banner-svg");
    svg.setAttribute("width", "100%");
    attachChartInteractions(container, scope, data);
  } catch (error) {
    console.warn(`Interactive preview failed for ${scope}: ${error?.message || error}`);
  }
}

function updatePreviews() {
  for (const container of document.querySelectorAll(".preview[data-scope]")) loadPreview(container);
  for (const button of document.querySelectorAll("[data-theme-choice]")) {
    button.classList.toggle("is-active", button.dataset.themeChoice === state.theme);
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === state.theme));
  }
}

function updateSnippets() {
  for (const card of document.querySelectorAll(".banner-card")) {
    const code = card.querySelector(".snippet code");
    const preview = card.querySelector(".preview[data-scope]");
    if (!code || !preview) continue;
    const { scope, design } = preview.dataset;
    const theme = state.theme;
    if (theme === "auto") {
      code.textContent = `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="${SITE_ORIGIN}/v1/${scope}.svg?design=${design}&theme=dark">\n  <img alt="Impact statistics" src="${SITE_ORIGIN}/v1/${scope}.svg?design=${design}&theme=light">\n</picture>`;
    } else {
      code.textContent = `<img alt="Impact statistics" src="${SITE_ORIGIN}/v1/${scope}.svg?design=${design}&theme=${theme}">`;
    }
  }
}

document.addEventListener("click", async (event) => {
  const themeButton = event.target.closest("[data-theme-choice]");
  if (themeButton) {
    state.theme = themeButton.dataset.themeChoice;
    updatePreviews();
    updateSnippets();
    return;
  }
  const copyButton = event.target.closest("[data-copy]");
  if (copyButton) {
    const code = copyButton.parentElement.querySelector("code");
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      copyButton.textContent = "Copied";
    } catch {
      copyButton.textContent = "Select and copy";
    }
    setTimeout(() => {
      copyButton.textContent = "Copy";
    }, 1600);
  }
});

updateSnippets();
loadSummary();
updatePreviews();
