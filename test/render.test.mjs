import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { buildBillingPayload, buildBillingProviderPayload, buildDiscoursePayload, buildIndexPayload, buildNpmPayload, buildReposPayload, buildSponsorsPayload } from "../src/api.js";
import { DESIGNS, THEMES } from "../src/config.js";
import { formatCurrencyCents, formatNumber, fitFontSize, formatDate, escapeXml } from "../src/format.js";
import { buildBillingModel, buildDiscourseModel, buildNpmModel, buildReposModel, buildSponsorsModel } from "../src/model.js";
import { PALETTES, themeCss } from "../src/palettes.js";
import { buildTimelineMarkers, renderBanner } from "../src/render.js";
import { chartGeometry, stackedBarGeometry } from "../src/series.js";

const snapshot = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
const models = {
  "npm/bevryme": buildNpmModel(snapshot, "bevryme"),
  "npm/balupton": buildNpmModel(snapshot, "balupton"),
  "repos/owned": buildReposModel(snapshot, "owned"),
  "repos/bevry-creations": buildReposModel(snapshot, "bevry-creations"),
  "repos/balupton-contributions": buildReposModel(snapshot, "balupton-contributions"),
  sponsors: buildSponsorsModel(snapshot),
  "sponsors/opencollective": buildSponsorsModel(snapshot, "opencollective"),
  "billing/bevry": buildBillingModel(snapshot, "bevry"),
  "billing/consulting": buildBillingModel(snapshot, "consulting"),
  "billing/balupton": buildBillingModel(snapshot, "balupton"),
  discourse: buildDiscourseModel(snapshot),
};

test("format helpers produce stable output", () => {
  assert.equal(formatNumber(1234567), "1,234,567");
  assert.equal(formatNumber(0), "0");
  assert.equal(formatCurrencyCents(900), "$9");
  assert.equal(formatCurrencyCents(123456), "$1,234.56");
  assert.equal(formatCurrencyCents(250000), "$2,500");
  assert.equal(formatDate("2026-12-15T11:00:00.000Z"), "15 Dec 2026");
  assert.equal(escapeXml(`<&>"'`), "&lt;&amp;&gt;&quot;&apos;");
  assert.equal(fitFontSize("12345", 100, 40), 33);
  assert.equal(fitFontSize("1", 100, 40), 40);
});

test("series helpers build valid geometry", () => {
  const geometry = chartGeometry([0, 5, 10], { x: 10, y: 20, width: 100, height: 50 });
  assert.ok(geometry.line.startsWith("M10.00 70.00"));
  assert.equal(geometry.points.length, 3);
  assert.equal(geometry.points.at(-1)[0], 110);
  assert.ok(geometry.area.endsWith("Z"));
  assert.equal(chartGeometry([], { x: 0, y: 0, width: 10, height: 10 }), null);
  const segments = stackedBarGeometry([{ value: 1 }, { value: 3 }], { x: 0, y: 0, width: 102, height: 10 }, 2);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].width, 25);
});

for (const design of DESIGNS) {
  for (const [scope, model] of Object.entries(models)) {
    for (const theme of THEMES) {
      test(`renders ${design.id} ${scope} ${theme}`, () => {
        assert.ok(model, `missing model for ${scope}`);
        const svg = renderBanner(model, { design: design.id, theme });
        assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="\d+"/);
        assert.ok(svg.includes(`height="${design.height}"`));
        assert.ok(svg.includes("<title id=\"banner-title\">"));
        assert.ok(svg.includes("<desc id=\"banner-desc\">"));
        assert.ok(!svg.includes("undefined"));
        assert.ok(!svg.includes("NaN"));
        for (const panel of model.panels) {
          assert.ok(svg.includes(panel.label), `missing label ${panel.label}`);
          assert.ok(svg.includes(panel.value), `missing value ${panel.value}`);
          assert.ok(svg.includes(panel.caption), `missing caption ${panel.caption}`);
        }
        if (theme === "auto") {
          assert.ok(svg.includes("@media (prefers-color-scheme: dark)"));
        } else {
          assert.ok(!svg.includes("@media (prefers-color-scheme: dark)"));
        }
        if (theme === "dark") {
          assert.ok(svg.includes(PALETTES[design.id].dark.bg));
        }
        if (theme === "light") {
          assert.ok(svg.includes(PALETTES[design.id].light.bg));
        }
        if (scope === "npm/bevryme" && model.avatar === null) {
          assert.ok(svg.includes(">B</text>"));
        }
        if (model.avatar) {
          assert.ok(svg.includes("data:image/jpeg;base64,"));
        }
      });
    }
  }
}

