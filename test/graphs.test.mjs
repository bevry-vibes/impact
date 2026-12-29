import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const indexHtml = read("public/index.html");
const baluptonHtml = read("public/balupton.html");
const recordHtml = read("public/record.html");
const impactDataJs = read("public/impact-data.js");
const impactDetailDataJs = read("public/impact-detail-data.js");
const impactCommonJs = read("public/impact-common.js");
const impactCss = read("public/impact.css");
const impactJs = read("public/impact.js");
const impactThemeJs = read("public/impact-theme.js");
const stylesCss = read("public/styles.css");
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
    assert.ok(html.includes('<link rel="stylesheet" href="/impact.css'), name);
    assert.ok(html.includes('<script src="/impact.js'), name);
    assert.ok(!html.includes("/record.html"), name);
  }
  for (const marker of ["Mobile & tablet layout", "@media (max-width:900px)", "@media (max-width:600px)", ".territories { grid-template-columns:1fr; min-width:0; }", ".owner-only-badge"]) {
    assert.ok(impactCss.includes(marker), marker);
  }
  for (const marker of ["syncFilterHistory", 'history[mode === "replace" ? "replaceState" : "pushState"]', 'window.addEventListener("popstate", applyFiltersFromUrl)', "readFilterStateFromUrl", "data-drawer-timeframe", "data-drawer-currency", "Sidebar timeframe", "Sidebar currency", "const chartHtml = hasSeries ?", "/api/owner/billing", "Owner-only client aggregates · contacts and invoice IDs omitted."]) {
    assert.ok(impactJs.includes(marker), marker);
  }
  assert.ok(!impactJs.includes("This card"));
  assert.ok(impactJs.includes("/record?kind="));
  assert.ok(indexHtml.includes("Bevry impact"));
  assert.ok(!indexHtml.includes('data-host-site="balupton"'));
  assert.ok(baluptonHtml.includes("Benjamin Lupton impact"));
  assert.ok(baluptonHtml.includes('data-host-site="balupton"'));
});

test("public pages expose the Aubergine Dusk dark theme with an Auto/Light/Dark switch", () => {
  for (const [name, html] of [["index", indexHtml], ["balupton", baluptonHtml]]) {
    assert.ok(html.includes('<script src="/impact-theme.js'), name);
    assert.ok(html.includes("data-theme-toggle"), name);
    const tools = html.indexOf('class="topbar-tools"');
    const toggle = html.indexOf("data-theme-toggle", tools);
    const currency = html.indexOf('id="currency-toggle"', tools);
    const siteSeg = html.indexOf('class="seg site-seg"', tools);
    assert.ok(tools > 0 && toggle > tools && currency > toggle && siteSeg > currency, name);
  }
  for (const marker of [
    "Aubergine Dusk",
    ':root[data-theme="dark"]',
    "--bg:#131019",
    "--paper:#1c1726",
    "--ink:#f5f0f8",
    "--green:#62d5a2",
    "--blue:#8fb4ff",
    "--education:#d2a2ff",
    "--community:#58cfc5",
    "--income:#6cdca5",
    ".theme-toggle",
  ]) {
    assert.ok(impactCss.includes(marker), marker);
  }
  for (const marker of [
    'STORAGE_KEY = "impact_theme"',
    'const CHOICES = ["auto", "light", "dark"]',
    '"(prefers-color-scheme: dark)"',
    "dataset.themeChoice = choice",
    "dataset.theme = resolved",
    'addEventListener("change", onSystemChange)',
    'window.addEventListener("storage"',
    "window.ImpactTheme",
  ]) {
    assert.ok(impactThemeJs.includes(marker), marker);
  }
  assert.ok(recordHtml.includes('<script src="/impact-theme.js'));
  assert.ok(recordHtml.includes("data-theme-toggle"));
  assert.ok(recordHtml.includes(':root[data-theme="dark"]'));
  assert.ok(recordHtml.includes("--bg:#131019"));
  assert.ok(recordHtml.includes("--green:#62d5a2"));
  for (const legacy of ['"#1d5fd0"', '"#6929c4"', '"#006d6f"', '"#157347"']) {
    assert.ok(!recordHtml.includes(legacy), "record charts use theme variables: " + legacy);
  }
  assert.ok(impactJs.includes('software: "var(--blue)"'));
  assert.ok(impactJs.includes('education: "var(--education)"'));
  assert.ok(stylesCss.includes("--bg: #131019"));
  assert.ok(stylesCss.includes("--accent: #62d5a2"));
  assert.ok(stylesCss.includes("--accent-2: #8fb4ff"));
});

