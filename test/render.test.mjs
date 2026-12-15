import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { buildIndexPayload, buildNpmPayload, buildReposPayload } from "../src/api.js";
import { DESIGNS, THEMES } from "../src/config.js";
import { formatNumber, fitFontSize, formatDate, escapeXml } from "../src/format.js";
import { buildNpmModel, buildReposModel } from "../src/model.js";
import { PALETTES, themeCss } from "../src/palettes.js";
import { renderBanner } from "../src/render.js";
import { chartGeometry, yearTicks, stackedBarGeometry } from "../src/series.js";

const snapshot = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
const models = {
  "npm/bevryme": buildNpmModel(snapshot, "bevryme"),
  "npm/balupton": buildNpmModel(snapshot, "balupton"),
  repos: buildReposModel(snapshot),
};

test("format helpers produce stable output", () => {
  assert.equal(formatNumber(1234567), "1,234,567");
  assert.equal(formatNumber(0), "0");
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
  assert.deepEqual(yearTicks([{ month: "2011-01" }, { month: "2026-01" }], 2), ["2011", "2026"]);
  assert.deepEqual(yearTicks([{ month: "2011-01" }, { month: "2013-01" }, { month: "2015-01" }], 3), ["2011", "2013", "2015"]);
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

test("repository banner includes each metric label and graph in the model", () => {
  const model = models.repos;
  assert.deepEqual(model.panels.map((panel) => panel.label), ["REPOSITORIES", "STARS", "CONTRIBUTORS"]);
  for (const panel of model.panels) {
    assert.ok(panel.points.length > 1);
    assert.equal(panel.points.at(-1).value, Number(panel.value.replaceAll(",", "")));
  }
});

test("renderBanner rejects unknown designs and themes", () => {
  assert.throws(() => renderBanner(models.repos, { design: "unknown" }), /Unknown design/);
  assert.throws(() => renderBanner(models.repos, { design: "aurora", theme: "sepia" }), /Unknown theme/);
  assert.equal(renderBanner(null, { design: "aurora" }), null);
});

test("themeCss exposes light, dark, and auto palettes", () => {
  const auto = themeCss("aurora", "auto");
  assert.ok(auto.includes("@media (prefers-color-scheme: dark)"));
  assert.ok(auto.includes("--accent-a"));
  assert.ok(!themeCss("aurora", "light").includes("@media"));
  assert.ok(themeCss("aurora", "dark").includes(PALETTES.aurora.dark.bg));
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
  assert.equal(reposPayload.metrics.repositories, snapshot.repos.owned.metrics.repositories);
  assert.ok(Array.isArray(reposPayload.series.stars));
  assert.ok(reposPayload.topRepositories.length > 0);

  const index = buildIndexPayload(snapshot);
  assert.equal(index.designs.length, 3);
  assert.equal(index.themes.length, 3);
  assert.equal(index.endpoints.npmBaluptonSvg, "/v1/npm/balupton.svg");
  assert.equal(index.endpoints.reposSvg, "/v1/repos.svg");
});