test("npm banner includes each metric label and graph in the model", () => {
  const model = models["npm/bevryme"];
  assert.deepEqual(model.panels.map((panel) => panel.label), ["PACKAGES", "MONTHLY DOWNLOADS", "ALL-TIME DOWNLOADS"]);
  for (const panel of model.panels) {
    assert.ok(panel.points.length > 1);
    assert.ok(panel.points.every((point) => Number.isFinite(point.value) && point.value >= 0));
  }
  assert.equal(model.panels[0].value, formatNumber(snapshot.npm.bevryme.packagesCount));
  assert.equal(model.panels[1].value, formatNumber(snapshot.npm.bevryme.monthlyDownloads));
  assert.equal(model.panels[2].value, formatNumber(snapshot.npm.bevryme.allTimeDownloads));
  const svg = renderBanner(model, { design: "aurora", theme: "light" });
  assert.ok(svg.includes(snapshot.npm.bevryme.packagesCount.toLocaleString("en-US")));
});

test("timeline markers always emphasize start and end years", () => {
  const markers = buildTimelineMarkers([{ label: "2015" }, { label: "2026" }], { x: 0, width: 333 }, { tickSize: 10 });
  assert.equal(markers.length, 12);
  assert.equal(markers[0].year, "2015");
  assert.equal(markers[0].labeled, true);
  assert.equal(markers[0].emphasis, "edge");
  assert.equal(markers.at(-1).year, "2026");
  assert.equal(markers.at(-1).labeled, true);
  assert.equal(markers.at(-1).emphasis, "edge");
  assert.equal(markers.find((marker) => marker.year === "2016").kind, "year");
  assert.equal(markers.find((marker) => marker.year === "2020").kind, "ten");
  assert.equal(markers.find((marker) => marker.year === "2020").labeled, true);
  assert.equal(markers.find((marker) => marker.year === "2025").kind, "five");
  assert.equal(markers.find((marker) => marker.year === "2025").labeled, false);

  const narrow = buildTimelineMarkers([{ label: "2015" }, { label: "2026" }], { x: 0, width: 60 }, { tickSize: 10 });
  assert.deepEqual(narrow.filter((marker) => marker.labeled).map((marker) => marker.year), ["2015", "2026"]);

  const repoMarkers = buildTimelineMarkers([{ label: "2009" }, { label: "2026" }], { x: 0, width: 333 }, { tickSize: 10 });
  assert.equal(repoMarkers[0].year, "2009");
  assert.equal(repoMarkers.at(-1).year, "2026");
  assert.equal(repoMarkers.find((marker) => marker.year === "2010").labeled, false);
  assert.equal(repoMarkers.find((marker) => marker.year === "2015").labeled, true);
  assert.equal(repoMarkers.find((marker) => marker.year === "2025").labeled, false);

  const svg = renderBanner(models["npm/bevryme"], { design: "aurora", theme: "light" });
  assert.ok(svg.includes('stroke-dasharray="2 3"'));
  assert.ok(svg.includes(">2011</text>"));
  assert.ok(svg.includes(">2026</text>"));
  assert.ok(svg.includes(">2020</text>"));
  assert.ok(!svg.includes(">2025</text>"));
});

test("repository banners include each metric label and graph in the model", () => {
  for (const scope of ["owned", "bevry-creations", "balupton-contributions"]) {
    const model = models[`repos/${scope}`];
    assert.ok(model, scope);
    assert.equal(model.scope, scope);
    const expectedLabels = scope === "balupton-contributions" ? ["REPOS", "COMMITS", "ISSUES"] : ["REPOSITORIES", "STARS", "CONTRIBUTORS"];
    assert.deepEqual(model.panels.map((panel) => panel.label), expectedLabels);
    for (const panel of model.panels) {
      assert.ok(panel.points.length > 1, scope);
      assert.equal(panel.points.at(-1).value, Number(panel.value.replaceAll(",", "")), scope);
    }
  }
  assert.equal(models["repos/bevry-creations"].name, "Bevry creations");
  assert.equal(models["repos/bevry-creations"].monogram, "B");
  assert.equal(models["repos/bevry-creations"].avatar, null);
  assert.equal(models["repos/balupton-contributions"].name, "balupton contributions");
  assert.ok(models["repos/balupton-contributions"].avatar.startsWith("data:image/jpeg;base64,"));
  assert.equal(buildReposModel(snapshot, "missing"), null);
});

