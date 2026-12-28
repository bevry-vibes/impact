import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const indexHtml = read("public/index.html");
const baluptonHtml = read("public/balupton.html");
const recordHtml = read("public/record.html");
const impactDataJs = read("public/impact-data.js");
const impactCommonJs = read("public/impact-common.js");
const interactiveChartJs = read("public/interactive-chart.js");
const authPageJs = read("public/auth-page.js");

test("both public sites use the redesigned A+ impact overview", () => {
  for (const [name, html, site] of [["index", indexHtml, "bevry"], ["balupton", baluptonHtml, "balupton"]]) {
    assert.ok(html.includes(`data-host-site="${site}"`), name);
    assert.ok(html.includes('data-production="true"'), name);
    assert.ok(html.includes('id="territories-grid"'), name);
    assert.ok(html.includes('id="income-columns"'), name);
    assert.ok(html.includes('id="income-average-card"'), name);
    assert.ok(html.includes('id="income-timeframes"'), name);
    assert.ok(html.includes('id="currency-toggle"'), name);
    assert.ok(html.includes('id="owner-access-button"'), name);
    assert.ok(html.includes('<script src="/impact-data.js"></script>'), name);
    assert.ok(html.includes('<script src="/impact-common.js"></script>'), name);
    assert.ok(!html.includes('mockup-data.js'), name);
    assert.ok(!html.includes('detail-a-record-page.html'), name);
    assert.ok(!html.includes('id="insights"'), name);
    assert.ok(html.includes("Mobile & tablet layout"), name);
    assert.ok(html.includes("@media (max-width:600px)"), name);
    assert.ok(html.includes(".territories { grid-template-columns:1fr; min-width:0; }"), name);
    assert.ok(html.includes("syncFilterHistory"), name);
    assert.ok(html.includes('history[mode === "replace" ? "replaceState" : "pushState"]'), name);
    assert.ok(html.includes("window.addEventListener(\"popstate\", applyFiltersFromUrl)"), name);
    assert.ok(html.includes("readFilterStateFromUrl"), name);
    assert.ok(html.includes("data-drawer-timeframe"), name);
    assert.ok(html.includes("data-drawer-currency"), name);
    assert.ok(html.includes("Sidebar timeframe"), name);
    assert.ok(html.includes("Sidebar currency"), name);
    assert.ok(!html.includes("This card"), name);
    assert.ok(!html.includes("/record.html"), name);
  }
  assert.ok(indexHtml.includes("Bevry impact"));
  assert.ok(!indexHtml.includes('data-host-site="balupton"'));
  assert.ok(baluptonHtml.includes("Benjamin Lupton impact"));
  assert.ok(baluptonHtml.includes('data-host-site="balupton"'));
});

test("owner sign-in lives in the footer and uses bevry-auth", () => {
  for (const html of [indexHtml, baluptonHtml]) {
    const footerIndex = html.indexOf('class="wrap footer-row"');
    const ownerIndex = html.indexOf('id="owner-access-button"');
    assert.ok(footerIndex > 0 && ownerIndex > footerIndex);
    assert.ok(html.includes("/api/auth/request"));
    assert.ok(html.includes("/api/auth/session"));
    assert.ok(html.includes("/api/auth/logout"));
    assert.ok(html.includes("returnTo: location.pathname + location.search"));
    assert.ok(html.includes("b@lupton.cc or b@bevry.me"));
  }
  assert.ok(authPageJs.includes("returnTo: location.pathname + location.search"));
});

test("record detail page supports direct links and all metrics", () => {
  assert.ok(recordHtml.includes("/impact-data.js"));
  assert.ok(recordHtml.includes("applyQueryState"));
  assert.ok(recordHtml.includes('params.get("kind")'));
  assert.ok(recordHtml.includes('params.get("id")'));
  assert.ok(recordHtml.includes("territoryMetricsHtml"));
  assert.ok(recordHtml.includes("All recorded metrics"));
  assert.ok(recordHtml.includes('href="/"'));
  assert.ok(recordHtml.includes("@media (max-width:760px)"));
  assert.ok(recordHtml.includes("min-width:480px"));
  assert.ok(recordHtml.includes("timeframeBreakdownHtml"));
  assert.ok(recordHtml.includes("billingCompositionHtml"));
  assert.ok(recordHtml.includes("scrollActiveSidebarItem"));
  assert.ok(recordHtml.includes("history.pushState"));
  assert.ok(recordHtml.includes('href="/record?kind=all&id=income">Income</a>'));
  assert.ok(recordHtml.includes("<strong>All income</strong>"));
  assert.ok(recordHtml.includes('window.addEventListener("popstate"'));
});

