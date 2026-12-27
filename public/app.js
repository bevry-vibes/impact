// Landing page and owner preview interactions for impact.
// Public page: live metrics, funding options, sponsor lists, social reach, and interactive inline SVG banners.
// Owner preview: design/theme gallery generated after server-side bevry-auth gating.

const SITE_ORIGIN = "https://impact.bevry.me";
const ASSET_VERSION = "20261228m";
const state = { theme: "auto" };
const jsonCache = new Map();

function formatNumber(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatCompact(value) {
  const number = Number(value) || 0;
  const abs = Math.abs(number);
  if (abs >= 1_000_000_000_000) return `${trimZero((number / 1_000_000_000_000).toFixed(1))}T`;
  if (abs >= 1_000_000_000) return `${trimZero((number / 1_000_000_000).toFixed(1))}B`;
  if (abs >= 1_000_000) return `${trimZero((number / 1_000_000).toFixed(1))}M`;
  if (abs >= 1_000) return `${trimZero((number / 1_000).toFixed(1))}K`;
  return String(Math.round(number));
}

function trimZero(value) {
  return value.endsWith(".0") ? value.slice(0, -2) : value;
}

function formatCurrencyCents(cents) {
  const value = Math.round(Number(cents) || 0);
  const dollars = Math.floor(Math.abs(value) / 100);
  const remainder = Math.abs(value) % 100;
  const sign = value < 0 ? "-" : "";
  return remainder === 0 ? `${sign}$${formatNumber(dollars)}` : `${sign}$${formatNumber(dollars)}.${String(remainder).padStart(2, "0")}`;
}

function formatCurrencyAmount(amount, currency = "USD") {
  const value = Number(amount) || 0;
  const symbol = currency === "USD" ? "$" : `${currency} `;
  const fixed = Math.abs(value).toFixed(2);
  const [whole, fraction] = fixed.split(".");
  const formatted = `${formatNumber(Number(whole))}${fraction === "00" ? "" : `.${fraction}`}`;
  return value < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

function formatPanelValue(value, type) {
  return type === "currency" ? formatCurrencyCents(value) : formatNumber(value);
}

function formatDateLabel(value, options = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value ?? "");
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC", ...options });
}

function formatMonthYear(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function setHtml(id, html) {
  const node = document.getElementById(id);
  if (node) node.innerHTML = html;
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
  billing: {
    invoices: ["invoicesByYear", "invoices", "number"],
    clients: ["clientsByYear", "count", "number"],
    annualBilling: ["primaryCurrencyByYear", "amount", "number"],
  },
};

function panelConfig(scope, panelId) {
  const kind = scope.startsWith("npm/")
    ? "npm"
    : scope.startsWith("repos/")
      ? "repo"
      : scope.startsWith("sponsors")
        ? "sponsors"
        : scope.startsWith("billing")
          ? "billing"
          : "discourse";
  return PANEL_SERIES[kind]?.[panelId] || null;
}

async function loadJson(path) {
  if (!jsonCache.has(path)) {
    const url = path.startsWith("/v1/") ? `${path}${path.includes("?") ? "&" : "?"}v=${ASSET_VERSION}` : path;
    jsonCache.set(
      path,
      fetch(url).then((response) => {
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
  const maxValue = Math.max(...values, 1);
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
  const { scope, json } = container.dataset;
  const design = container.dataset.design || "aurora";
  const sequence = String(Number(container.dataset.sequence || 0) + 1);
  container.dataset.sequence = sequence;
  const theme = document.body.dataset.page === "preview" ? state.theme : "auto";
  const parameters = new URLSearchParams({ design, theme, v: ASSET_VERSION });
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

function buildSnippet(scope, design, theme) {
  const origin = document.body.dataset.page === "preview" ? SITE_ORIGIN : SITE_ORIGIN;
  if (theme === "auto") {
    return `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="${origin}/v1/${scope}.svg?design=${design}&theme=dark">\n  <img alt="Impact statistics" src="${origin}/v1/${scope}.svg?design=${design}&theme=light">\n</picture>`;
  }
  return `<img alt="Impact statistics" src="${origin}/v1/${scope}.svg?design=${design}&theme=${theme}">`;
}

function updateSnippets() {
  for (const card of document.querySelectorAll(".banner-card")) {
    const code = card.querySelector(".snippet code");
    const preview = card.querySelector(".preview[data-scope]");
    if (!code || !preview) continue;
    code.textContent = buildSnippet(preview.dataset.scope, preview.dataset.design, state.theme);
  }
}

function renderFundingSources(sources) {
  const groups = [
    ["recommended", "Recommended"],
    ["alternative", "Alternative donations"],
    ["indirect", "Indirect donations"],
    ["crypto", "Crypto"],
    ["support", "Paid support"],
    ["bounty", "Bounties"],
  ];
  const entries = Object.entries(sources || {}).map(([id, source]) => ({ id, ...source }));
  const statusLabel = (status, source) => {
    if (status === "available") return "Live metrics";
    if (status === "owner-verified") return "Owner-verified";
    if (status === "requires-auth") return source?.estimatedMonthlyIncomeCents != null ? "Owner-verified" : "Sign-in required";
    if (status === "unavailable") return "Unavailable";
    if (status === "partial") return "Partial public data";
    return "Link only";
  };
  const html = groups
    .map(([key, title]) => {
      const items = entries.filter((source) => (source.category || "alternative") === key);
      if (!items.length) return "";
      return `<section class="funding-group"><h4>${escapeHtml(title)}</h4>${items
        .map((source) => {
          const label = escapeHtml(source.label || source.id);
          const url = source.url || "#";
          const status = source.status || "not-supported";
          const extras = [];
          if (source.account) extras.push(`@${source.account}`);
          if (source.patrons != null) extras.push(`${formatNumber(source.patrons)} patrons`);
          if (source.windows?.last30Days) extras.push(`${formatCurrencyCents(source.windows.last30Days.totalCents)} last 30d`);
          if (source.windows?.last365Days) extras.push(`${formatCurrencyCents(source.windows.last365Days.totalCents)} last 365d`);
          if (source.estimatedMonthlyIncomeCents != null) extras.push(`${formatCurrencyCents(source.estimatedMonthlyIncomeCents)} estimated monthly income`);
          return `<article class="funding-item">
            <div class="funding-item-head"><strong><a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${label}</a></strong><span class="tag status-${escapeHtml(status)}">${escapeHtml(statusLabel(status, source))}</span></div>
            <p class="muted small">${escapeHtml(source.note || "")}${extras.length ? ` <span class="funding-extra">${escapeHtml(extras.join(" · "))}</span>` : ""}</p>
          </article>`;
        })
        .join("")}</section>`;
    })
    .join("");
  setHtml("funding-list", html || '<p class="muted">No funding sources in the snapshot.</p>');
}

async function loadSponsors() {
  try {
    const [github, opencollective] = await Promise.all([loadJson("/v1/sponsors.json"), loadJson("/v1/sponsors/opencollective.json")]);
    const ghSponsors = [...(github.sponsors || [])].sort((a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)) || (b.totalCents || 0) - (a.totalCents || 0));
    const ocSponsors = [...(opencollective.sponsors || [])].sort((a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)) || (b.totalCents || 0) - (a.totalCents || 0));
    const renderSponsor = (sponsor, platform) => {
      const name = sponsor.name || sponsor.login || "Sponsor";
      const url = platform === "github" ? `https://github.com/${encodeURIComponent(sponsor.login || "")}` : `https://opencollective.com/${encodeURIComponent(sponsor.login || "")}`;
      const detail = sponsor.active ? `active · ${formatCurrencyCents(sponsor.monthlyCents || 0)}/mo` : `${formatCurrencyCents(sponsor.totalCents || 0)} total`;
      return `<li><a href="${url}" target="_blank" rel="noreferrer">${escapeHtml(name)}</a><span>${escapeHtml(detail)}</span></li>`;
    };
    const ghActive = ghSponsors.filter((sponsor) => sponsor.active);
    const ghPast = ghSponsors.filter((sponsor) => !sponsor.active);
    const sections = [];
    if (ghActive.length) sections.push(`<div><h4>GitHub Sponsors · active</h4><ul class="sponsor-list">${ghActive.map((sponsor) => renderSponsor(sponsor, "github")).join("")}</ul></div>`);
    if (ghPast.length) sections.push(`<details><summary>GitHub Sponsors · past public sponsors (${ghPast.length})</summary><ul class="sponsor-list">${ghPast.map((sponsor) => renderSponsor(sponsor, "github")).join("")}</ul></details>`);
    if (ocSponsors.length) sections.push(`<details><summary>Open Collective · public contributors (${ocSponsors.length})</summary><ul class="sponsor-list">${ocSponsors.map((sponsor) => renderSponsor(sponsor, "opencollective")).join("")}</ul></details>`);
    setHtml("sponsor-lists", sections.join("") || '<p class="muted">No public sponsors recorded yet.</p>');
    if (github.metrics) {
      setText(
        "sponsor-total-note",
        `GitHub Sponsors reports ${formatNumber(github.metrics.publicSponsors || 0)} public of ${formatNumber(github.metrics.totalSponsors || 0)} sponsors with payments; ${formatNumber(github.metrics.privateSponsorsCount || 0)} private and ${formatNumber(github.metrics.unknownPrivacySponsorsCount || 0)} unknown-privacy sponsors stay in totals only.`,
      );
    }
  } catch (error) {
    setHtml("sponsor-lists", '<p class="muted">Public sponsor list unavailable. Open /v1/sponsors.json for raw data.</p>');
  }
}

async function loadCrates() {
  try {
    const crates = await loadJson("/v1/crates.json");
    const packages = crates.packages || [];
    setText("crates-count", formatNumber(crates.metrics?.crates ?? packages.length));
    setText("crates-alltime", formatNumber(crates.metrics?.allTimeDownloads ?? 0));
    setText("crates-recent", formatNumber(crates.metrics?.recentDownloads ?? 0));
    setHtml(
      "crates-list",
      packages
        .map((pkg) => `<li><a href="${escapeHtml(pkg.url)}" target="_blank" rel="noreferrer">${escapeHtml(pkg.name)}</a> · ${formatNumber(pkg.downloads)} downloads <span class="muted">(${formatNumber(pkg.recentDownloads)} in 90d)</span></li>`)
        .join("") || '<li class="muted">No crates recorded yet.</li>',
    );
  } catch {
    // Static fallback list stays in the page.
  }
}

function formatAverageNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return Number.isInteger(number) ? formatNumber(number) : String(Math.round(number * 100) / 100);
}

function renderBillingProviders(providers, isBevry) {
  const entries = isBevry
    ? [providers?.bevry].filter(Boolean)
    : [providers?.bevry, providers?.balupton].filter(Boolean);
  if (!entries.length) {
    setHtml("billing-providers", '<p class="muted small">No anonymised billing data in the snapshot.</p>');
    return;
  }
  const html = entries
    .map((provider) => {
      const metrics = provider.metrics || {};
      const currency = metrics.primaryCurrency || "AUD";
      const careerYears = Number(metrics.careerYears ?? metrics.spanYears) || 0;
      const lastYear = metrics.lastYear || "—";
      const yearsWithInvoices = Number(metrics.yearsWithInvoices) || 0;
      const providerIds = provider.providerIds || [];
      const isBevryProjects = provider.projectScope === "bevry";
      const entityScope = isBevryProjects
        ? `Bevry projects only: recorded Sponsorship invoices for DocPad and Bevry (${metrics.firstYear || "—"}–${lastYear}). Consulting on non-Bevry projects is counted under Benjamin Lupton even when a Bevry Pty Ltd invoice was issued. Bevry Pty Ltd shut down on 23 June 2015 (<a href="https://medium.com/@balupton/changes-to-bevry-d1e0bd218ccb" target="_blank" rel="noreferrer">Changes to Bevry</a>); ongoing Bevry and Benjamin Lupton work continues under his sole trader.`
        : `Non-Bevry projects: client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry client invoices issued under Bevry Pty Ltd. Not all sole-trader invoices are related to Bevry work; Bevry project billing is shown separately as Bevry projects.`;
      const avgCareer = formatCurrencyAmount(metrics.averagePrimaryCurrencyPerCareerYear ?? metrics.averagePrimaryCurrencyPerSpanYear ?? 0, currency);
      const currencies = Object.entries(provider.byCurrency || {})
        .map(([currencyCode, row]) => {
          const unpaid = row.unpaidTotal ? ` · ${formatCurrencyAmount(row.unpaidTotal, currencyCode)} unpaid` : "";
          const average = row.averagePerCareerYear ?? row.averagePerSpanYear ?? row.averagePerActiveYear ?? 0;
          return `<li><span>${escapeHtml(currencyCode)}</span><strong>${escapeHtml(formatCurrencyAmount(average, currencyCode))} / career yr</strong><em>${escapeHtml(formatCurrencyAmount(row.total, currencyCode))} all-time across ${formatNumber(row.invoices)} invoice${row.invoices === 1 ? "" : "s"}${escapeHtml(unpaid)}</em></li>`;
        })
        .join("");
      const services = Object.keys(provider.services || {});
      return `<article class="billing-card">
        <h4>${escapeHtml(provider.label || "Provider")} <span class="muted">· source invoice provider ids ${escapeHtml(providerIds.join(", "))}</span></h4>
        <p class="muted small">${entityScope}</p>
        <div class="stat-row">
          <div><strong>${escapeHtml(avgCareer)}</strong><span>avg ${escapeHtml(currency)} / career year</span></div>
          <div><strong>${escapeHtml(formatAverageNumber(metrics.averageInvoicesPerCareerYear ?? metrics.averageInvoicesPerSpanYear))}</strong><span>avg invoices / career year</span></div>
          <div><strong>${escapeHtml(formatAverageNumber(metrics.averageNewClientsPerCareerYear ?? metrics.averageNewClientsPerSpanYear))}</strong><span>avg new clients / career year</span></div>
        </div>
        <p class="muted small"><strong>Yearly averages divide by every year from the first invoice through the last invoice for this billing group (${escapeHtml(`${metrics.firstYear || "—"}–${lastYear}`)}, ${formatNumber(careerYears)} career years), including years with no invoice; every year in that span is active.</strong> ${formatNumber(yearsWithInvoices)} of ${formatNumber(careerYears)} years had invoices. All-time recorded totals cover ${escapeHtml(`${metrics.firstYear || "—"}–${lastYear}`)} and are not annual income.</p>
        <div class="stat-row">
          <div><strong>${formatNumber(metrics.invoices)}</strong><span>all-time invoices</span></div>
          <div><strong>${formatNumber(metrics.clients)}</strong><span>clients (anonymised)</span></div>
          <div><strong>${escapeHtml(`${metrics.firstYear || "—"}–${lastYear}`)}</strong><span>${formatNumber(careerYears)} career years · ${formatNumber(yearsWithInvoices)} with invoices</span></div>
        </div>
        <ul class="billing-currency">${currencies}</ul>
        <p class="muted small">Services: ${escapeHtml(services.join(", ") || "—")}. ${formatNumber(metrics.unpaidInvoices || 0)} unpaid invoice${metrics.unpaidInvoices === 1 ? "" : "s"}. Amounts stay in their recorded currencies and are never converted.</p>
      </article>`;
    })
    .join("");
  setHtml("billing-providers", html);
}

function renderRankList(id, items, valueKey, formatValue, suffix = "", options = {}) {
  const node = document.getElementById(id);
  if (!node) return;
  if (!Array.isArray(items) || items.length === 0) return;
  const totalRow = options.total
    ? `<li class="rank-total"><span>${escapeHtml(options.total.label)}</span><strong>${escapeHtml(options.total.value)}</strong></li>`
    : "";
  node.innerHTML =
    items
      .map((item) => `<li><span>${escapeHtml(item.name)}</span><strong>${escapeHtml(formatValue(item[valueKey]))}${suffix}</strong></li>`)
      .join("") + totalRow;
  if (options.explore) {
    const link = document.getElementById(options.explore.id);
    if (link) {
      link.textContent = options.explore.label;
      if (options.explore.datasetId) link.dataset.datasetJump = options.explore.datasetId;
      if (options.explore.filter) link.dataset.datasetFilter = options.explore.filter;
      else delete link.dataset.datasetFilter;
    }
  }
}

async function loadSummary() {
  try {
    const data = await loadJson("/v1/index.json");
    const bevry = data.metrics.npm.bevryme;
    const balupton = data.metrics.npm.balupton;
    const creations = data.metrics.repos["bevry-creations"];
    const contributions = data.metrics.repos["balupton-contributions"];
    const sponsors = data.metrics.sponsors;
    const opencollective = data.metrics.sponsorsBySource?.opencollective;
    const discourse = data.metrics.discourse;
    const crates = data.metrics.crates;
    const social = data.metrics.social;
    const cloudflare = data.metrics.cloudflare;

    const site = document.body.dataset.site === "balupton" ? "balupton" : "bevry";
    const isBevry = site === "bevry";
    const owned = data.metrics.repos.owned || creations;
    setText(
      "hero-alltime-downloads",
      formatCompact(isBevry ? bevry.allTimeDownloads : bevry.allTimeDownloads + balupton.allTimeDownloads),
    );
    setText(
      "hero-monthly-downloads",
      formatCompact(isBevry ? bevry.monthlyDownloads : bevry.monthlyDownloads + balupton.monthlyDownloads),
    );
    setText("hero-packages", formatNumber(isBevry ? bevry.packageCount : bevry.packageCount + balupton.packageCount));
    setText("hero-repos", formatNumber(isBevry ? creations.repositories : owned.repositories));
    setText("hero-stars", formatNumber(isBevry ? creations.stars : owned.stars));
    setText("hero-contributors", formatNumber(isBevry ? creations.contributors : owned.contributors));
    setText("hero-views", formatCompact(discourse.views));
    setText("hero-topics", formatNumber(discourse.topics));
    setText("hero-posts", formatNumber(discourse.posts));

    const highlights = data.metrics.highlights || {};
    const topPackages = highlights.topPackages || [];
    renderRankList("top-bevry-packages", topPackages.filter((pkg) => pkg.scope === "bevryme").slice(0, 4), "downloads", formatCompact, "", {
      total: {
        label: `Total · ${formatNumber(bevry.packageCount)} packages`,
        value: formatCompact(bevry.monthlyDownloads),
      },
      explore: {
        id: "explore-bevry-packages",
        label: `Explore all ${formatNumber(bevry.packageCount)} @bevryme packages →`,
        datasetId: "packages",
        filter: isBevry ? "" : "@bevryme",
      },
    });
    renderRankList("top-balupton-packages", topPackages.filter((pkg) => pkg.scope === "balupton").slice(0, 4), "downloads", formatCompact, "", {
      total: {
        label: `Total · ${formatNumber(balupton.packageCount)} packages`,
        value: formatCompact(balupton.monthlyDownloads),
      },
      explore: {
        id: "explore-balupton-packages",
        label: `Explore all ${formatNumber(balupton.packageCount)} @balupton packages →`,
        datasetId: "packages",
        filter: "@balupton",
      },
    });
    const topRepositories = isBevry
      ? highlights.topRepositoriesByScope?.["bevry-creations"] || []
      : highlights.topRepositories || [];
    const repoCount = isBevry ? creations.repositories : owned.repositories;
    const repoStars = isBevry ? creations.stars : owned.stars;
    renderRankList("top-repositories", topRepositories.slice(0, 4), "stars", formatNumber, " ★", {
      total: {
        label: `Total · ${formatNumber(repoCount)} repositories`,
        value: `${formatNumber(repoStars)} ★`,
      },
      explore: {
        id: "explore-repositories",
        label: `Explore all ${formatNumber(repoCount)} ${isBevry ? "" : "owned "}repositories →`,
        datasetId: isBevry ? "repositories" : "repositories-owned",
        filter: "",
      },
    });
    const communityTotal = document.getElementById("community-total");
    if (communityTotal && discourse) {
      communityTotal.innerHTML = `<span>Total · ${formatNumber(discourse.topics)} topics</span><strong>${formatNumber(discourse.posts)} posts</strong>`;
    }
    const communityExplore = document.getElementById("explore-community");
    if (communityExplore && discourse) {
      communityExplore.textContent = `Explore all ${formatNumber(discourse.topics)} topics and ${formatNumber(discourse.posts)} posts →`;
    }

    if (sponsors) {
      setText("funding-gh-monthly", formatCurrencyCents(sponsors.monthlySponsorshipCents));
      setText("funding-gh-active", formatNumber(sponsors.activeSponsors));
      setText("funding-gh-total", formatCurrencyCents(sponsors.totalSponsorshipCents));
      const targetDollars = Number(sponsors.goal?.targetValue) || 500;
      const percent = Math.max(1, Math.min(100, (sponsors.monthlySponsorshipCents / (targetDollars * 100)) * 100));
      const fill = document.getElementById("funding-goal-fill");
      if (fill) fill.style.width = `${percent.toFixed(1)}%`;
      setText("funding-goal-text", `${formatCurrencyCents(sponsors.monthlySponsorshipCents)} of $${formatNumber(targetDollars)} monthly goal (${percent.toFixed(1)}%)`);
    }
    if (opencollective) {
      setText("funding-oc-monthly", formatCurrencyCents(opencollective.monthlySponsorshipCents));
      setText("funding-oc-active", formatNumber(opencollective.activeSponsors));
      setText("funding-oc-total", formatCurrencyCents(opencollective.totalSponsorshipCents));
    }
    const sources = data.metrics.sponsorSources || {};
    if (sources.thanksdev) {
      setText("funding-td-30", formatCurrencyCents(sources.thanksdev.monthlySponsorshipCents || 0));
      setText("funding-td-365", formatCurrencyCents(sources.thanksdev.annualSponsorshipCents || 0));
      setText("funding-td-donors", formatNumber(sources.thanksdev.windows?.last365Days?.donorCount || 0));
    }
    if (sources.liberapay) {
      setText("funding-lp-receiving", formatCurrencyAmount(sources.liberapay.receiving?.amount ?? 0, sources.liberapay.receiving?.currency || "USD"));
      setText("funding-lp-patrons", formatNumber(sources.liberapay.patrons || 0));
    }
    renderFundingSources(sources);

    if (discourse) {
      setText("reach-discourse-topics", formatNumber(discourse.topics));
      setText("reach-discourse-posts", formatNumber(discourse.posts));
      setText("reach-discourse-views", formatCompact(discourse.views));
      setText("reach-discourse-users", formatNumber(discourse.users));
    }
    if (crates) {
      setText("crates-count", formatNumber(crates.crates));
      setText("crates-alltime", formatNumber(crates.allTimeDownloads));
      setText("crates-recent", formatNumber(crates.recentDownloads));
    }
    if (social?.youtube) {
      const yt = social.youtube;
      const channels = (yt.channels || []).filter((channel) => !isBevry || channel.id !== "balupton");
      const subscribers = channels.reduce((sum, channel) => sum + (Number(channel.subscribers) || 0), 0);
      const videos = channels.reduce((sum, channel) => sum + (Number(channel.videos) || 0), 0);
      const views = channels.reduce((sum, channel) => sum + (Number(channel.views) || 0), 0);
      const listedVideos = (yt.videos || []).filter((video) => !isBevry || video.channelId !== "balupton").length;
      setText("yt-subscribers", formatNumber(subscribers));
      setText("yt-videos", formatNumber(videos));
      setText("yt-views", formatNumber(views));
      setText("yt-avg-views", formatNumber(videos ? Math.round(views / videos) : 0));
      setText("yt-channel-count", formatNumber(channels.length));
      setText("yt-videos-listed", formatNumber(listedVideos));
      setHtml(
        "youtube-channels",
        channels
          .map((channel) =>
            channel.status === "available"
              ? `<a href="${escapeHtml(channel.url)}" target="_blank" rel="noreferrer">${escapeHtml(channel.name)} <span>${formatNumber(channel.subscribers)} subscribers · ${formatNumber(channel.videos)} videos</span></a>`
              : `<a href="${escapeHtml(channel.url)}" target="_blank" rel="noreferrer">${escapeHtml(channel.name)} <span>metrics unavailable</span></a>`,
          )
          .join(""),
      );
    }
    if (social?.twitch) {
      setText("twitch-followers", social.twitch.followers != null ? formatNumber(social.twitch.followers) : "—");
      setText("twitch-created", social.twitch.createdAt ? formatMonthYear(social.twitch.createdAt) : "—");
    }
    if (social?.medium) {
      const medium = social.medium;
      const summary = medium.statsSummary || {};
      const month = summary.latestMonth || {};
      setText("medium-followers", medium.followers != null ? formatNumber(medium.followers) : "—");
      setText("medium-subscribers", medium.emailSubscribers != null ? formatNumber(medium.emailSubscribers) : "—");
      setText("medium-views", summary.totalViews != null ? formatNumber(summary.totalViews) : "—");
      setText("medium-reads", summary.totalReads != null ? formatNumber(summary.totalReads) : "—");
      setText("medium-articles-count", formatNumber(summary.articleCount || (medium.articleStats || []).length || medium.recentArticleCount || 0));
      setText("medium-avg-views", summary.averageViewsPerArticle != null ? formatNumber(summary.averageViewsPerArticle) : "—");
      setText("medium-export-count", formatNumber(medium.exportSummary?.publishedPostFiles || 0));
      setText("medium-monthly-views", month.views != null ? formatNumber(month.views) : "—");
      setText("medium-monthly-reads", month.reads != null ? formatNumber(month.reads) : "—");
      setText("medium-monthly-followers", month.netFollowersGained != null ? String(month.netFollowersGained) : "—");
      setText("medium-recent-count", formatNumber(medium.recentArticleCount || 0));
      setText("medium-latest", medium.latestPublishedAt ? formatMonthYear(medium.latestPublishedAt) : "—");
      const articleStats = Array.isArray(medium.articleStats) ? medium.articleStats : [];
      const articles = articleStats.length
        ? [...articleStats].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)).slice(0, 4)
        : (medium.recentArticles || []).slice(0, 4);
      if (articles.length) {
        setHtml(
          "medium-articles",
          articles
            .map((article) => `<li><a href="${escapeHtml(article.url)}" target="_blank" rel="noreferrer">${escapeHtml(article.title || "Article")}</a> <span class="muted">${article.views != null ? `${formatNumber(article.views)} views · ${formatNumber(article.reads || 0)} reads` : article.publishedAt ? formatDateLabel(article.publishedAt, { day: undefined }) : ""}</span></li>`)
            .join(""),
        );
      }
    }
    if (social?.bluesky) {
      setText("bsky-followers", social.bluesky.followers != null ? formatNumber(social.bluesky.followers) : "—");
      setText("bsky-posts", social.bluesky.posts != null ? formatNumber(social.bluesky.posts) : "—");
      if (social.bluesky.engagement) {
        const engagement = social.bluesky.engagement;
        setText(
          "bsky-engagement",
          `${formatNumber(engagement.total)} engagements across ${formatNumber(social.bluesky.posts || 0)} posts · ${formatNumber(engagement.likes)} like${engagement.likes === 1 ? "" : "s"} · ${formatNumber(engagement.replies)} repl${engagement.replies === 1 ? "y" : "ies"} · ${formatNumber(engagement.reposts)} repost${engagement.reposts === 1 ? "" : "s"} · ${formatNumber(engagement.quotes)} quote${engagement.quotes === 1 ? "" : "s"}`,
        );
      }
    }
    if (social?.inaturalist) {
      setText("inat-observations", social.inaturalist.observations != null ? formatNumber(social.inaturalist.observations) : "—");
      setText("inat-species", social.inaturalist.species != null ? formatNumber(social.inaturalist.species) : "—");
      if (social.inaturalist.engagement) {
        const engagement = social.inaturalist.engagement;
        setText(
          "inat-engagement",
          `${formatNumber(engagement.photos)} photos · ${formatNumber(engagement.faves)} faves · ${formatNumber(engagement.comments)} comments across ${formatNumber(social.inaturalist.observations || 0)} observations · ${formatNumber(social.inaturalist.speciesObservedListed || 0)} species in listed observations`,
        );
      }
    }
    if (data.metrics.billing?.providers) {
      renderBillingProviders(data.metrics.billing.providers, isBevry);
    }
    if (cloudflare?.metrics) {
      const period = cloudflare.period || {};
      const days = Number(period.days) || 28;
      let zones = cloudflare.zones || [];
      if (isBevry) {
        const bevryZones = zones.filter((zone) => ["bevry.me", "bevry.dev", "bevry.stream"].includes(zone.name));
        if (bevryZones.length) zones = bevryZones;
      }
      const requests = zones.reduce((sum, zone) => sum + (Number(zone.requests) || 0), 0);
      const pageViews = zones.reduce((sum, zone) => sum + (Number(zone.pageViews) || 0), 0);
      const uniqueVisitorDays = zones.reduce((sum, zone) => sum + (Number(zone.uniqueVisitorDays) || 0), 0);
      setText("cf-requests", formatCompact(requests));
      setText("cf-pageviews", formatCompact(pageViews));
      setText("cf-uniques", formatNumber(Math.round(uniqueVisitorDays / days)));
      setText(
        "cf-meta",
        `${days}-day aggregate${period.from && period.to ? ` (${period.from} to ${period.to})` : ""} across ${formatNumber(zones.length || cloudflare.metrics.zones || 0)} ${isBevry ? "Bevry" : "active"} domains.`,
      );
    }
    if (social?.profiles) {
      const profiles = isBevry
        ? social.profiles.filter((profile) => {
            if (profile.platform === "GitHub") return profile.url === "https://github.com/bevry";
            if (profile.platform === "X") return profile.url.toLowerCase().includes("bevryme");
            if (profile.platform === "YouTube") return profile.id !== "youtube-balupton";
            return profile.platform === "Discourse";
          })
        : social.profiles;
      setHtml(
        "social-links",
        profiles
          .map((profile) => `<a href="${escapeHtml(profile.url)}" target="_blank" rel="noreferrer">${escapeHtml(profile.platform)} · ${escapeHtml(profile.label)}</a>`)
          .join(""),
      );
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

const PREVIEW_SCOPES = [
  { scope: "npm/bevryme", title: "Bevry · npm", alt: "Bevry npm ecosystem statistics", json: "/v1/npm/bevryme.json" },
  { scope: "npm/balupton", title: "Benjamin Lupton · npm", alt: "Benjamin Lupton npm ecosystem statistics", json: "/v1/npm/balupton.json" },
  { scope: "repos/bevry-creations", title: "Bevry creations · GitHub", alt: "Bevry creations GitHub statistics", json: "/v1/repos/bevry-creations.json" },
  { scope: "repos/balupton-contributions", title: "balupton contributions · GitHub", alt: "balupton contributions GitHub statistics", json: "/v1/repos/balupton-contributions.json" },
  { scope: "repos/owned", title: "Owned repositories · GitHub", alt: "Owned GitHub ecosystem statistics", json: "/v1/repos/owned.json" },
  { scope: "sponsors", title: "GitHub Sponsors revenue", alt: "GitHub Sponsors revenue statistics", json: "/v1/sponsors.json" },
  { scope: "sponsors/opencollective", title: "Open Collective revenue", alt: "Open Collective revenue statistics", json: "/v1/sponsors/opencollective.json" },
  { scope: "billing/bevry", title: "Bevry consulting · billing", alt: "Bevry consulting and billing statistics", json: "/v1/billing/bevry.json" },
  { scope: "billing/balupton", title: "Benjamin Lupton consulting · billing", alt: "Benjamin Lupton consulting and billing statistics", json: "/v1/billing/balupton.json" },
  { scope: "discourse", title: "Discourse community", alt: "Discourse community statistics", json: "/v1/discourse.json" },
];

const PREVIEW_DESIGNS = [
  { id: "aurora", name: "Aurora", height: 320, tagline: "Gradient glass cards with one accent colour, a left 100%/50% legend, and interactive hover totals. 1200 × 320 px. Public default." },
  { id: "ledger", name: "Ledger", height: 320, tagline: "Editorial annual-report layout with serif figures, hairline rules, and three ledger columns. 1200 × 320 px." },
  { id: "compact", name: "Compact", height: 188, tagline: "One short strip of three metrics with compact charts for tighter embeds. 1200 × 188 px." },
];

function renderPreviewGallery() {
  const gallery = document.getElementById("preview-gallery");
  if (!gallery) return;
  gallery.innerHTML = PREVIEW_DESIGNS.map(
    (design, index) => `<section class="design" id="design-${design.id}" data-design="${design.id}">
      <div class="design-heading">
        <div><p class="design-number">${String(index + 1).padStart(2, "0")}</p><h2>${escapeHtml(design.name)}</h2></div>
        <p class="design-tagline">${escapeHtml(design.tagline)}</p>
      </div>
      <div class="banner-grid">
        ${PREVIEW_SCOPES.map(
          (item) => `<article class="banner-card">
            <div class="banner-meta">
              <h3>${escapeHtml(item.title)}</h3>
              <div class="banner-links"><a href="/v1/${item.scope}.svg?design=${design.id}" target="_blank" rel="noreferrer">SVG</a><a href="${item.json}" target="_blank" rel="noreferrer">JSON</a></div>
            </div>
            <div class="preview" data-scope="${item.scope}" data-design="${design.id}" data-json="${item.json}" tabindex="-1"><img src="/v1/${item.scope}.svg?design=${design.id}&amp;theme=auto" width="1200" height="${design.height}" alt="${escapeHtml(item.alt)} (${design.name} design)"></div>
            <div class="snippet"><code></code><button type="button" class="copy-button" data-copy>Copy</button></div>
          </article>`,
        ).join("")}
      </div>
    </section>`,
  ).join("");
  updateSnippets();
  updatePreviews();
}

async function initPreview() {
  document.body.dataset.page = "preview";
  renderPreviewGallery();
  loadSummary();
  try {
    const response = await fetch("/api/auth/session");
    const session = await response.json();
    if (!session.authenticated) {
      window.location.assign("/preview");
      return;
    }
    setText("owner-name", session.account?.name || "Owner");
    const logout = document.getElementById("logout-button");
    logout?.addEventListener("click", async () => {
      logout.disabled = true;
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: session.logoutFormToken || "" }),
        });
      } finally {
        window.location.assign("/");
      }
    });
  } catch {
    setText("owner-name", "Owner");
  }
}


