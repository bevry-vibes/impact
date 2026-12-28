import assert from "node:assert/strict";
import test from "node:test";

import { handleRequest } from "../worker/index.js";

const env = {
  SNAPSHOT_URL: "local",
  ASSETS: {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/") return new Response("<!doctype html><title>landing</title>", { headers: { "Content-Type": "text/html" } });
      if (path === "/balupton.html") return new Response("<!doctype html><title>balupton landing</title>", { headers: { "Content-Type": "text/html" } });
      if (path === "/record.html") return new Response("<!doctype html><title>record detail</title>", { headers: { "Content-Type": "text/html" } });
      return new Response("Not found\n", { status: 404 });
    },
  },
};

function get(path, init = {}) {
  return handleRequest(new Request(`https://impact.bevry.me${path}`, init), env);
}

function getHost(host, path, init = {}) {
  return handleRequest(new Request(`https://${host}${path}`, init), env);
}

test("serves SVG banners with cache and resource headers", async () => {
  const response = await get("/v1/npm/bevryme.svg?design=aurora&theme=auto");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/svg+xml; charset=utf-8");
  assert.match(response.headers.get("cache-control"), /max-age=300/);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.ok(response.headers.get("etag"));
  const body = await response.text();
  assert.ok(body.startsWith("<svg"));
  assert.ok(body.includes("@media (prefers-color-scheme: dark)"));
});

test("supports explicit themes, repos scope, and default design", async () => {
  const dark = await get("/v1/npm/balupton.svg?theme=dark");
  assert.equal(dark.status, 200);
  assert.ok(!(await dark.text()).includes("@media (prefers-color-scheme: dark)"));
  const repos = await get("/v1/repos.svg?design=compact");
  assert.equal(repos.status, 200);
  assert.ok((await repos.text()).includes("CONTRIBUTORS"));
  const reposAlias = await get("/v1/repos/owned.json");
  assert.equal(reposAlias.status, 200);
  assert.equal((await reposAlias.json()).scope, "repos");
});

test("returns ETag 304 for unchanged conditional requests", async () => {
  const first = await get("/v1/repos.svg?design=ledger&theme=light");
  const etag = first.headers.get("etag");
  const second = await get("/v1/repos.svg?design=ledger&theme=light", { headers: { "If-None-Match": etag } });
  assert.equal(second.status, 304);
  assert.equal(await second.text(), "");
});

test("serves JSON payloads and index metadata", async () => {
  const npm = await get("/v1/npm/bevryme.json");
  assert.equal(npm.status, 200);
  assert.equal(npm.headers.get("content-type"), "application/json; charset=utf-8");
  const payload = await npm.json();
  assert.equal(payload.scope, "npm");
  assert.equal(payload.maintainer, "bevryme");
  assert.ok(payload.packages.length > 0);

  const index = await get("/v1/index.json");
  assert.equal(index.status, 200);
  const indexJson = await index.json();
  assert.equal(indexJson.designs.length, 3);
  assert.equal(indexJson.endpoints.npmBaluptonSvg, "/v1/npm/balupton.svg");

  const snapshot = await get("/v1/snapshot.json");
  assert.equal(snapshot.status, 200);
  assert.equal((await snapshot.json()).schemaVersion, 1);

  const health = await get("/healthz");
  assert.deepEqual(await health.json().then((json) => json.ok), true);
});

test("serves both new GitHub repository scopes", async () => {
  for (const scope of ["bevry-creations", "balupton-contributions"]) {
    const svg = await get(`/v1/repos/${scope}.svg?design=ledger&theme=light`);
    assert.equal(svg.status, 200, scope);
    assert.equal(svg.headers.get("content-type"), "image/svg+xml; charset=utf-8");
    const body = await svg.text();
    const expectedLabels = scope === "bevry-creations" ? ["REPOSITORIES", "STARS", "CONTRIBUTORS"] : ["REPOS", "COMMITS", "ISSUES"];
    for (const label of expectedLabels) assert.ok(body.includes(label), scope);
    assert.ok(body.includes("<title id=\"banner-title\">"), scope);
    const json = await get(`/v1/repos/${scope}.json`);
    assert.equal(json.status, 200, scope);
    const payload = await json.json();
    assert.equal(payload.scope, "repos");
    assert.equal(payload.id, scope);
    assert.equal(payload.label, scope === "bevry-creations" ? "Bevry creations" : "balupton contributions");
    assert.ok(payload.series.repositories.length > 1);
  }
  const index = await (await get("/v1/index.json")).json();
  assert.equal(index.endpoints.reposBevryCreationsSvg, "/v1/repos/bevry-creations.svg");
  assert.equal(index.endpoints.reposBaluptonContributionsSvg, "/v1/repos/balupton-contributions.svg");
  assert.ok(index.metrics.repos["bevry-creations"].repositories > 0);
  assert.ok(index.metrics.repos["balupton-contributions"].repositories > 0);
});