test("owner sign-in lives in the footer and uses bevry-auth", () => {
  for (const html of [indexHtml, baluptonHtml]) {
    const footerIndex = html.indexOf('class="wrap footer-row"');
    const ownerIndex = html.indexOf('id="owner-access-button"');
    assert.ok(footerIndex > 0 && ownerIndex > footerIndex);
    assert.ok(html.includes("data-owner-open"));
  }
  for (const marker of ["/api/auth/request", "/api/auth/session", "/api/auth/logout", "returnTo: location.pathname + location.search", "b@lupton.cc or b@bevry.me"]) {
    assert.ok(impactJs.includes(marker), marker);
  }
  assert.ok(authPageJs.includes("returnTo: location.pathname + location.search"));
});

test("record detail page supports direct links and all metrics", () => {
  assert.ok(recordHtml.includes("/impact-data.js"));
  assert.ok(recordHtml.includes("applyQueryState"));
  assert.ok(recordHtml.includes('params.get("kind")'));
  assert.ok(recordHtml.includes('params.get("id")'));
  assert.ok(recordHtml.includes("territoryMetricsHtml"));
  assert.ok(recordHtml.includes("All metrics for"));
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
  assert.ok(recordHtml.includes("activeIncomeTimeframe"));
  assert.ok(recordHtml.includes("income-filter"));
  for (const removed of ["Selected value", "Record data"]) {
    assert.ok(!recordHtml.includes(removed), removed);
  }
  assert.ok(recordHtml.includes("client-aggregates"));
  assert.ok(!recordHtml.includes("The home card sidebar"));
  assert.ok(!recordHtml.includes("Trailing 12 months · 2026 snapshot"));
  assert.ok(!impactDataJs.includes("Trailing 12 months · 2026 snapshot"));

  assert.ok(!recordHtml.includes("This card"));
  assert.ok(!recordHtml.includes("service labels consolidated"));
  for (const marker of ["detectDefaultCurrency", "convertedCardValue", "convertedByCurrencyTotal", "convertedMoney", "data-currency", "currency-toggle", "recordFooterHtml", "owner-access-button", "owner-modal", "owner-only-badge", "seriesViewCardsHtml", "data-series-view", "SERIES_VIEWS", "record-suggestions", "renderSuggestions", "loadDirectory", "directory.json"]) {
    assert.ok(recordHtml.includes(marker), marker);
  }
  for (const marker of ["Archived reputation history, 2009–2020", "Public videos by publish year, 2010–2026", "Current story views by publish year", "Monthly page views across active domains"]) {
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
  assert.ok(!impactJs.includes("ic-tooltip"));
});

test("GitHub and npm scope cards use creations, contributions and associations", () => {
  for (const marker of [
    '"id": "npm-creations"',
    '"id": "npm-contributions"',
    '"id": "npm-associations"',
    '"id": "github-creations"',
    '"id": "github-contributions"',
    '"id": "github-associations"',
    '"sub": "270 packages · 8.23B all-time"',
    '"sub": "164 packages · 8.9B all-time"',
    '"sub": "43 packages · 32.96B all-time"',
    '"sub": "29,367 contributed commits · 1,115 participated issues · 655 contributors · 23,121 stars"',
    '"sub": "43,903 contributed commits · 969 participated issues · 46,204 contributors · 680,888 stars"',
    '"sub": "4,999 contributed commits · 32 participated issues · 510 contributors · 13,461 stars"',
    '"name": "npm creations"',
    '"name": "npm contributions"',
    '"name": "npm associations"',
    '"name": "GitHub creations"',
    '"name": "GitHub contributions"',
    '"name": "GitHub associations"',
  ]) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
  for (const oldId of ['"id": "npm-bevryme"', '"id": "npm-balupton"', '"id": "repos-owned"', '"id": "repos-bevry"', '"id": "repos-contributions"']) {
    assert.ok(!impactDataJs.includes(oldId), oldId);
  }
});

test("sidebar groups are per ecosystem, capped at five items, and backed by full node data", () => {
  assert.ok(recordHtml.includes('<script src="/impact-detail-data.js"></script>'));
  assert.ok(recordHtml.includes("const visible = items.slice(0, 5);"));
  assert.ok(recordHtml.includes('"top 5 of " + items.length'));
  assert.ok(!recordHtml.includes("Ecosystems &amp; platforms"));
  assert.ok(!recordHtml.includes('label: "Ecosystems & platforms"'));
  for (const marker of ['"npm-creations"', '"npm-contributions"', '"npm-associations"', '"github-creations"', '"github-contributions"', '"github-associations"']) {
    assert.ok(recordHtml.includes(marker), marker);
  }
  for (const marker of ['"kind":"package"', '"kind":"repository"', '"kind":"topic"', '"kind":"post"', '"slideDeckIds"', '"linkedEducationIds"', '"kind":"twitchVod"', '"kind":"twitchClip"', '"kind":"gist"', '"kind":"mediumArticle"', '"kind":"blueskyPost"', '"kind":"observation"', '"kind":"stackAccount"', '"kind":"gitlabProject"', '"kind":"cloudflareZone"', '"kind":"sponsor"']) {
    assert.ok(impactDetailDataJs.includes(marker), marker);
  }
  for (const marker of ["ecosystemNodesHtml", "renderTopic", "renderPost", "renderEducationItem", "renderSlideDeck", "renderTwitchVod", "renderTwitchClip", "renderGist", "renderMediumArticle", "renderBlueskyPost", "renderObservation", "renderStackAccount", "renderGitlabProject", "renderTideliftPackage", "renderCloudflareZone", "renderSponsor"]) {
    assert.ok(recordHtml.includes(marker), marker);
  }
});

test("Rust crates expose metrics, every-crate table and detail data", () => {
  for (const marker of ['"sub": "168 all-time · 32 last 90d · 15 versions"', '"kind": "crate"', '"name": "aural"', '"name": "plex-media-location-rename"', '"name": "macos-tcc"']) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
  for (const marker of ["cratesListHtml", "renderCrate", "Every Rust crate", "Crate details", "crates.io"]) {
    assert.ok(recordHtml.includes(marker), marker);
  }
});

test("YouTube has channel history and every video with details", () => {
  for (const marker of ['"kind": "video"', '"publishedAt": "2026-05-30"', '"subscriberSeries"', '"historyNote"', '"channelName": "Bevry Study Group"']) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
  for (const marker of ["videosTableHtml", "renderVideo", "channelHistoryPanels", "channelSubscriberCards", "Every YouTube video", "Video details"]) {
    assert.ok(recordHtml.includes(marker), marker);
  }
});

test("Twitch card and detail page are public and complete", () => {
  for (const marker of ['"id": "twitch"', '"sub": "329 recorded views · 17 clips · 3 VODs · since Aug 2015"', '"seriesNote": "Recorded views on public VODs and clips, 2021–2022."']) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
  for (const marker of ["twitchDetailHtml", "Twitch recorded views", "Public VODs", "Public clips"]) {
    assert.ok(recordHtml.includes(marker), marker);
  }
});

test("education and general copy avoid record terminology", () => {
  for (const marker of ["delivered sessions", "Delivered sessions by year"]) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
  for (const removed of ["Delivered records", "delivered records", "All recorded metrics", "Related records", "All recorded income"]) {
    assert.ok(!recordHtml.includes(removed), removed);
    assert.ok(!impactDataJs.includes(removed), removed);
  }
  for (const removed of ["Public impact record", "Verified public records", "source record", "Open any card for its record"]) {
    for (const [name, html] of [["index", indexHtml], ["balupton", baluptonHtml], ["record", recordHtml], ["impact.js", impactJs]]) {
      assert.ok(!html.includes(removed), name + ": " + removed);
    }
  }
});

test("mobile topbar keeps currency top right and exposes the site switch", () => {
  for (const [name, html] of [["index", indexHtml], ["balupton", baluptonHtml]]) {
    assert.ok(html.includes('class="topbar-tools"'), name);
    assert.ok(html.includes('class="seg site-seg"'), name);
    assert.ok(html.includes('All impact'), name);
    assert.ok(html.includes('Bevry'), name);
    const tools = html.indexOf('topbar-tools');
    const currency = html.indexOf('id="currency-toggle"', tools);
    const siteSeg = html.indexOf('class="seg site-seg"', tools);
    assert.ok(tools > 0 && currency > tools && siteSeg > currency, name);
  }
  assert.ok(recordHtml.includes('class="seg site-seg"'));
  assert.ok(recordHtml.indexOf('id="currency-toggle"') < recordHtml.indexOf('class="seg site-seg"'));
  assert.ok(recordHtml.includes('setupSiteSwitch'));
  assert.ok(recordHtml.includes('.topbar-tools'));
  assert.ok(recordHtml.includes('grid-template-areas:"brand tools" "crumbs crumbs"'));
  assert.ok(impactCss.includes('.topbar-tools'));
  assert.ok(impactCss.includes('.site-seg'));
});

test("section 2 uses npm and GitHub scope cards instead of combined tables", () => {
  for (const marker of ['"scopePanels"', '"title": "npm creations"', '"title": "npm contributions"', '"title": "GitHub creations"', '"title": "GitHub contributions"']) {
    assert.ok(impactDataJs.includes(marker), marker);
  }
  assert.ok(impactJs.includes("scopeKeys"));
  assert.ok(impactJs.includes("npm-contributions"));
  assert.ok(impactJs.includes("github-contributions"));
  assert.ok(!impactJs.includes("<h3>Top npm packages</h3>"));
  assert.ok(!impactJs.includes("<h3>Top repositories</h3>"));
});

test("large tables lazy load 100 rows at a time and forum posts list only author posts", () => {
  assert.ok(recordHtml.includes("LAZY_PAGE_SIZE = 100"));
  assert.ok(recordHtml.includes('class="lazy-row"'));
  assert.ok(recordHtml.includes("maybeRevealLazyTables"));
  assert.ok(recordHtml.includes('post.username === "balupton"'));
  assert.ok(recordHtml.includes("publicDiscourseCategories"));
  assert.ok(recordHtml.includes("Publicly accessible posts created by Benjamin Lupton in public categories"));
  assert.ok(recordHtml.includes("Aggregate forum totals include all"));
  assert.ok(recordHtml.includes("-webkit-text-size-adjust:100%"));
  assert.ok(recordHtml.includes(".data-table .link-btn"));
});

test("Cloudflare pages expose historic daily domain analytics", () => {
  assert.ok(impactDataJs.includes('"seriesNote": "Monthly page views across active domains'));
  assert.ok(impactDataJs.includes('"detail": "Cloudflare web analytics across active domains, 2025-12-29 to 2026-12-27."'));
  assert.ok(impactDetailDataJs.includes('"cloudflareHistory"'));
  assert.ok(recordHtml.includes("cloudflareHistoryHtml"));
  assert.ok(recordHtml.includes("Cloudflare daily history"));
  assert.ok(recordHtml.includes("Daily history for"));
  assert.ok(recordHtml.includes("Requests over time"));
});

test("item detail pages drill into children without linking adjacent peers", () => {
  for (const removed of ["Top video on channel", "More videos from", "More from ", "Other sessions at "]) {
    assert.ok(!recordHtml.includes(removed), removed);
  }
  for (const kept of ["All ${esc(channel.name)} videos", "Sessions using this deck", "Posts by Benjamin Lupton in this topic", "Linked slides", "Linked package"]) {
    assert.ok(recordHtml.includes(kept), kept);
  }
});