function formatBytes(value) {
  const bytes = Number(value) || 0;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function formatListByCurrency(byCurrency) {
  return Object.entries(byCurrency || {})
    .map(([currency, amount]) => formatCurrencyAmount(amount, currency))
    .join(" · ");
}

function repoColumns(includeBaluptonCommits = false) {
  return [
    { label: "Repository", accessor: (row) => row.fullName, link: (row) => row.url || `https://github.com/${row.fullName}`, wrap: false },
    { label: "Owner", accessor: (row) => row.owner, format: (value) => String(value || "") },
    { label: "Stars", accessor: (row) => row.stars, format: formatNumber },
    { label: "Forks", accessor: (row) => row.forks, format: formatNumber },
    { label: "Contributors", accessor: (row) => row.contributors, format: formatNumber },
    { label: "Commits", accessor: (row) => row.commits, format: formatNumber },
    ...(includeBaluptonCommits
      ? [{ label: "balupton commits", accessor: (row) => row.baluptonRecordedCommits, format: formatNumber }]
      : []),
    { label: "Created", accessor: (row) => row.createdAt, format: (value) => String(value || "") },
    { label: "Language", accessor: (row) => row.language, format: (value) => String(value || "") },
    { label: "Archived", accessor: (row) => row.archived, format: (value) => (value ? "yes" : "no") },
    { label: "Description", accessor: (row) => row.description, format: (value) => String(value || ""), wrap: true },
  ];
}

function buildDatasetDefs(site) {
  const isBevry = site === "bevry";
  const defs = [];
  const packageColumns = [
    ...(isBevry ? [] : [{ label: "Scope", accessor: (row) => row.scope, format: (value) => String(value || "") }]),
    { label: "Package", accessor: (row) => row.name, link: (row) => `https://www.npmjs.com/package/${row.name}` },
    { label: "Last-month downloads", accessor: (row) => row.downloads, format: formatNumber },
    { label: "First release", accessor: (row) => row.firstRelease, format: (value) => String(value || "") },
    { label: "Latest release", accessor: (row) => row.latestRelease, format: (value) => String(value || "") },
    { label: "Versions", accessor: (row) => row.versions, format: formatNumber },
    { label: "Dependent repos", accessor: (row) => row.dependentRepos, format: formatNumber },
    { label: "Dependent packages", accessor: (row) => row.dependentPackages, format: formatNumber },
    { label: "Repository", accessor: (row) => row.repository, link: (row) => row.repository || null, format: (value) => String(value || "") },
  ];
  if (isBevry) {
    defs.push({
      id: "packages",
      label: "npm packages",
      description: "All packages under the @bevryme npm maintainer scope.",
      load: async () => {
        const data = await loadJson("/v1/npm/bevryme.json");
        return {
          rows: data.packages || [],
          note: `${formatNumber((data.packages || []).length)} packages. Downloads are the last-month values recorded by ecosyste.ms; yearly series come from the npm downloads API. Public package metadata and links are verified on npm.`,
        };
      },
      columns: packageColumns,
    });
  } else {
    defs.push({
      id: "packages",
      label: "npm packages",
      description: "All packages across the @bevryme and @balupton npm maintainer scopes.",
      load: async () => {
        const [bevry, balupton] = await Promise.all([loadJson("/v1/npm/bevryme.json"), loadJson("/v1/npm/balupton.json")]);
        const rows = [
          ...(bevry.packages || []).map((pkg) => ({ ...pkg, scope: "@bevryme" })),
          ...(balupton.packages || []).map((pkg) => ({ ...pkg, scope: "@balupton" })),
        ].sort((a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0) || a.name.localeCompare(b.name));
        return {
          rows,
          note: `${formatNumber((bevry.packages || []).length)} @bevryme packages and ${formatNumber((balupton.packages || []).length)} @balupton packages. Downloads are recorded last-month values; yearly series come from the npm downloads API.`,
        };
      },
      columns: packageColumns,
    });
  }

  if (isBevry) {
    defs.push({
      id: "repositories",
      label: "Repositories",
      description: "All Bevry source repositories across the bevry/.github organisations plus bevry-vibes.",
      load: async () => {
        const data = await loadJson("/v1/repos/bevry-creations.json");
        return { rows: data.repositories || data.topRepositories || [], note: `${formatNumber((data.repositories || []).length)} public source repositories across ${formatNumber(data.metrics?.owners || 0)} Bevry GitHub organisations, including bevry-vibes. Forks are excluded from the metrics; stars, contributors, and commits are recorded from ecosyste.ms with GitHub fallback.` };
      },
      columns: repoColumns(),
    });
  } else {
    defs.push({
      id: "repositories-owned",
      label: "Owned repositories",
      description: "All source repositories across Benjamin Lupton's owned GitHub accounts and the Bevry organisations.",
      load: async () => {
        const data = await loadJson("/v1/repos/owned.json");
        return { rows: data.repositories || data.topRepositories || [], note: `${formatNumber((data.repositories || []).length)} public source repositories owned by balupton and the Bevry organisations. Forks are excluded.` };
      },
      columns: repoColumns(),
    });
    defs.push({
      id: "repositories-contributions",
      label: "Contributed repositories",
      description: "All repositories in the balupton committer record.",
      load: async () => {
        const data = await loadJson("/v1/repos/balupton-contributions.json");
        return { rows: data.repositories || data.topRepositories || [], note: `${formatNumber((data.repositories || []).length)} unique canonical repositories with balupton commits; balupton commits column uses the committer-record count where available.` };
      },
      columns: repoColumns(true),
    });
    defs.push({
      id: "repositories-bevry",
      label: "Bevry creations",
      description: "All Bevry source repositories across the bevry/.github organisations plus bevry-vibes.",
      load: async () => {
        const data = await loadJson("/v1/repos/bevry-creations.json");
        return { rows: data.repositories || data.topRepositories || [], note: `${formatNumber((data.repositories || []).length)} public source repositories across ${formatNumber(data.metrics?.owners || 0)} Bevry GitHub organisations.` };
      },
      columns: repoColumns(),
    });
  }

  defs.push({
    id: "crates",
    label: "Rust crates",
    description: "All Rust crates maintained by balupton on crates.io.",
    load: async () => {
      const data = await loadJson("/v1/crates.json");
      let rows = data.packages || [];
      if (isBevry) rows = rows.filter((pkg) => /github\.com\/(bevry|bevry-vibes)\//i.test(pkg.repository || ""));
      return {
        rows,
        note: `${formatNumber(rows.length)} crates; all-time downloads and last-90-day downloads come from crates.io. ${isBevry ? "Bevry site shows crates whose repositories belong to Bevry organisations." : ""}`,
      };
    },
    columns: [
      { label: "Crate", accessor: (row) => row.name, link: (row) => row.url },
      { label: "Downloads", accessor: (row) => row.downloads, format: formatNumber },
      { label: "Last 90 days", accessor: (row) => row.recentDownloads, format: formatNumber },
      { label: "Versions", accessor: (row) => row.versions, format: formatNumber },
      { label: "Created", accessor: (row) => row.createdAt ? String(row.createdAt).slice(0, 10) : "", format: (value) => value },
      { label: "Repository", accessor: (row) => row.repository, link: (row) => row.repository || null, format: (value) => String(value || "") },
      { label: "Description", accessor: (row) => row.description, format: (value) => String(value || ""), wrap: true },
    ],
  });

  defs.push({
    id: "discourse-topics",
    label: "Discourse topics",
    description: "All public topics on discourse.bevry.me.",
    load: async () => {
      const data = await loadJson("/v1/discourse.json");
      return {
        rows: data.topics || [],
        note: `${formatNumber((data.topics || []).length)} public topics contributing to the Discourse community metrics. Each row links to the topic and its posts; the series uses these public topics attributed to creation year.`,
      };
    },
    columns: [
      { label: "Topic", accessor: (row) => row.title, link: (row) => row.url, wrap: true },
      { label: "Created", accessor: (row) => row.createdAt ? String(row.createdAt).slice(0, 10) : "", format: (value) => value },
      { label: "Posts", accessor: (row) => row.postsCount, format: formatNumber },
      { label: "Views", accessor: (row) => row.viewsCount, format: formatNumber },
      { label: "Likes", accessor: (row) => row.likesCount, format: formatNumber },
      { label: "Tags", accessor: (row) => (row.tags || []).join(", "), format: (value) => value },
    ],
  });

  defs.push({
    id: "discourse-posts",
    label: "Discourse posts",
    description: "All public posts listed by discourse.bevry.me/posts.json.",
    load: async () => {
      const data = await loadJson("/v1/discourse.json");
      return {
        rows: data.posts || [],
        note: `${formatNumber((data.posts || []).length)} public posts listed by posts.json; the banner counts ${formatNumber(data.metrics?.posts || 0)} posts in the ${formatNumber(data.metrics?.topics || 0)} public topics from latest.json. Each row links to the post in its topic; excerpt and metadata are public Discourse data.`,
      };
    },
    columns: [
      { label: "Created", accessor: (row) => row.createdAt ? String(row.createdAt).slice(0, 10) : "", format: (value) => value },
      { label: "Post", accessor: (row) => row.topicTitle, link: (row) => row.url, wrap: true },
      { label: "Author", accessor: (row) => row.username, format: (value) => String(value || "") },
      { label: "Post #", accessor: (row) => row.postNumber, format: formatNumber },
      { label: "Reads", accessor: (row) => row.reads, format: (value) => value == null ? "" : formatNumber(value) },
      { label: "Excerpt", accessor: (row) => row.excerpt, format: (value) => String(value || ""), wrap: true },
    ],
  });

  defs.push({
    id: "youtube-videos",
    label: "YouTube videos",
    description: isBevry ? "All videos listed on Bevry's YouTube channels." : "All videos listed across Benjamin Lupton's and Bevry's YouTube channels.",
    load: async () => {
      const data = await loadJson("/v1/social.json");
      const rows = (data.youtube?.videos || []).filter((video) => !isBevry || video.channelId !== "balupton");
      return {
        rows,
        note: `${formatNumber(rows.length)} videos from the public Videos, Shorts, and Streams tabs. Views are the current counts shown by YouTube; publish ages are YouTube's relative labels because YouTube exposes no exact public upload date on these tabs.`,
      };
    },
    columns: [
      { label: "Video", accessor: (row) => row.title, link: (row) => row.url, wrap: true },
      { label: "Channel", accessor: (row) => row.channelName, format: (value) => String(value || "") },
      { label: "Views", accessor: (row) => row.views, format: (value) => value == null ? "" : formatNumber(value) },
      { label: "Published", accessor: (row) => row.publishedText, format: (value) => String(value || "") },
      { label: "Tab", accessor: (row) => row.tab, format: (value) => String(value || "") },
    ],
  });

  defs.push({
    id: "cloudflare-zones",
    label: "Cloudflare zones",
    description: isBevry ? "Cloudflare analytics for Bevry-branded domains." : "Cloudflare analytics for all active domains.",
    load: async () => {
      const data = await loadJson("/v1/cloudflare.json");
      let rows = data.zones || [];
      if (isBevry) rows = rows.filter((zone) => ["bevry.me", "bevry.dev", "bevry.stream"].includes(zone.name));
      const days = Number(data.period?.days) || 28;
      return {
        rows,
        note: `${days}-day window (${data.period?.from || ""} to ${data.period?.to || ""}). Unique visitors are daily zone uniques; visitor-days sum daily zone uniques and the headline average divides by ${days} days.`,
      };
    },
    columns: [
      { label: "Zone", accessor: (row) => row.name, format: (value) => String(value || "") },
      { label: "Requests", accessor: (row) => row.requests, format: formatNumber },
      { label: "Page views", accessor: (row) => row.pageViews, format: formatNumber },
      { label: "Visitor-days", accessor: (row) => row.uniqueVisitorDays, format: formatNumber },
      { label: "Bytes", accessor: (row) => row.bytes, format: formatBytes },
    ],
  });

  if (!isBevry) {
    defs.push({
      id: "medium-articles",
      label: "Medium articles & stats",
      description: "All Medium stories with owner-verified creator stats: views, reads, publish date, and reading time.",
      load: async () => {
        const data = await loadJson("/v1/social.json");
        const medium = data.medium || {};
        const rows = medium.articleStats?.length ? medium.articleStats : (medium.recentArticles || []);
        const summary = medium.statsSummary || {};
        return {
          rows,
          note: `${formatNumber(summary.articleCount || rows.length)} stories with lifetime stats: ${formatNumber(summary.totalViews || 0)} views, ${formatNumber(summary.totalReads || 0)} reads, avg ${formatNumber(summary.averageViewsPerArticle || 0)} views and ${formatNumber(summary.averageReadsPerArticle || 0)} reads per story. ${formatNumber(medium.followers || 0)} followers, ${formatNumber(medium.emailSubscribers || 0)} email subscribers. Medium export dated ${medium.exportSummary?.exportedAt || "—"} has ${formatNumber(medium.exportSummary?.publishedPostFiles || 0)} published post files (including replies) and ${formatNumber(medium.exportSummary?.draftPostFiles || 0)} drafts. Stats are owner-verified from Medium creator pages; RSS lists the latest 10 stories.`,
        };
      },
      columns: [
        { label: "Article", accessor: (row) => row.title, link: (row) => row.url, wrap: true },
        { label: "Published", accessor: (row) => row.publishedAt ? String(row.publishedAt).slice(0, 10) : "", format: (value) => value },
        { label: "Views", accessor: (row) => row.views, format: (value) => value == null ? "—" : formatNumber(value) },
        { label: "Reads", accessor: (row) => row.reads, format: (value) => value == null ? "—" : formatNumber(value) },
        { label: "Reading time", accessor: (row) => row.readingTimeMinutes, format: (value) => value == null ? "—" : `${value} min` },
        { label: "Visibility", accessor: (row) => row.visibility, format: (value) => String(value || "") },
      ],
    });
    defs.push({
      id: "bluesky-posts",
      label: "Bluesky posts",
      description: "All public Bluesky posts for balupton.bsky.social.",
      load: async () => {
        const data = await loadJson("/v1/social.json");
        return {
          rows: data.bluesky?.postsList || [],
          note: `${formatNumber((data.bluesky?.postsList || []).length)} public posts from the AT Protocol author feed; the profile count is ${formatNumber(data.bluesky?.posts || 0)}.`,
        };
      },
      columns: [
        { label: "Created", accessor: (row) => row.createdAt ? String(row.createdAt).slice(0, 10) : "", format: (value) => value },
        { label: "Post", accessor: (row) => row.text, link: (row) => row.url, wrap: true },
        { label: "Likes", accessor: (row) => row.likeCount, format: formatNumber },
        { label: "Replies", accessor: (row) => row.replyCount, format: formatNumber },
        { label: "Reposts", accessor: (row) => row.repostCount, format: formatNumber },
      ],
    });
    defs.push({
      id: "inaturalist-observations",
      label: "iNaturalist observations",
      description: "All public iNaturalist observations for balupton.",
      load: async () => {
        const data = await loadJson("/v1/social.json");
        return {
          rows: data.inaturalist?.observationsList || [],
          note: `${formatNumber((data.inaturalist?.observationsList || []).length)} public observations from the iNaturalist API. ${formatNumber(data.inaturalist?.species || 0)} species are recorded.`,
        };
      },
      columns: [
        { label: "Observed", accessor: (row) => row.observedOn, format: (value) => String(value || "") },
        { label: "Taxon", accessor: (row) => row.taxonName, link: (row) => row.url, format: (value) => String(value || "") },
        { label: "Common name", accessor: (row) => row.commonName, format: (value) => String(value || "") },
        { label: "Place", accessor: (row) => row.placeGuess, format: (value) => String(value || ""), wrap: true },
        { label: "Quality", accessor: (row) => row.qualityGrade, format: (value) => String(value || "") },
        { label: "Photos", accessor: (row) => row.photos, format: formatNumber },
        { label: "Faves", accessor: (row) => row.faves, format: formatNumber },
      ],
    });
  }

  defs.push({
    id: "sponsors-public",
    label: "Public sponsors",
    description: "Public sponsorship records only. Private sponsors count in totals without disclosure.",
    load: async () => {
      const [github, opencollective] = await Promise.all([loadJson("/v1/sponsors.json"), loadJson("/v1/sponsors/opencollective.json")]);
      const rows = [
        ...(github.sponsors || []).map((sponsor) => ({ ...sponsor, platform: "GitHub Sponsors", url: `https://github.com/${encodeURIComponent(sponsor.login || "")}` })),
        ...(opencollective.sponsors || []).map((sponsor) => ({ ...sponsor, platform: "Open Collective", url: `https://opencollective.com/${encodeURIComponent(sponsor.login || "")}` })),
      ].sort((a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)) || (Number(b.totalCents) || 0) - (Number(a.totalCents) || 0));
      return {
        rows,
        note: "Only PUBLIC sponsorship records are listed. Private and unknown-privacy sponsors are included in aggregate totals without identities. Public records link to the sponsor's public profile.",
      };
    },
    columns: [
      { label: "Platform", accessor: (row) => row.platform, format: (value) => value },
      { label: "Sponsor", accessor: (row) => row.name || row.login, link: (row) => row.url },
      { label: "Active", accessor: (row) => row.active, format: (value) => value ? "yes" : "no" },
      { label: "Monthly", accessor: (row) => row.monthlyCents, format: formatCurrencyCents },
      { label: "Total", accessor: (row) => row.totalCents, format: formatCurrencyCents },
      { label: "Started", accessor: (row) => row.startedAt, format: (value) => String(value || "") },
      { label: "Ended", accessor: (row) => row.endedAt, format: (value) => String(value || "") },
    ],
  });

  defs.push({
    id: "funding-options",
    label: "Funding options",
    description: "Active funding methods from bevry.me/fund and github-backers defaults. Defunct services are recorded on Discourse.",
    load: async () => {
      const data = await loadJson("/v1/funding.json");
      return { rows: data.sources || [], note: "Active funding options only. Defunct services, including TideLift, live in the Defunct Services section of the Bevry funding Discourse post." };
    },
    columns: [
      { label: "Option", accessor: (row) => row.label, link: (row) => row.url, format: (value) => String(value || "") },
      { label: "Category", accessor: (row) => row.category, format: (value) => String(value || "") },
      { label: "Status", accessor: (row) => row.status, format: (value) => String(value || "") },
      { label: "Account", accessor: (row) => row.account, format: (value) => String(value || "") },
      { label: "Note", accessor: (row) => row.note, format: (value) => String(value || ""), wrap: true },
    ],
  });

  defs.push({
    id: "billing-years",
    label: "Consulting by year (anonymised)",
    description: "Yearly consulting invoice breakdowns and averages. Only billing/sponsorship details that are not marked public are withheld.",
    load: async () => {
      const data = await loadJson("/v1/billing.json");
      const providers = data.providers || {};
      const selected = isBevry ? [["bevry", providers.bevry]] : Object.entries(providers);
      const rows = [];
      for (const [id, provider] of selected) {
        if (!provider) continue;
        const clientsByYear = new Map((provider.series?.clientsByYear || []).map((row) => [row.year, row]));
        for (const row of provider.series?.invoicesByYear || []) {
          const clientRow = clientsByYear.get(row.year);
          rows.push({
            providerId: id,
            provider: provider.label,
            year: row.year,
            invoices: row.invoices,
            newClients: clientRow?.newClients ?? 0,
            cumulativeClients: clientRow?.count ?? 0,
            billedByCurrency: row.byCurrency,
            active: row.invoices > 0,
          });
        }
      }
      return {
        rows,
        note: `Anonymised aggregates only: client names, contacts, project names, and invoice IDs are never published. Grouped by project relation, not billing entity: Bevry projects are recorded Sponsorship invoices for DocPad/Bevry; consulting on non-Bevry projects belongs to Benjamin Lupton even when invoiced under Bevry Pty Ltd, and sole-trader invoices are not all Bevry work. Yearly averages divide by every year from first to last invoice for each group, including zero-income years. ${selected.map(([, provider]) => provider ? `${provider.label}: ${provider.metrics.averageInvoicesPerCareerYear ?? provider.metrics.averageInvoicesPerSpanYear} invoices per career year over ${provider.metrics.careerYears ?? provider.metrics.spanYears} years; ${provider.metrics.primaryCurrency} ${provider.metrics.averagePrimaryCurrencyPerCareerYear ?? provider.metrics.averagePrimaryCurrencyPerSpanYear} per career year (yearsWithInvoices: ${provider.metrics.yearsWithInvoices ?? "—"})` : "").filter(Boolean).join("; ")}. Amounts stay in their recorded currencies.`,
      };
    },
    columns: [
      { label: "Provider", accessor: (row) => row.provider, format: (value) => String(value || "") },
      { label: "Year", accessor: (row) => row.year, format: (value) => String(value || "") },
      { label: "Invoices", accessor: (row) => row.invoices, format: formatNumber },
      { label: "New clients", accessor: (row) => row.newClients, format: formatNumber },
      { label: "Cumulative clients", accessor: (row) => row.cumulativeClients, format: formatNumber },
      { label: "Billed by currency", accessor: (row) => formatListByCurrency(row.billedByCurrency), wrap: true },
    ],
  });

  defs.push({
    id: "billing-providers",
    label: "Consulting averages (anonymised)",
    description: "Provider-level consulting totals, yearly averages, and currency breakdowns.",
    load: async () => {
      const data = await loadJson("/v1/billing.json");
      const providers = data.providers || {};
      const selected = isBevry ? ["bevry"] : Object.keys(providers);
      const rows = selected.map((id) => {
        const provider = providers[id];
        const averages = provider?.annualAverages || {};
        return {
          providerId: id,
          provider: provider.label,
          providerIds: (provider.providerIds || []).join(", "),
          invoices: provider.metrics.invoices,
          clients: provider.metrics.clients,
          careerYears: provider.metrics.careerYears ?? provider.metrics.spanYears,
          yearsWithInvoices: provider.metrics.yearsWithInvoices,
          invoicesPerCareerYear: averages.invoicesPerCareerYear ?? averages.invoicesPerSpanYear,
          newClientsPerCareerYear: averages.newClientsPerCareerYear ?? averages.newClientsPerSpanYear,
          primaryCurrency: averages.primaryCurrency,
          primaryCurrencyPerCareerYear: averages.primaryCurrencyPerCareerYear ?? averages.primaryCurrencyPerSpanYear,
          byCurrency: provider.byCurrency,
        };
      });
      return {
        rows,
        note: "Yearly averages divide by every year from the first invoice through the last invoice for each billing group, including years with zero income; all-time totals are not annual income. Grouping is by project relation: Bevry projects are recorded Sponsorship invoices for DocPad/Bevry; consulting on non-Bevry projects belongs to Benjamin Lupton even when invoiced under Bevry Pty Ltd, and sole-trader invoices include non-Bevry work. Bevry Pty Ltd shut down on 23 June 2015 (https://medium.com/@balupton/changes-to-bevry-d1e0bd218ccb); ongoing Bevry and Benjamin Lupton work continues under his sole trader. Amounts stay in recorded currencies and are never converted or summed across currencies. Client identities, contacts, projects, and invoice IDs remain private.",
      };
    },
    columns: [
      { label: "Provider", accessor: (row) => row.provider, format: (value) => String(value || "") },
      { label: "Provider IDs", accessor: (row) => row.providerIds, format: (value) => String(value || "") },
      { label: "Invoices", accessor: (row) => row.invoices, format: formatNumber },
      { label: "Clients (anonymised)", accessor: (row) => row.clients, format: formatNumber },
      { label: "Career years (first–last invoice)", accessor: (row) => row.careerYears, format: formatNumber },
      { label: "Years with invoices", accessor: (row) => row.yearsWithInvoices, format: formatNumber },
      { label: "Avg invoices / career year", accessor: (row) => row.invoicesPerCareerYear, format: (value) => String(value ?? "") },
      { label: "Avg new clients / career year", accessor: (row) => row.newClientsPerCareerYear, format: (value) => String(value ?? "") },
      { label: "Primary currency", accessor: (row) => row.primaryCurrency, format: (value) => String(value || "") },
      { label: "Avg primary currency / career year", accessor: (row) => row.primaryCurrencyPerCareerYear, format: (value, row) => formatCurrencyAmount(value, row.primaryCurrency) },
      { label: "By currency", accessor: (row) => Object.entries(row.byCurrency || {}).map(([currency, data]) => `${currency}: ${formatCurrencyAmount(data.total, currency)} all-time / ${formatCurrencyAmount(data.averagePerCareerYear ?? data.averagePerSpanYear, currency)} avg per career year`).join(" · "), wrap: true },
    ],
  });

  defs.push({
    id: "tidelift-packages",
    label: "TideLift packages (defunct)",
    description: "Historical TideLift lifter packages and income. The TideLift lifter program is defunct as of December 2026.",
    load: async () => {
      const data = await loadJson("/v1/tidelift.json");
      return {
        rows: data.packages || [],
        note: `Historical owner-verified snapshot: ${formatNumber(data.metrics?.fundedPackages || 0)} funded packages, ${formatNumber(data.metrics?.totalLiftings || 0)} total liftings, estimated monthly income ${formatCurrencyCents(data.metrics?.estimatedMonthlyIncomeCents || 0)}. TideLift's lifter program is defunct as of December 2026.`,
      };
    },
    columns: [
      { label: "Package", accessor: (row) => row.name, link: (row) => `https://www.npmjs.com/package/${row.name}`, format: (value) => String(value || "") },
      { label: "Platform", accessor: (row) => row.platform, format: (value) => String(value || "") },
      { label: "Estimated monthly income", accessor: (row) => row.estimatedMonthlyIncomeCents, format: formatCurrencyCents },
    ],
  });

  defs.push({
    id: "platform-audience",
    label: "Platform audience impact",
    description: isBevry ? "Audience impact and reach for Bevry's public platforms." : "Audience impact and reach for every public platform.",
    load: async () => {
      const [social, discourse, cloudflare] = await Promise.all([loadJson("/v1/social.json"), loadJson("/v1/discourse.json"), loadJson("/v1/cloudflare.json")]);
      const rows = [];
      const ytChannels = (social.youtube?.channels || []).filter((channel) => !isBevry || channel.id !== "balupton");
      const ytSubscribers = ytChannels.reduce((sum, channel) => sum + (Number(channel.subscribers) || 0), 0);
      const ytVideos = ytChannels.reduce((sum, channel) => sum + (Number(channel.videos) || 0), 0);
      const ytViews = ytChannels.reduce((sum, channel) => sum + (Number(channel.views) || 0), 0);
      const ytListed = (social.youtube?.videos || []).filter((video) => !isBevry || video.channelId !== "balupton").length;
      rows.push({
        platform: "YouTube",
        audience: `${formatNumber(ytSubscribers)} subscribers`,
        content: `${formatNumber(ytVideos)} videos · ${formatNumber(ytListed)} listed with per-video stats`,
        reach: `${formatNumber(ytViews)} total views · avg ${formatNumber(ytVideos ? Math.round(ytViews / ytVideos) : 0)} views/video`,
        details: `${formatNumber(ytChannels.length)} channels`,
        url: "https://www.youtube.com",
      });
      if (!isBevry) {
        const medium = social.medium || {};
        const summary = medium.statsSummary || {};
        rows.push({
          platform: "Medium",
          audience: `${formatNumber(medium.followers || 0)} followers · ${formatNumber(medium.emailSubscribers || 0)} email subscribers`,
          content: `${formatNumber(summary.articleCount || 0)} stories with stats · ${formatNumber(medium.exportSummary?.publishedPostFiles || 0)} exported posts`,
          reach: `${formatNumber(summary.totalViews || 0)} views · ${formatNumber(summary.totalReads || 0)} reads · avg ${formatNumber(summary.averageViewsPerArticle || 0)} views/story`,
          details: `Latest month: ${formatNumber(summary.latestMonth?.views || 0)} views / ${formatNumber(summary.latestMonth?.reads || 0)} reads; ${formatNumber(medium.exportSummary?.draftPostFiles || 0)} drafts`,
          url: "https://medium.com/@balupton",
        });
        const twitch = social.twitch || {};
        rows.push({
          platform: "Twitch",
          audience: `${formatNumber(twitch.followers || 0)} followers`,
          content: "Livestream channel",
          reach: "Current follower count; no public historical series",
          details: `On Twitch since ${twitch.createdAt ? String(twitch.createdAt).slice(0, 10) : "—"}`,
          url: "https://www.twitch.tv/balupton/about",
        });
        const bsky = social.bluesky || {};
        const bskyEng = bsky.engagement || {};
        rows.push({
          platform: "Bluesky",
          audience: `${formatNumber(bsky.followers || 0)} followers · ${formatNumber(bsky.follows || 0)} following`,
          content: `${formatNumber(bsky.posts || 0)} posts`,
          reach: `${formatNumber(bskyEng.total || 0)} engagements (likes/replies/reposts/quotes)`,
          details: `${formatNumber(bskyEng.likes || 0)} likes · ${formatNumber(bskyEng.replies || 0)} replies · ${formatNumber(bskyEng.reposts || 0)} reposts · ${formatNumber(bskyEng.quotes || 0)} quotes · avg ${bskyEng.averagePerPost || 0}/post`,
          url: "https://bsky.app/profile/balupton.bsky.social",
        });
        const inat = social.inaturalist || {};
        const inatEng = inat.engagement || {};
        rows.push({
          platform: "iNaturalist",
          audience: `${formatNumber(inat.species || 0)} species · ${formatNumber(inat.observations || 0)} observations`,
          content: `${formatNumber(inatEng.photos || 0)} photos · ${formatNumber(inat.identifications || 0)} identifications`,
          reach: `${formatNumber(inatEng.faves || 0)} faves · ${formatNumber(inatEng.comments || 0)} comments`,
          details: `${formatNumber(inat.speciesObservedListed || 0)} species in listed observations · ${formatNumber(inat.observationsList?.length || 0)} listed observations`,
          url: "https://www.inaturalist.org/people/balupton",
        });
      }
      rows.push({
        platform: "Discourse",
        audience: `${formatNumber(discourse.metrics?.users || 0)} registered users`,
        content: `${formatNumber(discourse.metrics?.topics || 0)} topics · ${formatNumber(discourse.metrics?.posts || 0)} posts`,
        reach: `${formatNumber(discourse.metrics?.views || 0)} topic views · ${formatNumber(discourse.metrics?.likes || 0)} likes`,
        details: `${formatNumber(discourse.metrics?.activeUsers30Days || 0)} active users in 30 days`,
        url: "https://discourse.bevry.me",
      });
      const cfZones = isBevry ? (cloudflare.zones || []).filter((zone) => ["bevry.me", "bevry.dev", "bevry.stream"].includes(zone.name)) : (cloudflare.zones || []);
      const cfDays = Number(cloudflare.period?.days) || 28;
      const cfRequests = cfZones.reduce((sum, zone) => sum + (Number(zone.requests) || 0), 0);
      const cfPageViews = cfZones.reduce((sum, zone) => sum + (Number(zone.pageViews) || 0), 0);
      const cfUniqueVisitorDays = cfZones.reduce((sum, zone) => sum + (Number(zone.uniqueVisitorDays) || 0), 0);
      rows.push({
        platform: "Web (Cloudflare)",
        audience: `${formatNumber(Math.round(cfUniqueVisitorDays / cfDays))} avg daily unique visitors`,
        content: `${formatNumber(cfZones.length)} domains`,
        reach: `${formatNumber(cfRequests)} requests · ${formatNumber(cfPageViews)} page views`,
        details: `${cfDays}-day window (${cloudflare.period?.from || ""} to ${cloudflare.period?.to || ""})`,
        url: "https://www.cloudflare.com",
      });
      return {
        rows,
        note: "Audience details are recorded from each public platform or owner-verified creator page. Only non-public billing and sponsorship details are withheld.",
      };
    },
    columns: [
      { label: "Platform", accessor: (row) => row.platform, link: (row) => row.url, format: (value) => String(value || "") },
      { label: "Audience", accessor: (row) => row.audience, wrap: true },
      { label: "Content", accessor: (row) => row.content, wrap: true },
      { label: "Reach / engagement", accessor: (row) => row.reach, wrap: true },
      { label: "Details", accessor: (row) => row.details, wrap: true },
    ],
  });

  return defs;
}

async function initDatasets() {
  const root = document.getElementById("dataset-explorer");
  if (!root) return;
  const site = document.body.dataset.site === "balupton" ? "balupton" : "bevry";
  const defs = buildDatasetDefs(site);
  const tabsEl = document.getElementById("dataset-tabs");
  const searchEl = document.getElementById("dataset-search");
  const countEl = document.getElementById("dataset-count");
  const noteEl = document.getElementById("dataset-note");
  const tableEl = document.getElementById("dataset-table");
  const theadEl = tableEl.querySelector("thead");
  const tbodyEl = tableEl.querySelector("tbody");
  const state = { activeId: defs[0]?.id || null, rows: [], loaded: new Map(), sortIndex: null, sortDirection: 1, filter: "" };
  const loadedCounts = new Map();
  function currentDef() {
    return defs.find((def) => def.id === state.activeId);
  }
  function formatCell(column, row) {
    const raw = column.accessor(row);
    const text = column.format ? column.format(raw, row) : String(raw ?? "");
    return { raw, text: String(text ?? "") };
  }
  function renderTabs() {
    tabsEl.innerHTML = defs
      .map((def) => {
        const count = loadedCounts.has(def.id) ? ` <span>${formatNumber(loadedCounts.get(def.id))}</span>` : "";
        return `<button type="button" role="tab" aria-selected="${def.id === state.activeId}" class="${def.id === state.activeId ? "is-active" : ""}" data-dataset-tab="${escapeHtml(def.id)}">${escapeHtml(def.label)}${count}</button>`;
      })
      .join("");
  }
  function renderTable() {
    const def = currentDef();
    if (!def) return;
    const query = state.filter.trim().toLowerCase();
    let rows = state.rows.filter((row) => {
      if (!query) return true;
      return def.columns.some((column) => {
        const { raw, text } = formatCell(column, row);
        return String(raw ?? "").toLowerCase().includes(query) || text.toLowerCase().includes(query);
      });
    });
    if (state.sortIndex != null && def.columns[state.sortIndex]) {
      const column = def.columns[state.sortIndex];
      rows = [...rows].sort((a, b) => {
        const left = column.accessor(a);
        const right = column.accessor(b);
        const leftNumber = Number(left);
        const rightNumber = Number(right);
        const comparison = Number.isFinite(leftNumber) && Number.isFinite(rightNumber)
          ? leftNumber - rightNumber
          : String(left ?? "").localeCompare(String(right ?? ""));
        return comparison * state.sortDirection;
      });
    }
    theadEl.innerHTML = `<tr>${def.columns.map((column, index) => `<th scope="col"><button type="button" data-dataset-sort="${index}">${escapeHtml(column.label)}${state.sortIndex === index ? (state.sortDirection > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr>`;
    if (!rows.length) {
      tbodyEl.innerHTML = `<tr><td colspan="${def.columns.length}" class="muted">No rows match this search.</td></tr>`;
    } else {
      tbodyEl.innerHTML = rows
        .map((row) => `<tr>${def.columns.map((column) => {
          const { text } = formatCell(column, row);
          const href = column.link ? column.link(row) : null;
          const content = href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(text)}</a>` : escapeHtml(text);
          return `<td${column.wrap ? ' class="wrap"' : ""}>${content}</td>`;
        }).join("")}</tr>`)
        .join("");
    }
    countEl.textContent = query
      ? `Showing ${formatNumber(rows.length)} of ${formatNumber(state.rows.length)} rows`
      : `Showing all ${formatNumber(state.rows.length)} rows`;
    noteEl.textContent = state.note || "";
  }
  async function selectDataset(id) {
    state.activeId = id;
    state.sortIndex = null;
    state.sortDirection = 1;
    renderTabs();
    const def = currentDef();
    if (!def) return;
    tbodyEl.innerHTML = `<tr><td colspan="${def.columns.length}" class="muted">Loading dataset…</td></tr>`;
    noteEl.textContent = def.description || "";
    countEl.textContent = "Loading…";
    try {
      if (!state.loaded.has(id)) state.loaded.set(id, await def.load());
      const result = state.loaded.get(id);
      state.rows = result.rows || [];
      state.note = result.note || def.description || "";
      loadedCounts.set(id, state.rows.length);
      renderTabs();
      renderTable();
    } catch (error) {
      state.rows = [];
      state.note = "";
      theadEl.innerHTML = "";
      tbodyEl.innerHTML = `<tr><td class="muted">Could not load this dataset: ${escapeHtml(error?.message || String(error))}</td></tr>`;
      countEl.textContent = "Unavailable";
      noteEl.textContent = "";
    }
  }
  tabsEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-dataset-tab]");
    if (button) selectDataset(button.dataset.datasetTab);
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest("[data-dataset-jump]");
    if (!link) return;
    const targetId = link.dataset.datasetJump;
    if (!defs.some((def) => def.id === targetId)) return;
    event.preventDefault();
    const filter = link.dataset.datasetFilter || "";
    state.filter = filter;
    searchEl.value = filter;
    selectDataset(targetId).then(() => {
      document.getElementById("datasets")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  tableEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-dataset-sort]");
    if (!button) return;
    const index = Number(button.dataset.datasetSort);
    if (state.sortIndex === index) state.sortDirection *= -1;
    else {
      state.sortIndex = index;
      state.sortDirection = 1;
    }
    renderTable();
  });
  searchEl.addEventListener("input", () => {
    state.filter = searchEl.value;
    renderTable();
  });
  await selectDataset(state.activeId);
}

function initHome() {
  document.body.dataset.page = "home";
  state.theme = "auto";
  loadSummary();
  loadSponsors();
  loadCrates();
  updatePreviews();
  initDatasets();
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

if (document.body.dataset.page === "preview") {
  initPreview();
} else {
  initHome();
}
