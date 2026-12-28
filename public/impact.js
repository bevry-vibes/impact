(function () {
  const { esc, num, money, siteData, sparkline, barChart, lineChart } = window.MockupCommon;
  const M = window.IMPACT_MOCKUP;
  function detectDefaultCurrency() {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    let region = "";
    try { region = new Intl.Locale(navigator.language || "en").region || ""; } catch {}
    if (!region && /[-_](AU|US)$/i.test(navigator.language || "")) region = (navigator.language || "").slice(-2).toUpperCase();
    if (tz.startsWith("Australia/") || region === "AU") return "AUD";
    if (tz.startsWith("America/") || region === "US") return "USD";
    return "original";
  }
  function normalizeCurrency(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    if (raw.toLowerCase() === "original") return "original";
    const upper = raw.toUpperCase();
    return upper === "USD" || upper === "AUD" ? upper : null;
  }
  function normalizeTimeframe(value) {
    const raw = String(value || "").trim().toLowerCase();
    if (raw === "active") return "active";
    if (raw === "rolling12" || raw === "rolling-12-months" || raw === "rolling") return "rolling12";
    if (raw === "lifespan") return "lifespan";
    return null;
  }
  function readFilterStateFromUrl() {
    const params = new URLSearchParams(location.search);
    return {
      currency: normalizeCurrency(params.get("currency")) || detectDefaultCurrency(),
      incomeTimeframe: normalizeTimeframe(params.get("timeframe")) || "active",
    };
  }
  const syntheticFilterState = readFilterStateFromUrl();
  const OWNER_EMAILS = ["b@lupton.cc", "b@bevry.me"];
  const state = { site: document.body.dataset.hostSite || "balupton", activeEco: null, drawerTimeframe: null, drawerCurrency: null, incomeTimeframe: syntheticFilterState.incomeTimeframe, currency: syntheticFilterState.currency, owner: null, ownerBilling: null };
  const $ = (id) => document.getElementById(id);
  function incomeTimeline(series, isMoney, label) {
    const pts = series || [];
    if (!pts.length) return "";
    const W = 260, H = 54, left = 4, right = 4, bottom = 14, top = 4;
    const max = Math.max(...pts.map((p) => Number(p.value) || 0), 1);
    const step = (W - left - right) / pts.length;
    const barW = Math.max(4, step - 2);
    const bars = pts.map((p, i) => {
      const value = Number(p.value) || 0;
      const h = value > 0 ? Math.max(4, (value / max) * (H - top - bottom)) : 2;
      const x = left + i * step + 1;
      const y = H - bottom - h;
      return `<rect class="${value > 0 ? "bar" : "zero"}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5"><title>${esc(p.label)}: ${isMoney ? money(value) : num(value)}</title></rect>`;
    }).join("");
    return `<div class="income-timeline" aria-label="${esc(label)} 2007 to 2026"> <svg viewBox="0 0 ${W} ${H}" width="100%" height="54" role="img">${bars}<text x="${left}" y="${H - 2}" font-size="9" fill="currentColor" fill-opacity=".65">2007</text><text x="${W - right}" y="${H - 2}" text-anchor="end" font-size="9" fill="currentColor" fill-opacity=".65">2026</text></svg></div>`;
  }
  const compact = (value) => {
    const v = Number(value) || 0;
    if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B";
    if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
    return String(Math.round(v));
  };
  const fmtAmount = (amount) => Number(amount).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2, maximumFractionDigits: 2 });
  const fmtCurrency = (item) => `${item.currency} ${fmtAmount(item.amount)}`;
  const fmtCurrencyList = (items) => (items || []).map(fmtCurrency).join(" · ");
  const RATE_RANGES = {
    "billing-bevry": "2013-2014",
    "coda-packs-income": "2022-2026",
    tidelift: "2022-2026",
    "employee-platform-interactive": "2008-2009",
    "employee-news-corp-cxc": "2017-2017",
    "sponsors-github": "2019-2026",
    "sponsors-opencollective": "2016-2026",
    "sponsors-thanksdev": "2022-2026",
    "sponsors-liberapay": "2022-2026",
  };
  const DEFAULT_RATE_RANGE = "2007-2026";
  function rateRangeFor(eco, tfKey) {
    if (!eco) return DEFAULT_RATE_RANGE;
    if (tfKey === "active") return eco.id === "coda-packs-income" ? "2025-2025" : "2026-2026";
    if (tfKey === "rolling12") return ["coda-packs-income", "sponsors-thanksdev"].includes(eco.id) ? "2025-2026" : "2026-2026";
    return RATE_RANGES[eco.id] || DEFAULT_RATE_RANGE;
  }
  function averageHistoricalRate(currency, range) {
    if (currency === "USD") return 1;
    const [start, end] = String(range || DEFAULT_RATE_RANGE).split("-").map(Number);
    let total = 0, count = 0;
    for (let year = start; year <= end; year += 1) {
      const row = M.exchangeRates?.byYear?.[String(year)];
      if (row && row[currency]) { total += row[currency]; count += 1; }
    }
    return count ? total / count : 1;
  }
  function convertAmount(amount, from, to, range) {
    const value = Number(amount) || 0;
    if (!to || to === "original" || from === to) return value;
    return value * averageHistoricalRate(to, range) / averageHistoricalRate(from, range);
  }
  const MONEY_RE = /(AUD|USD|EUR|GBP|CAD)\s?([\d,]+(?:\.\d+)?)|\$([\d,]+(?:\.\d+)?)/g;
  function formatMoney(amount, currency) {
    return `${currency} ${(Number(amount) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  function convertMoneyText(text, target, range) {
    if (!text || !target || target === "original") return text;
    return String(text).replace(MONEY_RE, (match, code, number, dollarNumber) => {
      const from = code || "USD";
      const value = Number(String(number || dollarNumber).replace(/,/g, ""));
      return formatMoney(convertAmount(value, from, target, range), target);
    });
  }
  function sumConvertedAmounts(amounts, target, range) {
    if (!target || target === "original" || !amounts || !amounts.length) return null;
    return amounts.reduce((sum, item) => sum + convertAmount(item.amount, item.currency, target, range), 0);
  }
  function isBillingIncomeEco(eco) {
    return Boolean(eco && eco.category === "income" && (eco.id.startsWith("billing-") || eco.id.startsWith("consulting-")));
  }
  function detailUrlFor(eco, tfKey = state.drawerTimeframe || state.incomeTimeframe) {
    if (!eco) return "/record";
    if (eco.category === "income") return `/record?kind=income&id=${encodeURIComponent(eco.id)}&timeframe=${encodeURIComponent(tfKey)}`;
    if (eco.id === "slides-decks") return "/record?kind=education&id=slides";
    if (eco.id.startsWith("education-")) return `/record?kind=education&id=${encodeURIComponent(eco.id)}`;
    return `/record?kind=ecosystem&id=${encodeURIComponent(eco.id)}`;
  }
  function syncFilterHistory(mode = "push") {
    try {
      const url = new URL(location.href);
      url.searchParams.set("currency", state.currency);
      url.searchParams.set("timeframe", state.incomeTimeframe);
      history[mode === "replace" ? "replaceState" : "pushState"]({ currency: state.currency, timeframe: state.incomeTimeframe }, "", url);
    } catch {}
  }
  function applyFiltersFromUrl() {
    const next = readFilterStateFromUrl();
    state.currency = next.currency;
    state.incomeTimeframe = next.incomeTimeframe;
    renderAll();
    if (state.activeEco) openEco(state.activeEco);
  }
  function displayCurrencyFor(eco, tf, currencyOverride = state.currency) {
    if (currencyOverride !== "original") return currencyOverride;
    if (isBillingIncomeEco(eco)) return tf?.amounts?.[0]?.currency || "USD";
    return null;
  }
  function convertedCardValue(eco, tfKey, tf, currencyOverride = state.currency) {
    const target = displayCurrencyFor(eco, tf, currencyOverride);
    if (!target) return tf?.value || "";
    const converted = sumConvertedAmounts(tf?.amounts, target, rateRangeFor(eco, tfKey));
    return converted == null ? (tf?.value || "Not recorded") : formatMoney(converted, target);
  }
  function cardAmountsBreakdown(tf) {
    const amounts = tf?.amounts || [];
    return amounts.length > 1 ? amounts.map((item) => `${item.currency} ${fmtAmount(item.amount)}`).join(" · ") : "";
  }
  function convertCardText(text, eco, tfKey, currencyOverride = state.currency) {
    if (currencyOverride === "original") return text;
    return convertMoneyText(text, currencyOverride, rateRangeFor(eco, tfKey));
  }
  function renderOwnerButton() {
    const button = $("owner-access-button");
    if (!button) return;
    button.textContent = state.owner ? `Owner · ${state.owner.email}` : "Owner sign in";
    button.classList.toggle("is-owner", Boolean(state.owner));
  }
  function renderOwnerModal(statusMessage = "", statusClass = "") {
    const modal = $("owner-modal");
    if (!modal) return;
    if (state.owner) {
      modal.innerHTML = `
        <div class="om-head"><div><div class="kicker">Owner access</div><h3 id="owner-modal-title">Signed in</h3></div><button type="button" class="om-close" id="owner-modal-close" aria-label="Close">×</button></div>
        <p>Signed in as <strong>${esc(state.owner.email)}</strong>.</p>
        <div class="om-actions"><button type="button" class="btn" data-owner-logout>Sign out</button></div>
        <p class="note">b@lupton.cc and b@bevry.me behave the same.</p>`;
      return;
    }
    modal.innerHTML = `
      <div class="om-head"><div><div class="kicker">Owner access</div><h3 id="owner-modal-title">Owner sign in</h3></div><button type="button" class="om-close" id="owner-modal-close" aria-label="Close">×</button></div>
      <p>Sign in with <strong>b@lupton.cc</strong> or <strong>b@bevry.me</strong>.</p>
      <form class="om-form" id="owner-login-form">
        <label for="owner-email-input">Owner email</label>
        <input id="owner-email-input" name="email" type="email" required autocomplete="email" placeholder="b@lupton.cc or b@bevry.me">
        <button type="submit" class="btn primary">Email me a sign-in link</button>
      </form>
      <p id="owner-login-status" class="om-status ${esc(statusClass)}" role="status" aria-live="polite">${statusMessage}</p>
`;
  }
  function openOwnerModal() {
    renderOwnerModal();
    document.body.classList.add("owner-modal-open");
    $("owner-email-input")?.focus();
  }
  function closeOwnerModal() {
    document.body.classList.remove("owner-modal-open");
  }
  async function submitOwnerLogin(event) {
    event.preventDefault();
    const input = $("owner-email-input");
    const status = $("owner-login-status");
    const email = String(input?.value || "").trim().toLowerCase();
    if (status) { status.className = "om-status"; status.textContent = ""; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (status) { status.className = "om-status error"; status.textContent = "Enter a valid email address."; }
      return;
    }
    if (status) status.textContent = "Requesting sign-in link…";
    const production = document.body.dataset.production === "true";
    let endpointHandled = false;
    if (/^https?:$/.test(location.protocol)) {
      try {
        const response = await fetch("/api/auth/request", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, returnTo: location.pathname + location.search }),
        });
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          endpointHandled = true;
          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            if (status) { status.className = "om-status error"; status.textContent = data.error || `Sign-in request failed (HTTP ${response.status}).`; }
            return;
          }
          if (data.devLink) {
            if (status) {
              status.className = "om-status success";
              status.innerHTML = `Local Worker sign-in link ready: <a href="${esc(data.devLink)}">Open sign-in link ↗</a>`;
            }
            return;
          }
          if (status) { status.className = "om-status success"; status.textContent = data.message || "If that address is the owner, a sign-in link has been sent."; }
          return;
        }
        if (production) {
          if (status) { status.className = "om-status error"; status.textContent = `Sign-in service unavailable (HTTP ${response.status}).`; }
          return;
        }
      } catch {
        if (production) {
          if (status) { status.className = "om-status error"; status.textContent = "Could not reach the sign-in service. Please try again."; }
          return;
        }
        // Static preview / no Worker origin: fall through to local mock session.
      }
    }
    if (!endpointHandled) {
      if (OWNER_EMAILS.includes(email)) {
        const owner = { email, name: "Benjamin Lupton", method: "local-preview" };
        state.owner = owner;
        try { sessionStorage.setItem("impact_mockup_owner", JSON.stringify(owner)); } catch {}
        renderOwnerButton();
        renderOwnerModal("Signed in with a local mockup preview session.", "success");
        renderAll();
        if (state.activeEco) openEco(state.activeEco);
      } else {
        if (status) { status.className = "om-status success"; status.textContent = "If that address is the owner, a sign-in link has been sent."; }
      }
    }
  }
  async function signOutOwner() {
    if (state.owner?.method === "bevry-auth" && state.owner.logoutFormToken && /^https?:$/.test(location.protocol)) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: state.owner.logoutFormToken }),
        });
      } catch {}
    }
    try { sessionStorage.removeItem("impact_mockup_owner"); } catch {}
    state.owner = null;
    state.ownerBilling = null;
    renderOwnerButton();
    renderOwnerModal("Signed out.", "success");
    renderAll();
    if (state.activeEco) openEco(state.activeEco);
  }
  async function loadOwnerBilling() {
    if (!state.owner || state.owner.method !== "bevry-auth" || !/^https?:$/.test(location.protocol)) {
      state.ownerBilling = null;
      return;
    }
    try {
      const response = await fetch("/api/owner/billing", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (response.ok) {
        state.ownerBilling = await response.json().catch(() => null);
      }
    } catch {}
    if (state.activeEco) openEco(state.activeEco);
  }
  async function loadOwnerSession() {
    if (/^https?:$/.test(location.protocol)) {
      try {
        const response = await fetch("/api/auth/session", { credentials: "same-origin", headers: { Accept: "application/json" } });
        const contentType = response.headers.get("content-type") || "";
        if (response.ok && contentType.includes("application/json")) {
          const data = await response.json().catch(() => ({}));
          if (data.authenticated && data.account) {
            state.owner = {
              email: data.account.email,
              name: data.account.name || "Benjamin Lupton",
              method: "bevry-auth",
              logoutFormToken: data.logoutFormToken,
            };
            renderOwnerButton();
            loadOwnerBilling();
            return;
          }
        }
      } catch {}
    }
    try {
      const saved = sessionStorage.getItem("impact_mockup_owner");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && OWNER_EMAILS.includes(parsed.email)) {
          state.owner = { email: parsed.email, name: parsed.name || "Benjamin Lupton", method: "local-preview" };
        }
      }
    } catch {}
    renderOwnerButton();
  }
  function billingDetailHtml(eco) {
    const def = M.billingDetails;
    const map = def?.cardMap?.[eco.id];
    if (!map) return "";
    if (!state.owner) {
      return `<section class="owner-billing-locked"><div class="ob-title">Owner billing data <span class="owner-only-badge">Owner only</span></div><p>Sign in to see billing detail.</p><button type="button" class="btn" data-owner-open>Owner sign in</button></section>`;
    }
    const provider = def.providers?.[map.provider];
    if (!provider) return "";
    const service = provider.services?.[map.service];
    const currencyTotals = Object.entries(provider.byCurrency || {}).map(([code, row]) => `<div class="ob-stat"><span>${esc(code)} all-time</span><strong>${esc(code)} ${fmtAmount(row.total)}</strong><span>${num(row.invoices)} invoices</span></div>`).join("");
    const serviceRows = Object.entries(provider.services || {}).map(([name, row]) => `<tr class="${name === map.service ? "is-selected" : ""}"><td>${esc(name)}</td><td>${num(row.invoices)}</td><td>${esc(Object.entries(row.byCurrency || {}).map(([code, amount]) => `${code} ${fmtAmount(amount)}`).join(" · ") || "—")}</td></tr>`).join("");
    const yearRows = (provider.series?.invoicesByYear || []).filter((row) => row.invoices > 0 || Object.keys(row.byCurrency || {}).length).map((row) => `<tr><td>${esc(row.year)}</td><td>${num(row.invoices)}</td><td>${esc(Object.entries(row.byCurrency || {}).map(([code, amount]) => `${code} ${fmtAmount(amount)}`).join(" · ") || "—")}</td></tr>`).join("");
    return `<section class="owner-billing-detail">
      <div class="ob-title">Owner billing detail <span class="owner-only-badge">Owner only</span></div>
      <p class="ob-note">Source: <a href="${esc(def.source.url)}" target="_blank" rel="noreferrer">${esc(def.source.label)}</a> · signed in as ${esc(state.owner.email)}</p>
      <div class="ob-section"><h4>Provider summary · ${esc(provider.label)}</h4><div class="ob-grid">
        <div class="ob-stat"><span>Invoices</span><strong>${num(provider.metrics.invoices)}</strong></div>
        <div class="ob-stat"><span>Clients</span><strong>${num(provider.metrics.clients)}</strong></div>
        <div class="ob-stat"><span>Invoice years</span><strong>${esc(provider.metrics.firstInvoiceYear || "—")}–${esc(provider.metrics.lastInvoiceYear || "—")}</strong></div>
        <div class="ob-stat"><span>Career span</span><strong>${esc(provider.metrics.firstYear || "—")}–${esc(provider.metrics.lastYear || "—")}</strong></div>
        ${currencyTotals}
      </div></div>
      <div class="ob-section"><h4>Service · ${esc(map.service)}</h4><div class="ob-grid">
        <div class="ob-stat"><span>Service row</span><strong>${esc(map.service)}</strong></div>
        <div class="ob-stat"><span>Invoices</span><strong>${num(service?.invoices || 0)}</strong></div>
        <div class="ob-stat" style="grid-column:1/-1"><span>Recorded currencies</span><strong>${esc(Object.entries(service?.byCurrency || {}).map(([code, amount]) => `${code} ${fmtAmount(amount)}`).join(" · ") || "—")}</strong></div>
      </div></div>
      <div class="ob-section"><h4>Provider service rows</h4><div class="ob-table-wrap"><table><thead><tr><th>Service</th><th>Invoices</th><th>Currencies</th></tr></thead><tbody>${serviceRows}</tbody></table></div></div>
      <div class="ob-section"><h4>Yearly provider data (${esc(provider.metrics.firstYear)}–${esc(provider.metrics.lastYear)})</h4><div class="ob-table-wrap"><table><thead><tr><th>Year</th><th>Invoices</th><th>Amounts by currency</th></tr></thead><tbody>${yearRows || '<tr><td colspan="3">—</td></tr>'}</tbody></table></div></div>
      ${(() => {
        const ownerProvider = state.ownerBilling?.providers?.[map.provider];
        if (!state.ownerBilling) return '<div class="ob-section"><h4>Clients</h4><p class="ob-note">Loading client aggregates…</p></div>';
        if (!ownerProvider?.clients?.length) return '<div class="ob-section"><h4>Clients</h4><p class="ob-note">No client aggregates available.</p></div>';
        const rows = ownerProvider.clients.map((client) => {
          const currencies = Object.entries(client.byCurrency || {}).map(([code, row]) => `${code} ${fmtAmount(row.total)}`).join(" · ");
          const services = Object.keys(client.services || {}).join(", ");
          const years = client.firstYear === client.lastYear ? client.firstYear : `${client.firstYear}–${client.lastYear}`;
          return `<tr><td><strong>${esc(client.name)}</strong>${client.projects?.length ? `<div style="color:var(--muted);font-size:9.5px">${esc(client.projects.join(", "))}</div>` : ""}</td><td>${num(client.invoices)}</td><td>${esc(years || "—")}</td><td>${esc(currencies || "—")}</td><td>${esc(services || "—")}</td></tr>`;
        }).join("");
        return `<div class="ob-section"><h4>Clients · ${esc(provider.label)} (${num(ownerProvider.clients.length)}) <span class="owner-only-badge">Owner only</span></h4><div class="ob-table-wrap"><table><thead><tr><th>Client</th><th>Invoices</th><th>Years</th><th>Recorded currencies</th><th>Services</th></tr></thead><tbody>${rows}</tbody></table></div><p class="ob-note">Owner-only client aggregates · contacts and invoice IDs omitted.</p></div>`;
      })()}
      
    </section>`;
  }
  function cardHtml(eco) {
    if (eco.category === "income") {
      const timeframe = (M.incomeTimeframes || []).find((item) => item.id === state.incomeTimeframe) || (M.incomeTimeframes || [])[1];
      const tf = eco.timeframes?.[state.incomeTimeframe];
      if (!tf) {
        return `<button type="button" class="node income income-card is-violation" data-eco="${esc(eco.id)}" data-timeframe="violation">
          <div class="n-top"><span class="n-name">${esc(eco.name)}</span><span class="n-metric">Timeframe violation</span></div>
          <div class="n-value">Missing</div>
          <div class="n-sub">This source has no “${esc(timeframe?.label || state.incomeTimeframe)}” value.</div>
        </button>`;
      }
      const isMoney = !eco.id.startsWith("billing-") && !eco.id.startsWith("consulting-");
      const hasSeries = Array.isArray(eco.series) && eco.series.length > 0;
      const chartHtml = state.incomeTimeframe === "lifespan"
        ? hasSeries ? incomeTimeline(eco.series, isMoney, eco.name) : `<div class="timeline-note">No yearly series</div>`
        : `<div class="tf-card-note">${esc(timeframe?.scope || "")}</div>`;
      const status = eco.statusLabel ? `<span class="status-pill ${esc(eco.status || "inactive")}">${esc(eco.statusLabel)}</span>` : "";
      const disabledClass = eco.status === "defunct" || eco.status === "inactive" ? `is-${eco.status}` : "";
      const isBilling = isBillingIncomeEco(eco);
      const displayValue = convertedCardValue(eco, state.incomeTimeframe, tf);
      const rawSub = isBilling ? tf.sub.replace(/\s*·\s*also\b.*$/i, "") : tf.sub;
      const displaySub = convertCardText(rawSub, eco, state.incomeTimeframe);
      const breakdown = isBilling ? cardAmountsBreakdown(tf) : "";
      return `<button type="button" class="node income income-card ${disabledClass}" data-eco="${esc(eco.id)}" data-timeframe="${esc(state.incomeTimeframe)}">
        <div class="n-top"><span class="n-name">${esc(eco.name)}</span><span class="n-metric">${esc(tf.metric)}</span></div>
        <div class="n-value">${esc(displayValue)}</div>
        ${breakdown ? `<div class="currency-breakdown">${esc(breakdown)}</div>` : ""}
        <div class="n-sub">${esc(displaySub)}</div>
        ${status}
        ${chartHtml}
        ${state.incomeTimeframe === "lifespan" && hasSeries ? `<div class="timeline-note">Lifespan series · 2007–2026</div>` : ""}
      </button>`;
    }
    const range = eco.id === "coda-packs" ? "2025-2025" : "2026-2026";
    const displayValue = convertMoneyText(eco.value, state.currency, range);
    const displaySub = convertMoneyText(eco.sub, state.currency, range);
    const hasSeries = Array.isArray(eco.series) && eco.series.length > 0;
    const chartHtml = hasSeries ? `<div class="n-spark">${sparkline(eco.series, { label: eco.name + " trend" })}</div>` : "";
    return `<button type="button" class="node ${eco.category}" data-eco="${esc(eco.id)}">
      <div class="n-top"><span class="n-name">${esc(eco.name)}</span></div>
      <div class="n-value-row"><span class="n-value">${esc(displayValue)}</span><span class="n-metric">${esc(eco.metric)}</span></div>
      <div class="n-sub">${esc(displaySub)}</div>
      ${chartHtml}
      ${eco.seriesNote ? `<div class="n-note">${esc(eco.seriesNote)}</div>` : ""}
    </button>`;
  }
  function auditIncomeTimeframes() {
    const expected = state.incomeTimeframe;
    const cards = [...document.querySelectorAll("#income-columns .income-card")];
    const violations = cards.filter((card) => card.dataset.timeframe !== expected);
    if (violations.length) {
      const timeframe = (M.incomeTimeframes || []).find((item) => item.id === expected) || { title: expected, scope: "" };
      console.error(`Timeframe rule violation: ${violations.length} of ${cards.length} income cards do not use “${timeframe.title}” (${timeframe.scope}).`, violations.map((card) => card.dataset.eco));
    }
  }
  function renderDetails(view) {
    const d = view.all.siteDetails[state.site];
    const head = (cols) => `<li class="detail-columns">${cols.map((col) => `<span>${esc(col)}</span>`).join("")}</li>`;
    const row = (cells) => `<li>${cells.map((cell, index) => index === 0 ? `<span>${esc(cell)}</span>` : `<strong>${esc(cell)}</strong>`).join("")}</li>`;
    const total = (cells) => `<p class="detail-foot">${cells.map((cell, index) => index === 0 ? `<span><strong>${esc(cell[0])}</strong> ${esc(cell[1])}</span>` : `<span><strong>${esc(cell)}</strong></span>`).join("")}</p>`;
    const pkgRows = d.topPackages.map((pkg) => [pkg.name + (pkg.scope ? ` · ${pkg.scope}` : ""), compact(pkg.downloads) + " / 30d"]);
    const repoRows = d.topRepositories.map((repo) => [repo.name, num(repo.stars) + "★", num(repo.forks), num(repo.contributors)]);
    const channelRows = d.youtubeChannels.slice().sort((a, b) => (b.subscribers || 0) - (a.subscribers || 0)).map((channel) => [channel.name, num(channel.subscribers), num(channel.videos), compact(channel.views)]);
    const forumRows = (d.discourse.topTopics || []).slice(0, 5).map((topic) => [topic.title, num(topic.posts), compact(topic.views), num(topic.likes)]);
    const zoneRows = d.cloudflare.zoneList.slice().sort((a, b) => (b.requests || 0) - (a.requests || 0)).slice(0, 4).map((zone) => [zone.name, num(zone.requests), num(zone.pageViews), num(zone.avgDailyUniques)]);
    const links = {
      npm: `/record?kind=ecosystem&id=${state.site === "bevry" ? "npm-bevryme" : "npm-balupton"}`,
      repos: `/record?kind=ecosystem&id=${state.site === "bevry" ? "repos-bevry" : "repos-owned"}`,
      youtube: "/record?kind=all&id=channels",
      forum: "/record?kind=ecosystem&id=discourse",
      cloudflare: "/record?kind=ecosystem&id=cloudflare",
    };
    $("details-grid").innerHTML = `
      <a class="detail-panel detail-npm" href="${esc(links.npm)}">
        <h3>Top npm packages</h3>
        <p class="detail-sub">Last 30 days, highest downloads first.</p>
        <ul class="detail-list">${head(["Package", "Downloads"])}${pkgRows.map(row).join("")}</ul>
        <p class="detail-foot"><span><strong>${num(d.npmTotals.packages)}</strong> packages</span><span class="detail-total-stack"><span><strong>${compact(d.npmTotals.monthlyDownloads)}</strong> last 30 days</span><span><strong>${compact(d.npmTotals.allTimeDownloads)}</strong> all-time</span></span></p>
      </a>
      <a class="detail-panel detail-repos" href="${esc(links.repos)}">
        <h3>Top repositories</h3>
        <p class="detail-sub">Public repositories, most starred first.</p>
        <ul class="detail-list">${head(["Repository", "Stars", "Forks", "Contributors"])}${repoRows.map(row).join("")}</ul>
        ${total([[num(d.reposTotals.repositories), "repositories"], num(d.reposTotals.stars), num(d.reposTotals.forks), num(d.reposTotals.contributors)])}
      </a>
      <a class="detail-panel detail-youtube" href="${esc(links.youtube)}">
        <h3>YouTube</h3>
        <p class="detail-sub">Public channels, highest subscribers first.</p>
        <ul class="detail-list">${head(["Channel", "Subscribers", "Videos", "Views"])}${channelRows.map(row).join("")}</ul>
        ${total([[num(d.youtubeTotals.channels), "channels"], num(d.youtubeTotals.subscribers), num(d.youtubeTotals.videos), compact(d.youtubeTotals.views)])}
      </a>
      <a class="detail-panel detail-forum" href="${esc(links.forum)}">
        <h3>Forum</h3>
        <p class="detail-sub">Public activity on discourse.bevry.me · ${num(d.discourse.users)} users · ${num(d.discourse.activeUsers30Days)} active in 30 days.</p>
        <ul class="detail-list">${head(["Topic", "Posts", "Views", "Likes"])}${forumRows.map(row).join("")}</ul>
        ${total([[num(d.discourse.topics), "topics"], num(d.discourse.posts), compact(d.discourse.views), num(d.discourse.likes)])}
      </a>
      <a class="detail-panel detail-cloudflare" href="${esc(links.cloudflare)}">
        <h3>Web reach</h3>
        <p class="detail-sub">Cloudflare 28-day traffic.</p>
        <ul class="detail-list">${head(["Zone", "Requests", "Page views", "Avg daily uniques"])}${zoneRows.map(row).join("")}</ul>
        ${total([[num(d.cloudflare.zones), "domains"], num(d.cloudflare.requests), num(d.cloudflare.pageViews), num(d.cloudflare.avgDailyUniques)])}
      </a>
    `;
  }
  function renderAll() {
    const view = siteData(state.site);
    const dateLabel = M.dateLabel || String(M.generatedAt || "").slice(0, 10);
    document.querySelectorAll("#snapshot-date, #snapshot-date-2").forEach((el) => { el.textContent = dateLabel; });
    const all = view.all;
    if (state.site === "bevry") {
      $("hero-title").textContent = "The measurable impact of Bevry.";
      $("hero-lede").textContent = "Verified public records for Bevry packages, repositories, Coda Packs, talks, community, reach and invoices.";
    } else {
      $("hero-title").textContent = "The measurable impact of Benjamin Lupton.";
      $("hero-lede").textContent = "Verified public records for packages, repositories, talks, community, reach and income.";
    }
    const statLinks = state.site === "bevry"
      ? ["/record?kind=ecosystem&id=npm-bevryme", "/record?kind=ecosystem&id=repos-bevry", "/record?kind=ecosystem&id=discourse", "/record?kind=ecosystem&id=youtube"]
      : ["/record?kind=ecosystem&id=npm-balupton", "/record?kind=ecosystem&id=repos-owned", "/record?kind=ecosystem&id=discourse", "/record?kind=all&id=education"];
    $("hero-stats").innerHTML = view.hero.map((item, index) => `<a class="stat" href="${esc(statLinks[index] || "/record")}"><span class="s-label">${esc(item.label)}</span><strong>${esc(item.value)}</strong><span class="s-sub">${esc(item.sub)}</span></a>`).join("");
    renderDetails(view);
    $("timeline").innerHTML = all.career.filter((item) => state.site === "balupton" || item.organisation === "Bevry").map((item) => `<article class="tl-item"><div class="tl-period">${esc(item.period)}${item.current ? " · active" : ""}</div><div class="tl-body"><h3>${esc(item.title)} <span style="font-family:inherit;color:var(--muted);font-weight:400">· ${esc(item.organisation)}</span></h3><p>${esc(item.summary)}</p></div></article>`).join("");
    const cats = all.categories;
    const ranking = all.siteRanking?.[state.site] || {};
    const sortFor = (items, order) => items.slice().sort((a, b) => {
      const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
      return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
    });
    const territoryHtml = cats.filter((cat) => cat.id !== "income").map((cat) => {
      const items = sortFor(view.ecosystems.filter((eco) => eco.category === cat.id), ranking[cat.id] || []);
      if (!items.length) return "";
      const note = cat.id === "education"
        ? "12 conferences · 9 meetups · 7 trainings · 10 Slides.com decks (5 delivered, 4 proposals not given, 1 demo)."
        : cat.id === "software"
          ? "Ranked by reach: npm downloads, stars, then gists, packs, and crates."
          : "Ranked by reach: web traffic, forum, reputation, and audiences.";
      return `<section class="lane ${cat.id}">
        <div class="lane-title"><i></i><span>${esc(cat.label)}</span><small>${items.length} cards</small></div>
        
        <div class="lane-list">${items.map((eco) => cardHtml(eco)).join("")}</div>
      </section>`;
    }).join("");
    $("territories-grid").innerHTML = territoryHtml;
    const allTimeframes = all.incomeTimeframes || [];
    const avgTimeframe = allTimeframes.find((timeframe) => timeframe.id === "yearly") || { title: "Per career year", scope: "20-year average" };
    const incomeGroups = all.incomeGroups || [];
    const allIncomeItems = view.ecosystems.filter((eco) => eco.category === "income");
    const totals = (state.site === "bevry" ? M.incomeTotalsBevry : M.incomeTotals) || { columns: [], allColumnsAverage: [], allTime: [], note: "" };
    const visibleGroups = incomeGroups.filter((group) => allIncomeItems.some((eco) => eco.incomeGroup === group.id));
    const isConverted = state.currency !== "original";
    const convertedSum = (items, tfKey) => items.reduce((sum, eco) => {
      const converted = sumConvertedAmounts(eco.timeframes?.[tfKey]?.amounts, state.currency, rateRangeFor(eco, tfKey));
      return sum + (converted == null ? 0 : Math.round(converted * 100) / 100);
    }, 0);
    const convertedAllAverage = convertedSum(allIncomeItems, "yearly");
    const convertedAllTime = convertedSum(allIncomeItems, "lifespan");
    const currencyOrder = ["AUD", "USD", "EUR", "GBP", "CAD"];
    const timeframeTotals = (tfId) => {
      const sums = {};
      for (const eco of allIncomeItems) {
        for (const row of eco.timeframes?.[tfId]?.amounts || []) {
          if (!row || !row.currency) continue;
          const value = Number(row.amount) || 0;
          if (value > 0) sums[row.currency] = (sums[row.currency] || 0) + value;
        }
      }
      return Object.entries(sums).sort((a, b) => {
        const ai = currencyOrder.indexOf(a[0]);
        const bi = currencyOrder.indexOf(b[0]);
        return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
      });
    };
    $("income-average-card").innerHTML = `
      <div class="avg-header"><strong class="avg-title">${esc(avgTimeframe.title)} · ${esc(avgTimeframe.scope)}</strong><strong class="avg-primary">${isConverted ? esc(formatMoney(convertedAllAverage, state.currency)) : esc(fmtCurrencyList(totals.allColumnsAverage || []))}</strong></div>
      <div class="avg-grid">${visibleGroups.map((group) => {
        const items = sortFor(allIncomeItems.filter((eco) => eco.incomeGroup === group.id), ranking.income || []);
        const colTotals = (totals.columns || []).find((col) => col.id === group.id);
        const colTotal = colTotals?.average || [];
        const convertedCol = convertedSum(items, "yearly");
        const totalHtml = isConverted
          ? `<div class="avg-col-total"><strong>${esc(formatMoney(convertedCol, state.currency))}</strong></div>`
          : (colTotal.length ? `<div class="avg-col-total"><strong>${esc(fmtCurrency(colTotal[0]))}</strong>${colTotal.length > 1 ? `<small>+ ${esc(fmtCurrencyList(colTotal.slice(1)))}</small>` : ""}</div>` : "");
        return `<div class="avg-col"><div class="avg-group">${esc(group.label)}</div>${totalHtml}<ul>${items.map((eco) => {
          const rawVal = eco.timeframes?.yearly?.value || "Not recorded";
          const displayVal = convertedCardValue(eco, "yearly", eco.timeframes?.yearly) || rawVal;
          const breakdown = isBillingIncomeEco(eco) ? cardAmountsBreakdown(eco.timeframes?.yearly) : "";
          return `<li><span>${esc(eco.name)}</span><strong>${esc(displayVal)}${breakdown ? `<small>${esc(breakdown)}</small>` : ""}</strong></li>`;
        }).join("")}</ul></div>`;
      }).join("")}</div>
      `;
    const timeframes = allTimeframes.filter((timeframe) => timeframe.id === "active" || timeframe.id === "rolling12" || timeframe.id === "lifespan");
    const periodLabels = { active: "/ 1 month", rolling12: "/ 12 months", lifespan: "/ 20 years" };
    $("income-timeframes").innerHTML = timeframes.map((timeframe) => {
      const entries = timeframeTotals(timeframe.id);
      const convertedTotal = timeframe.id === "lifespan" ? convertedAllTime : convertedSum(allIncomeItems, timeframe.id);
      const totalValues = isConverted
        ? `<div><span>${esc(state.currency)}</span><strong>${esc(convertedTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</strong></div>`
        : entries.map(([code, amount]) => `<div><span>${esc(code)}</span><strong>${esc(fmtAmount(amount))}</strong></div>`).join("");
      return `<button type="button" class="timeframe-card ${timeframe.id === state.incomeTimeframe ? "active" : ""}" data-income-timeframe="${esc(timeframe.id)}" aria-pressed="${timeframe.id === state.incomeTimeframe}">
      <div class="tf-card-copy"><span class="tf-kicker">${esc(timeframe.kicker)}</span><strong class="tf-title">${esc(timeframe.title)}</strong></div>
      <div class="tf-total"><div class="tf-total-values">${totalValues}</div><span class="tf-total-period">${esc(periodLabels[timeframe.id] || "")}</span></div>
    </button>`;
    }).join("");
    const incomeItems = sortFor(allIncomeItems, ranking.income || []);
    $("income-columns").innerHTML = incomeGroups.map((group) => {
      const items = incomeItems.filter((eco) => eco.incomeGroup === group.id);
      if (!items.length) return "";
      return `<section class="lane income">
        <div class="lane-title"><i></i><span>${esc(group.label)}</span><small>${items.length} cards</small></div>
        
        <div class="lane-list">${items.map((eco) => cardHtml(eco)).join("")}</div>
      </section>`;
    }).join("");
    auditIncomeTimeframes();
    document.querySelectorAll("[data-currency]").forEach((button) => button.classList.toggle("active", button.dataset.currency === state.currency));
    renderOwnerButton();
    scheduleCurrencyEmphasis();
  }
  function openEco(id) {
    const view = siteData(state.site);
    const eco = view.ecosystems.find((item) => item.id === id);
    if (!eco) return;
    if (state.activeEco !== id) {
      state.drawerTimeframe = null;
      state.drawerCurrency = null;
    }
    state.activeEco = id;
    const isIncome = eco.category === "income";
    const isMoney = isIncome && !eco.id.startsWith("billing-") && !eco.id.startsWith("consulting-");
    const hasSeries = Array.isArray(eco.series) && eco.series.length > 0;
    const drawerTimeframe = state.drawerTimeframe || state.incomeTimeframe;
    const drawerCurrency = state.drawerCurrency || state.currency;
    const tf = isIncome ? eco.timeframes?.[drawerTimeframe] : null;
    const range = isIncome ? rateRangeFor(eco, drawerTimeframe) : (eco.id === "coda-packs" ? "2025-2025" : "2026-2026");
    const displayValue = tf ? convertedCardValue(eco, drawerTimeframe, tf, drawerCurrency) : convertMoneyText(eco.value, drawerCurrency, range);
    const displayMetric = tf?.metric || eco.metric;
    const drawerSubRaw = isIncome && isBillingIncomeEco(eco) ? (tf?.sub || eco.sub).replace(/\s*·\s*also\b.*$/i, "") : (tf?.sub || eco.sub);
    const displaySub = convertMoneyText(drawerSubRaw, drawerCurrency, range);
    const categoryColors = { software: "#1d5fd0", education: "#6929c4", community: "#006d6f", income: "#157347" };
    const chartColor = categoryColors[eco.category] || "#1d5fd0";
    const chart = isIncome
      ? hasSeries ? incomeTimeline(eco.series, isMoney, eco.name) : ""
      : hasSeries ? (eco.id.startsWith("education") || eco.category === "community" ? barChart(eco.series, { width: 400, height: 180, color: chartColor, label: eco.name + " series" }) : eco.id.startsWith("npm") || eco.id.startsWith("repos") || eco.id === "discourse" || eco.id === "gists" ? lineChart(eco.series, { width: 400, height: 180, color: chartColor, label: eco.name + " series" }) : barChart(eco.series, { width: 400, height: 180, color: chartColor, label: eco.name + " series" })) : "";
    const status = eco.statusLabel ? `<span class="status-pill ${esc(eco.status || "inactive")}">${esc(eco.statusLabel)}</span>` : "";
    const breakdown = isIncome && isBillingIncomeEco(eco) ? cardAmountsBreakdown(tf) : "";
    const timeframeList = isIncome ? `<div class="drawer-tf-title">Sidebar timeframe</div><ul class="drawer-tf-list">${(M.incomeTimeframes || []).map((item) => {
      const itemTf = eco.timeframes?.[item.id] || { value: "Not recorded", metric: "Missing" };
      const displayed = convertedCardValue(eco, item.id, itemTf, drawerCurrency);
      return `<li class="${item.id === drawerTimeframe ? "active" : ""}"><button type="button" class="drawer-tf-btn" data-drawer-timeframe="${esc(item.id)}" aria-pressed="${item.id === drawerTimeframe}"><span>${esc(item.label)}</span><strong>${esc(displayed)}<small>${esc(itemTf.metric)}</small></strong></button></li>`;
    }).join("")}</ul>` : "";
    const showCurrencyFilter = isIncome || eco.id === "coda-packs";
    const currencyFilter = showCurrencyFilter ? `<div class="drawer-tf-title">Sidebar currency</div><div class="drawer-currency-seg" role="group" aria-label="Sidebar currency">${["original", "USD", "AUD"].map((code) => `<button type="button" class="${drawerCurrency === code ? "active" : ""}" data-drawer-currency="${code}" aria-pressed="${drawerCurrency === code}">${code === "original" ? "Original" : code}</button>`).join("")}</div>` : "";
    const detailRange = isIncome ? (RATE_RANGES[eco.id] || DEFAULT_RATE_RANGE) : range;
    const displayDetail = convertMoneyText(eco.detail, drawerCurrency, detailRange);
    $("drawer").innerHTML = `<div class="drawer-actions"><a class="more-details" href="${esc(detailUrlFor(eco, drawerTimeframe))}">More details ↗</a><button class="close" type="button" id="drawer-close" aria-label="Close">×</button></div><div class="kicker">${esc(eco.category)}</div><h3>${esc(eco.name)}</h3><div class="big">${esc(displayValue)}</div>${breakdown ? `<div class="drawer-currency-breakdown">${esc(breakdown)}</div>` : ""}<p>${esc(displayMetric)} · ${esc(displaySub)}</p>${status}${timeframeList}${currencyFilter}<div class="chart">${chart}</div>${eco.seriesNote ? `<p><strong>Series note:</strong> ${esc(eco.seriesNote)}</p>` : ""}<p>${esc(displayDetail)}</p>${isBillingIncomeEco(eco) ? billingDetailHtml(eco) : ""}<p><a href="${esc(eco.url)}" target="_blank" rel="noreferrer">Open source record ↗</a></p>`;
    document.body.classList.add("drawer-open");
    $("drawer-close").onclick = closeDrawer;
    scheduleCurrencyEmphasis();
  }
  function closeDrawer() { document.body.classList.remove("drawer-open"); state.activeEco = null; state.drawerTimeframe = null; state.drawerCurrency = null; scheduleCurrencyEmphasis(); }
  function elementInViewport(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const topbarHeight = document.querySelector(".topbar")?.offsetHeight || 60;
    return rect.bottom > topbarHeight && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
  }
  function updateCurrencyToggleEmphasis() {
    const toggle = $("currency-toggle");
    if (!toggle) return;
    const targets = [$("income-average-card"), ...document.querySelectorAll("#income-columns .income-card"), ...document.querySelectorAll('[data-eco="coda-packs"]')];
    if (document.body.classList.contains("drawer-open")) targets.push($("drawer"));
    const showingPrices = targets.some(elementInViewport);
    toggle.classList.toggle("is-visible", showingPrices);
    toggle.classList.toggle("is-dim", !showingPrices);
  }
  function scheduleCurrencyEmphasis() {
    updateCurrencyToggleEmphasis();
  }
  window.addEventListener("scroll", scheduleCurrencyEmphasis, { passive: true });
  window.addEventListener("resize", scheduleCurrencyEmphasis);
  window.addEventListener("popstate", applyFiltersFromUrl);
  document.addEventListener("click", (event) => {
    const drawerTfBtn = event.target.closest("[data-drawer-timeframe]");
    if (drawerTfBtn && state.activeEco) { state.drawerTimeframe = drawerTfBtn.dataset.drawerTimeframe; openEco(state.activeEco); return; }
    const drawerCurrencyBtn = event.target.closest("[data-drawer-currency]");
    if (drawerCurrencyBtn && state.activeEco) { state.drawerCurrency = drawerCurrencyBtn.dataset.drawerCurrency; openEco(state.activeEco); return; }
    if (event.target.closest("[data-owner-open]")) { openOwnerModal(); return; }
    if (event.target.closest("[data-owner-logout]")) { signOutOwner(); return; }
    if (event.target.id === "owner-modal-close" || event.target.id === "owner-modal-back") { closeOwnerModal(); return; }
    const currencyBtn = event.target.closest("[data-currency]");
    if (currencyBtn) {
      const next = currencyBtn.dataset.currency;
      const changed = state.currency !== next;
      state.currency = next;
      if (changed) syncFilterHistory("push");
      renderAll();
      if (state.activeEco) openEco(state.activeEco);
      return;
    }
    const siteBtn = event.target.closest("[data-site]");
    if (siteBtn) { state.site = siteBtn.dataset.site; document.querySelectorAll("[data-site]").forEach((b) => b.classList.toggle("active", b === siteBtn)); renderAll(); return; }
    const timeframeBtn = event.target.closest("[data-income-timeframe]");
    if (timeframeBtn) {
      const next = timeframeBtn.dataset.incomeTimeframe;
      const changed = state.incomeTimeframe !== next;
      state.incomeTimeframe = next;
      if (changed) syncFilterHistory("push");
      renderAll();
      return;
    }
    const ecoBtn = event.target.closest("[data-eco]");
    if (ecoBtn) { openEco(ecoBtn.dataset.eco); return; }
    if (event.target.id === "drawer-back") closeDrawer();
  });
  document.addEventListener("submit", (event) => {
    if (event.target.id === "owner-login-form") submitOwnerLogin(event);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (document.body.classList.contains("owner-modal-open")) closeOwnerModal();
      else closeDrawer();
    }
  });
  renderAll();
  loadOwnerSession();
})();