test("record page detail copy stays visitor-focused", () => {
  for (const noise of [
    "home card sidebar",
    "customer/payer identifiers",
    "Both views are shown together",
    "Each deck is classified from its public Slides.com page",
    "Every row uses the same Yearly",
    "No public yearly series recorded for this metric",
  ]) {
    assert.ok(!recordHtml.includes(noise), noise);
  }
  for (const noise of [
    "Bluesky & iNaturalist",
    "Customer/payer identifiers and bank details withheld",
    "Owner-verified full Hyperwallet history",
    "Per-service 2026 split not exposed in public snapshot",
    "zero-filled",
    "Per-currency totals only",
    "Every invoice/card appears once",
    "Annual average of daily ECB reference rates",
    "The home card sidebar shows",
  ]) {
    assert.ok(!impactDataJs.includes(noise), noise);
  }
  assert.ok(recordHtml.includes("codaStripeHtml"));
  assert.ok(recordHtml.includes("Income by timeframe"));
  assert.ok(recordHtml.includes("timeframe-switch"));
  assert.ok(recordHtml.includes("client-aggregates"));
  assert.ok(!recordHtml.includes("The home card sidebar"));
  assert.ok(!recordHtml.includes("Trailing 12 months · 2026 snapshot"));
  assert.ok(!impactDataJs.includes("Trailing 12 months · 2026 snapshot"));
  for (const html of [indexHtml, baluptonHtml]) {
    assert.ok(html.includes("/api/owner/billing"));
    assert.ok(html.includes("Owner-only client aggregates · contacts and invoice IDs omitted."));
    assert.ok(html.includes("owner-only-badge"));
    assert.ok(html.includes("const chartHtml = hasSeries ?"));
  }
  assert.ok(!recordHtml.includes("This card"));
  assert.ok(!recordHtml.includes("service labels consolidated"));
  for (const marker of ["detectDefaultCurrency", "convertedCardValue", "convertedByCurrencyTotal", "convertedMoney", "data-currency", "currency-toggle", "recordFooterHtml", "owner-access-button", "owner-modal", "owner-only-badge", "seriesViewCardsHtml", "data-series-view", "SERIES_VIEWS", "record-suggestions", "renderSuggestions", "loadDirectory", "directory.json"]) {
    assert.ok(recordHtml.includes(marker), marker);
  }
  for (const marker of ["Archived reputation history, 2009–2020", "Archived videos by publish year", "Current story views by publish year", "Daily page views across active domains"]) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
});

test("Bluesky and iNaturalist are separate community cards", () => {
  assert.ok(impactDataJs.includes('"name": "Bluesky"'));
  assert.ok(impactDataJs.includes('"name": "iNaturalist"'));
  assert.ok(impactDataJs.includes('"metric": "Bluesky followers"'));
  assert.ok(impactDataJs.includes('"metric": "iNaturalist observations"'));
  assert.ok(!impactDataJs.includes("Bluesky & iNaturalist"));
  assert.ok(!impactDataJs.includes("Bluesky followers / iNaturalist observations"));
});

test("new design data and chart helpers are present", () => {
  assert.ok(impactDataJs.includes("window.IMPACT_MOCKUP ="));
  assert.ok(impactDataJs.includes('"territoryMetrics"'));
  assert.ok(impactDataJs.includes('"billingDetails"'));
  assert.ok(impactDataJs.includes('"exchangeRates"'));
  assert.ok(impactCommonJs.includes("window.MockupCommon"));
  assert.ok(interactiveChartJs.includes("window.InteractiveChart"));
  assert.ok(!interactiveChartJs.includes("ic-tooltip"));
});
