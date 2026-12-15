import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const snapshot = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));

test("snapshot has the expected top-level shape", () => {
  assert.equal(snapshot.schemaVersion, 1);
  assert.ok(!Number.isNaN(Date.parse(snapshot.generatedAt)));
  assert.equal(snapshot.downloadsRecordedSince, "2015-01-10");
  assert.ok(snapshot.sources.some((source) => source.id === "packages.ecosyste.ms"));
  assert.ok(snapshot.sources.some((source) => source.id === "repos.ecosyste.ms"));
  assert.ok(snapshot.sources.some((source) => source.id === "commits.ecosyste.ms"));
  assert.ok(snapshot.sources.some((source) => source.id === "npm"));
  assert.equal(Object.keys(snapshot.npm).length, 2);
  assert.deepEqual(Object.keys(snapshot.npm).sort(), ["balupton", "bevryme"]);
});

for (const id of ["bevryme", "balupton"]) {
  test(`npm ${id} metrics and series agree`, () => {
    const data = snapshot.npm[id];
    const generatedYear = snapshot.generatedAt.slice(0, 4);
    assert.ok(data.packages.length > 0);
    assert.equal(data.packagesCount, data.packages.length);
    assert.equal(data.monthlyDownloads, data.packages.reduce((sum, pkg) => sum + pkg.downloads, 0));
    assert.equal(data.monthlyDownloadsPeriod, "last-month");

    const packageSeries = data.series.packages;
    assert.ok(packageSeries.length > 1);
    assert.equal(packageSeries.at(-1).year, generatedYear);
    assert.equal(packageSeries.at(-1).count, data.packagesCount);
    for (let index = 1; index < packageSeries.length; index += 1) {
      assert.ok(packageSeries[index].count >= packageSeries[index - 1].count);
      assert.equal(Number(packageSeries[index].year), Number(packageSeries[index - 1].year) + 1);
    }

    const annual = data.annualDownloads;
    assert.equal(annual[0].year, "2015");
    assert.equal(annual.at(-1).year, generatedYear);
    assert.equal(annual.reduce((sum, entry) => sum + entry.downloads, 0), data.allTimeDownloads);
    for (const entry of annual) {
      assert.equal(entry.monthlyAverage, Math.round(entry.downloads / entry.months));
    }

    const allTimeSeries = data.series.allTimeDownloads;
    assert.equal(allTimeSeries.length, annual.length);
    assert.equal(allTimeSeries.at(-1).downloads, data.allTimeDownloads);
    for (let index = 1; index < allTimeSeries.length; index += 1) {
      assert.ok(allTimeSeries[index].downloads >= allTimeSeries[index - 1].downloads);
    }

    const monthlySeries = data.series.monthlyDownloads;
    assert.equal(monthlySeries.length, annual.length);
    assert.deepEqual(
      monthlySeries.map((entry) => entry.downloads),
      annual.map((entry) => entry.monthlyAverage),
    );
  });
}

test("repository scopes exist and agree with their series", () => {
  assert.deepEqual(Object.keys(snapshot.repos).sort(), ["balupton-contributions", "bevry-creations", "owned"]);
  const generatedYear = snapshot.generatedAt.slice(0, 4);
  for (const [id, data] of Object.entries(snapshot.repos)) {
    assert.ok(data.metrics.repositories > 0, id);
    assert.ok(data.metrics.stars > 0, id);
    assert.ok(data.metrics.contributors > 0, id);
    assert.ok(data.metrics.commits > 0, id);
    assert.equal(data.metrics.repositories, data.series.repositories.at(-1).count, id);
    assert.equal(data.series.repositories.at(-1).year, generatedYear, id);
    assert.equal(data.metrics.stars, data.series.stars.at(-1).stars, id);
    assert.equal(data.metrics.contributors, data.series.contributors.at(-1).contributors, id);
    assert.equal(data.metrics.owners, data.owners.length, id);
    assert.equal(data.metrics.availableOwners, data.owners.filter((owner) => owner.available).length, id);
    assert.equal(
      data.owners.reduce((sum, owner) => sum + owner.repositories, 0),
      data.metrics.repositories,
      id,
    );
    assert.equal(
      data.owners.reduce((sum, owner) => sum + owner.stars, 0),
      data.metrics.stars,
      id,
    );
    for (const key of ["repositories", "stars", "contributors"]) {
      const series = data.series[key];
      assert.ok(series.length > 1, id);
      for (let index = 1; index < series.length; index += 1) {
        const previous = series[index - 1];
        const current = series[index];
        const previousValue = previous.count ?? previous.stars ?? previous.contributors;
        const currentValue = current.count ?? current.stars ?? current.contributors;
        assert.ok(currentValue >= previousValue, `${id} ${key}`);
      }
    }
  }
  const owned = snapshot.repos.owned;
  assert.equal(owned.metrics.publicRepositories, owned.metrics.repositories + owned.metrics.forksExcluded);
  assert.equal(owned.metrics.owners, 14);
  const creations = snapshot.repos["bevry-creations"];
  assert.equal(creations.metrics.owners, 13);
  assert.equal(creations.metrics.publicRepositories, creations.metrics.repositories + creations.metrics.forksExcluded);
  assert.ok(creations.metrics.repositories < owned.metrics.repositories);
  const contributions = snapshot.repos["balupton-contributions"];
  assert.ok(contributions.metrics.contributedRepositories >= contributions.metrics.repositories);
  assert.equal(contributions.metrics.unavailableRepositories, contributions.unavailableRepositories.length);
  assert.ok(contributions.metrics.baluptonCommits > 0);
});