test("sponsor banner uses active sponsors, monthly sponsorship, and total sponsorship panels", () => {
  const model = models.sponsors;
  assert.ok(model, "missing sponsors model");
  assert.deepEqual(model.panels.map((panel) => panel.label), ["ACTIVE SPONSORS", "MONTHLY SPONSORSHIP", "TOTAL SPONSORSHIP"]);
  assert.equal(model.panels[0].value, formatNumber(snapshot.sponsors.github.metrics.activeSponsors));
  assert.equal(model.panels[1].value, formatCurrencyCents(snapshot.sponsors.github.metrics.monthlySponsorshipCents));
  assert.equal(model.panels[2].value, formatCurrencyCents(snapshot.sponsors.github.metrics.totalSponsorshipCents));
  for (const panel of model.panels) {
    assert.ok(panel.points.length > 1);
    assert.ok(panel.points.every((point) => Number.isFinite(point.value) && point.value >= 0));
  }
  assert.equal(buildSponsorsModel(snapshot) !== null, true);
});

test("renderBanner rejects unknown designs and themes", () => {
  assert.throws(() => renderBanner(models["repos/owned"], { design: "unknown" }), /Unknown design/);
  assert.throws(() => renderBanner(models["repos/owned"], { design: "aurora", theme: "sepia" }), /Unknown theme/);
  assert.equal(renderBanner(null, { design: "aurora" }), null);
});

test("every chart has a 100%/50% left legend and centred edge labels in all designs", () => {
  for (const design of DESIGNS) {
    for (const [scope, model] of Object.entries(models)) {
      const svg = renderBanner(model, { design: design.id, theme: "light" });
      assert.equal((svg.match(/<g class="chart" data-panel=/g) || []).length, model.panels.length, scope);
      assert.equal((svg.match(/>100%<\/text>/g) || []).length, model.panels.length, `${design.id} ${scope} 100%`);
      assert.equal((svg.match(/>50%<\/text>/g) || []).length, model.panels.length, `${design.id} ${scope} 50%`);
      assert.equal((svg.match(/class="chart-hitbox"/g) || []).length, model.panels.length, scope);
      const chartPattern = /<g class="chart" data-panel="([^"]+)" data-plot-x="([0-9.]+)" data-plot-y="([0-9.]+)" data-plot-width="([0-9.]+)" data-plot-height="([0-9.]+)">([\s\S]*?)<\/g>/g;
      for (const match of svg.matchAll(chartPattern)) {
        const [, panelId, plotX, , plotWidth, , content] = match;
        const labels = [...content.matchAll(/<text x="([0-9.]+)"[^>]*class="[^"]*time-label[^"]*"[^>]*text-anchor="middle"[^>]*>([^<]+)<\/text>/g)];
        assert.ok(labels.length >= 2, `${design.id} ${scope} ${panelId} labels`);
        assert.ok(Math.abs(Number(labels[0][1]) - Number(plotX)) <= 0.06, `${design.id} ${scope} ${panelId} start`);
        assert.ok(Math.abs(Number(labels.at(-1)[1]) - (Number(plotX) + Number(plotWidth))) <= 0.06, `${design.id} ${scope} ${panelId} end`);
        assert.ok(labels.every((label) => label[2].length === 4), `${design.id} ${scope} ${panelId} years`);
      }
    }
  }
});