test("ignores a remote snapshot older than the bundled snapshot", async () => {
    const originalFetch = globalThis.fetch;
    const stale = { schemaVersion: 1, generatedAt: "2020-01-01T00:00:00.000Z", npm: {}, repos: {} };
    globalThis.fetch = async () => new Response(JSON.stringify(stale), { status: 200, headers: { "Content-Type": "application/json" } });
    try {
      const response = await handleRequest(
        new Request("https://impact.bevry.me/v1/repos/bevry-creations.svg"),
        { SNAPSHOT_URL: "https://example.test/stale-snapshot.json" },
      );
      assert.equal(response.status, 200);
      assert.ok((await response.text()).includes("REPOSITORIES"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("serves the sponsors banner and JSON", async () => {
  for (const format of ["svg", "json"]) {
    const response = await get(`/v1/sponsors.${format}?design=aurora&theme=dark`);
    assert.equal(response.status, 200, format);
    const body = await response.text();
    if (format === "svg") {
      assert.match(response.headers.get("content-type"), /image\/svg\+xml/);
      for (const label of ["ACTIVE SPONSORS", "MONTHLY SPONSORSHIP", "TOTAL SPONSORSHIP"]) assert.ok(body.includes(label));
    } else {
      assert.match(response.headers.get("content-type"), /application\/json/);
      const payload = JSON.parse(body);
      assert.equal(payload.scope, "sponsors");
      assert.equal(payload.id, "github");
      assert.ok(Array.isArray(payload.sponsors));
      assert.ok(payload.sponsors.every((sponsor) => sponsor.privacy === "PUBLIC"));
    }
  }
  const index = await (await get("/v1/index.json")).json();
  assert.equal(index.endpoints.sponsorsSvg, "/v1/sponsors.svg");
  assert.equal(index.endpoints.sponsorsGithubSvg, "/v1/sponsors/github.svg");
  assert.ok(index.metrics.sponsors.monthlySponsorshipCents > 0);
});

test("serves Open Collective and Discourse banners and JSON", async () => {
  for (const format of ["svg", "json"]) {
    const openCollective = await get(`/v1/sponsors/opencollective.${format}?design=compact&theme=light`);
    assert.equal(openCollective.status, 200, `opencollective ${format}`);
    if (format === "svg") {
      assert.match(openCollective.headers.get("content-type"), /image\/svg\+xml/);
      const body = await openCollective.text();
      for (const label of ["ACTIVE SPONSORS", "MONTHLY SPONSORSHIP", "TOTAL SPONSORSHIP"]) assert.ok(body.includes(label));
    } else {
      const payload = await openCollective.json();
      assert.equal(payload.scope, "sponsors");
      assert.equal(payload.id, "opencollective");
      assert.equal(payload.metrics.totalSponsorshipCents, 16000);
      assert.ok(payload.sponsors.every((sponsor) => sponsor.privacy === "PUBLIC"));
    }
    const discourse = await get(`/v1/discourse.${format}?design=ledger&theme=dark`);
    assert.equal(discourse.status, 200, `discourse ${format}`);
    if (format === "svg") {
      assert.match(discourse.headers.get("content-type"), /image\/svg\+xml/);
      const body = await discourse.text();
      for (const label of ["TOPICS", "POSTS", "VIEWS"]) assert.ok(body.includes(label));
    } else {
      const payload = await discourse.json();
      assert.equal(payload.scope, "discourse");
      assert.equal(payload.id, "community");
      assert.ok(payload.metrics.topics > 0);
      assert.equal(payload.topics.length, payload.metrics.topics);
      assert.ok(payload.posts.length > 0);
      assert.ok(Array.isArray(payload.series.views));
    }
  }
});

test("validates query parameters and paths", async () => {
  const badDesign = await get("/v1/repos.svg?design=nope");
  assert.equal(badDesign.status, 400);
  assert.match((await badDesign.json()).error, /Unknown design/);
  const badTheme = await get("/v1/repos.svg?theme=sepia");
  assert.equal(badTheme.status, 400);
  assert.match((await badTheme.json()).error, /Unknown theme/);
  const unknownMaintainer = await get("/v1/npm/nobody.svg");
  assert.equal(unknownMaintainer.status, 404);
  const unknownPath = await get("/v1/whatever.json");
  assert.equal(unknownPath.status, 404);
  const method = await get("/v1/repos.json", { method: "POST" });
  assert.equal(method.status, 405);
  const landing = await get("/");
  assert.equal(landing.status, 200);
  assert.match(await landing.text(), /landing/);
});

test("serves new data source JSON endpoints and index metadata", async () => {
  for (const [path, scope] of [
    ["/v1/crates.json", "crates"],
    ["/v1/social.json", "social"],
    ["/v1/gists.json", "gists"],
    ["/v1/education.json", "education"],
    ["/v1/stackexchange.json", "stackexchange"],
    ["/v1/gitlab.json", "gitlab"],
    ["/v1/researchgate.json", "researchgate"],
    ["/v1/career.json", "career"],
    ["/v1/coda.json", "coda"],
    ["/v1/employee-income.json", "employee-income"],
    ["/v1/cloudflare.json", "cloudflare"],
    ["/v1/funding.json", "funding"],
    ["/v1/billing.json", "billing"],
    ["/v1/billing/bevry.json", "billing"],
    ["/v1/billing/consulting.json", "billing"],
    ["/v1/billing/balupton.json", "billing"],
    ["/v1/tidelift.json", "tidelift"],
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /application\/json/);
    const payload = await response.json();
    assert.equal(payload.scope, scope, path);
  }
  const index = await (await get("/v1/index.json")).json();
  assert.equal(index.endpoints.cratesJson, "/v1/crates.json");
  assert.equal(index.endpoints.socialJson, "/v1/social.json");
  assert.equal(index.endpoints.gistsJson, "/v1/gists.json");
  assert.equal(index.endpoints.educationJson, "/v1/education.json");
  assert.equal(index.endpoints.stackexchangeJson, "/v1/stackexchange.json");
  assert.equal(index.endpoints.gitlabJson, "/v1/gitlab.json");
  assert.equal(index.endpoints.researchgateJson, "/v1/researchgate.json");
  assert.equal(index.endpoints.websiteJson, undefined);
  assert.equal(index.endpoints.careerJson, "/v1/career.json");
  assert.equal(index.endpoints.codaJson, "/v1/coda.json");
  assert.equal(index.endpoints.employeeIncomeJson, "/v1/employee-income.json");
  assert.equal(index.endpoints.cloudflareJson, "/v1/cloudflare.json");
  assert.equal(index.metrics.career.entries, 11);
  assert.equal(index.metrics.coda.publishedPacks, 6);
  assert.equal(index.metrics.coda.observedPaidSubscriptions, 29);
  assert.equal(index.metrics.employeeIncome.employers, 2);
  assert.equal(index.metrics.employeeIncome.recordedGrossCents, 5561673);
  assert.equal(index.endpoints.fundingJson, "/v1/funding.json");
  assert.equal(index.endpoints.billingJson, "/v1/billing.json");
  assert.equal(index.endpoints.billingBevrySvg, "/v1/billing/bevry.svg");
  assert.equal(index.endpoints.billingBevryJson, "/v1/billing/bevry.json");
  assert.equal(index.endpoints.billingConsultingSvg, "/v1/billing/consulting.svg");
  assert.equal(index.endpoints.billingConsultingJson, "/v1/billing/consulting.json");
  assert.equal(index.endpoints.billingBaluptonSvg, "/v1/billing/balupton.svg");
  assert.equal(index.endpoints.billingBaluptonJson, "/v1/billing/balupton.json");
  assert.equal(index.endpoints.tideliftJson, "/v1/tidelift.json");
  assert.ok(index.metrics.crates.crates >= 0);
  assert.ok(index.metrics.social.youtube.channels.length > 0);
  assert.ok(index.metrics.cloudflare.metrics.requests >= 0);
  assert.ok(index.metrics.highlights.topPackages.length > 0);
  assert.ok(index.metrics.highlights.topRepositoriesByScope["bevry-creations"].length > 0);
  assert.ok(index.metrics.highlights.topRepositoriesByScope["bevry-creations"].every((repo) => !repo.name.startsWith("denoland/") && !repo.name.startsWith("socketio/")));
  assert.ok(!Object.keys(index.metrics.sponsorSources).includes("tidelift"));
  assert.ok(index.metrics.billing.providers.bevry.metrics.invoices > 0);
  assert.ok(index.metrics.tidelift.metrics.estimatedMonthlyIncomeCents > 0);
  assert.equal(index.metrics.tidelift.status, "defunct");
  for (const providerId of ["bevry", "consulting", "balupton"]) {
    const svg = await get(`/v1/billing/${providerId}.svg?design=aurora&theme=light`);
    assert.equal(svg.status, 200, providerId);
    assert.match(svg.headers.get("content-type"), /image\/svg\+xml/);
    const body = await svg.text();
    assert.ok(body.includes("INVOICES"));
    assert.ok(body.includes("ANONYMISED CLIENTS"));
    const json = await get(`/v1/billing/${providerId}.json`);
    assert.equal(json.status, 200, providerId);
    const payload = await json.json();
    assert.equal(payload.scope, "billing");
    assert.equal(payload.id, providerId);
    assert.ok(payload.series.clientsByYear.length > 0);
  }
});

test("splits Bevry and Benjamin Lupton impact by host and redirects balupton.com", async () => {
  const bevry = await getHost("impact.bevry.me", "/");
  assert.equal(bevry.status, 200);
  assert.match(await bevry.text(), /landing/);
  const balupton = await getHost("impact.balupton.com", "/");
  assert.equal(balupton.status, 200);
  assert.match(await balupton.text(), /balupton landing/);
  const direct = await get("/balupton.html");
  assert.equal(direct.status, 301);
  assert.equal(direct.headers.get("location"), "https://impact.balupton.com/");
  const apex = await getHost("balupton.com", "/projects?ref=impact");
  assert.equal(apex.status, 302);
  assert.equal(apex.headers.get("location"), "https://impact.balupton.com/projects?ref=impact");
  const www = await getHost("www.balupton.com", "/");
  assert.equal(www.status, 302);
  assert.equal(www.headers.get("location"), "https://impact.balupton.com/");
});

test("serves the complete package and repository directory", async () => {
  const response = await get("/v1/directory.json");
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.ok(data.packages.length >= 300);
  assert.ok(data.repositories.length >= 1000);
  assert.ok(data.packages.some((pkg) => pkg.name === "domain-browser"));
  assert.ok(data.packages.some((pkg) => pkg.name === "stream-browserify"));
  assert.ok(data.repositories.some((repo) => repo.fullName === "docpad/docpad"));
  assert.ok(data.repositories.some((repo) => repo.fullName === "denoland/deno"));
});

test("serves the record page from /record", async () => {
  const response = await get("/record?kind=income&id=consulting-development");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /record detail/);
  assert.match(response.headers.get("cache-control"), /no-cache/);
  const head = await get("/record", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
});

test("hides the owner preview behind the login wall", async () => {
  const preview = await get("/preview");
  assert.equal(preview.status, 200);
  const body = await preview.text();
  assert.ok(body.includes("Owner sign in"));
  const direct = await get("/preview.html");
  assert.equal(direct.status, 302);
  assert.equal(direct.headers.get("location"), "/preview");
});

test("supports HEAD requests without a body", async () => {
  const response = await get("/v1/npm/bevryme.svg", { method: "HEAD" });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "");
  assert.equal(response.headers.get("content-type"), "image/svg+xml; charset=utf-8");
});
