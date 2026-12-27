// Landing page and owner preview interactions for impact.
// Public page: live metrics, funding options, sponsor lists, social reach, and interactive inline SVG banners.
// Owner preview: design/theme gallery generated after server-side bevry-auth gating.

const SITE_ORIGIN = "https://impact.bevry.me";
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
};

function panelConfig(scope, panelId) {
  const kind = scope.startsWith("npm/") ? "npm" : scope.startsWith("repos/") ? "repo" : scope.startsWith("sponsors") ? "sponsors" : "discourse";
  return PANEL_SERIES[kind]?.[panelId] || null;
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
  const parameters = new URLSearchParams({ design, theme });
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
      const currencies = Object.entries(provider.byCurrency || {})
        .map(([currency, row]) => {
          const unpaid = row.unpaidTotal ? ` · ${formatCurrencyAmount(row.unpaidTotal, currency)} unpaid` : "";
          return `<li><span>${escapeHtml(currency)}</span><strong>${escapeHtml(formatCurrencyAmount(row.total, currency))}</strong><em>${formatNumber(row.invoices)} invoice${row.invoices === 1 ? "" : "s"}${escapeHtml(unpaid)}</em></li>`;
        })
        .join("");
      const services = Object.keys(provider.services || {});
      return `<article class="billing-card">
        <h4>${escapeHtml(provider.label || "Provider")} <span class="muted">· provider id ${escapeHtml((provider.providerIds || []).join(", "))}</span></h4>
        <div class="stat-row">
          <div><strong>${formatNumber(metrics.invoices)}</strong><span>invoices</span></div>
          <div><strong>${formatNumber(metrics.clients)}</strong><span>clients (anonymised)</span></div>
          <div><strong>${escapeHtml(`${metrics.firstYear || "—"}–${metrics.lastYear || "—"}`)}</strong><span>years active</span></div>
        </div>
        <ul class="billing-currency">${currencies}</ul>
        <p class="muted small">Services: ${escapeHtml(services.join(", ") || "—")}. ${formatNumber(metrics.unpaidInvoices || 0)} unpaid invoice${metrics.unpaidInvoices === 1 ? "" : "s"}. Amounts stay in their recorded currencies and are never converted.</p>
      </article>`;
    })
    .join("");
  setHtml("billing-providers", html);
}

function renderRankList(id, items, valueKey, formatValue, suffix = "") {
  setHtml(
    id,
    items
      .map((item) => `<li><span>${escapeHtml(item.name)}</span><strong>${escapeHtml(formatValue(item[valueKey]))}${suffix}</strong></li>`)
      .join(""),
  );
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
    renderRankList("top-bevry-packages", topPackages.filter((pkg) => pkg.scope === "bevryme").slice(0, 4), "downloads", formatCompact);
    renderRankList("top-balupton-packages", topPackages.filter((pkg) => pkg.scope === "balupton").slice(0, 4), "downloads", formatCompact);
    renderRankList("top-repositories", (highlights.topRepositories || []).slice(0, 4), "stars", formatNumber, " ★");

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
      setText("yt-subscribers", formatNumber(channels.reduce((sum, channel) => sum + (Number(channel.subscribers) || 0), 0)));
      setText("yt-videos", formatNumber(channels.reduce((sum, channel) => sum + (Number(channel.videos) || 0), 0)));
      setText("yt-views", formatNumber(channels.reduce((sum, channel) => sum + (Number(channel.views) || 0), 0)));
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
      setText("medium-recent-count", formatNumber(social.medium.recentArticleCount || 0));
      setText("medium-latest", social.medium.latestPublishedAt ? formatMonthYear(social.medium.latestPublishedAt) : "—");
      const articles = (social.medium.recentArticles || []).slice(0, 4);
      if (articles.length) {
        setHtml(
          "medium-articles",
          articles
            .map((article) => `<li><a href="${escapeHtml(article.url)}" target="_blank" rel="noreferrer">${escapeHtml(article.title || "Article")}</a> <span class="muted">${article.publishedAt ? formatDateLabel(article.publishedAt, { day: undefined }) : ""}</span></li>`)
            .join(""),
        );
      }
    }
    if (social?.bluesky) {
      setText("bsky-followers", social.bluesky.followers != null ? formatNumber(social.bluesky.followers) : "—");
      setText("bsky-posts", social.bluesky.posts != null ? formatNumber(social.bluesky.posts) : "—");
    }
    if (social?.inaturalist) {
      setText("inat-observations", social.inaturalist.observations != null ? formatNumber(social.inaturalist.observations) : "—");
      setText("inat-species", social.inaturalist.species != null ? formatNumber(social.inaturalist.species) : "—");
    }
    if (data.metrics.tidelift?.metrics) {
      const tidelift = data.metrics.tidelift.metrics;
      setText("funding-tidelift-monthly", formatCurrencyCents(tidelift.estimatedMonthlyIncomeCents || 0));
      setText("funding-tidelift-packages", formatNumber(tidelift.fundedPackages || 0));
      setText("funding-tidelift-receipts", formatCurrencyCents(tidelift.receiptsVisibleTotalCents || 0));
      setText(
        "funding-tidelift-meta",
        `Estimated monthly income · last pay ${tidelift.lastPayDate || "—"} · next pay ${tidelift.nextPayDate || "—"} · ${formatNumber(tidelift.visibleReceiptCount || 0)} Hyperwallet entries in the visible date range.`,
      );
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

function initHome() {
  document.body.dataset.page = "home";
  state.theme = "auto";
  loadSummary();
  loadSponsors();
  loadCrates();
  updatePreviews();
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
