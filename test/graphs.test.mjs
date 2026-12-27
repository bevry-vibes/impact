import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const indexHtml = read("public/index.html");
const baluptonHtml = read("public/balupton.html");
const appJs = read("public/app.js");
const graphsJs = read("public/graphs.js");
const stylesCss = read("public/styles.css");

test("both public sites include the interactive graph explorer", () => {
  for (const [name, html] of [["index", indexHtml], ["balupton", baluptonHtml]]) {
    assert.ok(html.includes('id="graphs"'), name);
    assert.ok(html.includes('id="graph-explorer"'), name);
    assert.ok(html.includes('id="graph-breadcrumb"'), name);
    assert.ok(html.includes('id="graph-view"'), name);
    assert.match(html, /<script src="\/graphs\.js\?v=20261228r"><\/script>/, name);
    assert.match(html, /<a href="#graphs">Graphs<\/a>/, name);
  }
});

test("feature cards include explore-all links and total rows", () => {
  assert.ok(indexHtml.includes('id="explore-bevry-packages"'));
  assert.ok(indexHtml.includes('id="explore-repositories"'));
  assert.ok(indexHtml.includes('id="explore-community"'));
  assert.ok(indexHtml.includes('data-dataset-jump="packages"'));
  assert.ok(indexHtml.includes('data-dataset-jump="repositories"'));
  assert.ok(indexHtml.includes('class="rank-total"'));
  assert.ok(indexHtml.includes("Total · 258 packages"));
  assert.ok(indexHtml.includes("Total · 364 repositories"));
  assert.ok(baluptonHtml.includes('id="explore-bevry-packages"'));
  assert.ok(baluptonHtml.includes('id="explore-balupton-packages"'));
  assert.ok(baluptonHtml.includes('id="explore-repositories"'));
  assert.ok(baluptonHtml.includes('data-dataset-filter="@bevryme"'));
  assert.ok(baluptonHtml.includes('data-dataset-filter="@balupton"'));
  assert.ok(baluptonHtml.includes("Total · 258 packages"));
  assert.ok(baluptonHtml.includes("Total · 64 packages"));
  assert.ok(baluptonHtml.includes("Total · 397 repositories"));
  assert.ok(baluptonHtml.includes('id="experience"'));
  assert.ok(baluptonHtml.includes('id="career-timeline"'));
  assert.ok(baluptonHtml.includes('href="#experience"'));
  assert.ok(baluptonHtml.includes("/v1/career.json"));
  assert.ok(baluptonHtml.includes("/v1/coda.json"));
  assert.ok(indexHtml.includes("/v1/coda.json"));
  assert.ok(baluptonHtml.includes('id="employee-income"'));
  assert.ok(baluptonHtml.includes("/v1/employee-income.json"));
  assert.ok(baluptonHtml.includes('data-graph-link="employee-income"'));
  assert.ok(!indexHtml.includes('id="employee-income"'));
  assert.ok(appJs.includes('id: "employee-income"'));
  assert.ok(baluptonHtml.includes('data-graph-link="coda-packs"'));
  assert.ok(indexHtml.includes('data-graph-link="coda-packs"'));
  assert.ok(appJs.includes("renderCareer"));
  assert.ok(appJs.includes("loadCareer"));
  assert.ok(appJs.includes('id: "experience"'));
  assert.ok(!baluptonHtml.includes("Pty Ltd shut down"));
  assert.ok(!baluptonHtml.includes("Changes to Bevry"));
  assert.ok(!indexHtml.includes("Pty Ltd"));
  assert.ok(!appJs.includes("Pty Ltd shut down"));
  assert.ok(!appJs.includes("Changes to Bevry"));
  assert.ok(!graphsJs.includes("Pty Ltd shut down"));
  assert.ok(!graphsJs.includes("Changes to Bevry"));
  assert.ok(appJs.includes("rank-total"));
  assert.ok(appJs.includes("options.total"));
  assert.ok(appJs.includes("data-dataset-jump"));
  assert.ok(appJs.includes("datasetFilter"));
});

test("graph explorer covers every ecosystem and drill-down layer", () => {
  for (const marker of [
    "buildNpmEcosystems",
    "buildRepoEcosystems",
    "buildDiscourseEcosystem",
    "buildCloudflareEcosystem",
    "buildYoutubeEcosystem",
    "buildTwitchEcosystem",
    "buildMediumEcosystem",
    "buildBlueskyEcosystem",
    "buildInaturalistEcosystem",
    "buildCratesEcosystem",
    "buildSponsorSourceEcosystem",
    "buildFundingEcosystem",
    "buildBillingEcosystem",
    "buildTideliftEcosystem",
    "buildEducationEcosystem",
    "buildGistsEcosystem",
    "buildStackExchangeEcosystem",
    "buildGitlabEcosystem",
    "buildResearchGateEcosystem",
    "buildWebsiteEcosystem",
    "buildCodaPacksEcosystem",
    "buildEmployeeIncomeEcosystem",
    "buildBillingActivitiesEcosystem",
    "GRAPH_CATEGORIES",
    "renderMiniChart",
    "wireMiniCharts",
    "data-graph-category",
    "data-graph-link",
    "data-graph-open",
    "data-graph-item",
    "data-graph-chart",
    "itemId",
    "drill",
    "wireChart",
  ]) {
    assert.ok(graphsJs.includes(marker), `missing ${marker}`);
  }
  assert.ok(stylesCss.includes(".graph-explorer"));
  assert.ok(stylesCss.includes(".graph-hbar"));
  assert.ok(stylesCss.includes(".graph-tooltip"));
  assert.ok(stylesCss.includes(".rank-list li.rank-total"));
});