test("Open Collective and Discourse models and payloads expose the expected scopes", () => {
  const openCollective = models["sponsors/opencollective"];
  assert.ok(openCollective);
  assert.deepEqual(openCollective.panels.map((panel) => panel.label), ["ACTIVE SPONSORS", "MONTHLY SPONSORSHIP", "TOTAL SPONSORSHIP"]);
  assert.equal(openCollective.panels[2].value, formatCurrencyCents(snapshot.sponsors.opencollective.metrics.totalSponsorshipCents));
  const ocPayload = buildSponsorsPayload(snapshot, "opencollective");
  assert.equal(ocPayload.id, "opencollective");
  assert.equal(ocPayload.sponsors.length, snapshot.sponsors.opencollective.metrics.publicSponsors);
  assert.ok(ocPayload.sponsors.every((sponsor) => sponsor.privacy === "PUBLIC"));

  const discourse = models.discourse;
  assert.ok(discourse);
  assert.deepEqual(discourse.panels.map((panel) => panel.label), ["TOPICS", "POSTS", "VIEWS"]);
  assert.equal(discourse.panels[0].value, formatNumber(snapshot.discourse.metrics.topics));
  const discoursePayload = buildDiscoursePayload(snapshot);
  assert.equal(discoursePayload.scope, "discourse");
  assert.equal(discoursePayload.id, "community");
  assert.equal(discoursePayload.metrics.views, snapshot.discourse.metrics.views);
  assert.equal(discoursePayload.topics.length, snapshot.discourse.topics.length);
  assert.equal(discoursePayload.posts.length, snapshot.discourse.posts.length);
  assert.equal(buildDiscourseModel(null), null);
  assert.equal(buildSponsorsModel(snapshot, "missing"), null);

  for (const providerId of ["bevry", "consulting", "balupton"]) {
    const billing = models[`billing/${providerId}`];
    assert.ok(billing, providerId);
    assert.deepEqual(billing.panels.map((panel) => panel.id), ["invoices", "clients", "annualBilling"]);
    const provider = snapshot.billing.providers[providerId];
    assert.equal(billing.panels[0].value, formatNumber(provider.metrics.invoices));
    assert.equal(billing.panels[1].value, formatNumber(provider.metrics.clients));
    assert.ok(billing.panels[2].value.includes(provider.metrics.primaryCurrency));
    const payload = buildBillingProviderPayload(snapshot, providerId);
    assert.equal(payload.scope, "billing");
    assert.equal(payload.id, providerId);
    assert.equal(payload.series.invoicesByYear.length, provider.series.invoicesByYear.length);
    assert.equal(payload.series.clientsByYear.length, provider.series.clientsByYear.length);
    assert.equal(payload.annualAverages.activeYears, provider.metrics.activeYears);
    assert.equal(buildBillingProviderPayload(snapshot, "missing"), null);
    assert.equal(buildBillingModel(snapshot, "missing"), null);
  }
  const billingPayload = buildBillingPayload(snapshot);
  assert.equal(billingPayload.scope, "billing");
  assert.ok(billingPayload.providers.bevry.series.clientsByYear.length > 0);
});

test("themeCss exposes light, dark, and auto palettes", () => {
  const auto = themeCss("aurora", "auto");
  assert.ok(auto.includes("@media (prefers-color-scheme: dark)"));
  assert.ok(auto.includes("--accent-a"));
  assert.ok(!themeCss("aurora", "light").includes("@media"));
  assert.ok(themeCss("aurora", "dark").includes(PALETTES.aurora.dark.bg));
});

test("dark banner palettes use Aubergine Dusk", () => {
  for (const design of ["aurora", "ledger", "compact"]) {
    const palette = PALETTES[design].dark;
    assert.equal(palette.bg, "#131019", design);
    assert.equal(palette.text, "#F5F0F8", design);
    assert.equal(palette.muted, "#ACA1B8", design);
    assert.equal(palette.accentA, "#62D5A2", design);
    assert.equal(palette.accentB, "#8FB4FF", design);
    assert.equal(palette.accentC, "#D2A2FF", design);
    assert.equal(palette.pillBg, "#163528", design);
  }
  assert.equal(PALETTES.aurora.dark.surface, "#1C1726");
  assert.equal(PALETTES.aurora.dark.frame, "#443A55");
  assert.equal(PALETTES.aurora.dark.glowA, "#62D5A2");
  assert.equal(PALETTES.aurora.dark.glowB, "#8FB4FF");
});

test("JSON payload builders return documented fields", () => {
  const npmPayload = buildNpmPayload(snapshot, "bevryme");
  assert.equal(npmPayload.scope, "npm");
  assert.equal(npmPayload.maintainer, "bevryme");
  assert.equal(npmPayload.metrics.packageCount, snapshot.npm.bevryme.packagesCount);
  assert.equal(npmPayload.metrics.monthlyDownloads, snapshot.npm.bevryme.monthlyDownloads);
  assert.equal(npmPayload.metrics.allTimeDownloads, snapshot.npm.bevryme.allTimeDownloads);
  assert.equal(npmPayload.packages.length, snapshot.npm.bevryme.packagesCount);
  assert.ok(Array.isArray(npmPayload.series.packages));
  assert.equal(buildNpmPayload(snapshot, "missing"), null);

  const reposPayload = buildReposPayload(snapshot);
  assert.equal(reposPayload.scope, "repos");
  assert.equal(reposPayload.id, "owned");
  assert.equal(reposPayload.metrics.repositories, snapshot.repos.owned.metrics.repositories);
  assert.ok(Array.isArray(reposPayload.series.stars));
  assert.ok(reposPayload.topRepositories.length > 0);

  const creationsPayload = buildReposPayload(snapshot, "bevry-creations");
  assert.equal(creationsPayload.id, "bevry-creations");
  assert.equal(creationsPayload.label, "Bevry creations");
  assert.equal(creationsPayload.metrics.owners, 13);
  const contributionsPayload = buildReposPayload(snapshot, "balupton-contributions");
  assert.equal(contributionsPayload.id, "balupton-contributions");
  assert.equal(contributionsPayload.label, "balupton contributions");
  assert.ok(contributionsPayload.metrics.contributedRepositories >= contributionsPayload.metrics.repositories);
  assert.ok(Array.isArray(contributionsPayload.unavailableRepositories));
  assert.equal(buildReposPayload(snapshot, "missing"), null);

  const sponsorsPayload = buildSponsorsPayload(snapshot);
  assert.equal(sponsorsPayload.scope, "sponsors");
  assert.equal(sponsorsPayload.id, "github");
  assert.equal(sponsorsPayload.metrics.activeSponsors, snapshot.sponsors.github.metrics.activeSponsors);
  assert.ok(Array.isArray(sponsorsPayload.sponsors));
  assert.ok(sponsorsPayload.sponsors.every((sponsor) => sponsor.privacy === "PUBLIC"));
  assert.ok(sponsorsPayload.methodology.totalSponsorship.length > 0);

  const index = buildIndexPayload(snapshot);
  assert.equal(index.designs.length, 3);
  assert.equal(index.themes.length, 3);
  assert.equal(index.endpoints.npmBaluptonSvg, "/v1/npm/balupton.svg");
  assert.equal(index.endpoints.reposBevryCreationsSvg, "/v1/repos/bevry-creations.svg");
  assert.equal(index.endpoints.reposBaluptonContributionsSvg, "/v1/repos/balupton-contributions.svg");
  assert.equal(index.endpoints.reposSvg, "/v1/repos.svg");
  assert.equal(index.endpoints.sponsorsSvg, "/v1/sponsors.svg");
  assert.equal(index.endpoints.sponsorsJson, "/v1/sponsors.json");
  assert.equal(index.endpoints.sponsorsOpencollectiveSvg, "/v1/sponsors/opencollective.svg");
  assert.equal(index.endpoints.sponsorsOpencollectiveJson, "/v1/sponsors/opencollective.json");
  assert.equal(index.endpoints.discourseSvg, "/v1/discourse.svg");
  assert.equal(index.endpoints.discourseJson, "/v1/discourse.json");
  assert.ok(index.metrics.sponsorsBySource.opencollective);
  assert.ok(index.metrics.discourse);
  assert.ok(index.metrics.sponsorSources.github);
  assert.ok(index.metrics.sponsorSources.opencollective);
  assert.equal(index.metrics.sponsorSources.thanksdev.status, "available");
  assert.equal(index.metrics.sponsorSources.thanksdev.windows.last30Days.totalCents, 1007);
  assert.ok(index.metrics.repos["bevry-creations"]);
  assert.ok(index.metrics.repos["balupton-contributions"]);
  assert.ok(index.metrics.repos["balupton-contributions"].commitsByBalupton > 0);
  assert.ok(typeof index.metrics.repos["balupton-contributions"].issuesByBalupton === "number");
  assert.ok(index.metrics.sponsors);
  assert.equal(index.metrics.sponsors.monthlySponsorshipCents, snapshot.sponsors.github.metrics.monthlySponsorshipCents);
});
