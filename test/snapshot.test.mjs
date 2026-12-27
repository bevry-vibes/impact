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
  assert.ok(snapshot.sources.some((source) => source.id === "opencollective.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "discourse.bevry.me"));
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
  assert.ok(contributions.metrics.committerRecordCommits > 0);
  assert.ok(contributions.metrics.commitsByBalupton > 0);
  assert.ok(contributions.metrics.issuesByBalupton > 0);
  assert.equal(contributions.metrics.issuesUnavailableRepositories, contributions.issuesUnavailableRepositories.length);
  assert.equal(contributions.series.commitsByBalupton.at(-1).count, contributions.metrics.commitsByBalupton);
  assert.equal(contributions.series.issuesByBalupton.at(-1).count, contributions.metrics.issuesByBalupton);
  for (const key of ["commitsByBalupton", "issuesByBalupton"]) {
    const series = contributions.series[key];
    assert.ok(series.length > 1, key);
    for (let index = 1; index < series.length; index += 1) {
      assert.ok(series[index].count >= series[index - 1].count, key);
      assert.equal(series[index].count, series[index - 1].count + series[index].added, key);
    }
  }
  assert.ok(snapshot.fallbacks.github.ownerLists.length >= 0);
  assert.ok(snapshot.fallbacks.github.commitDetails > 0);
});

test("sponsor metrics and series agree", () => {
  const data = snapshot.sponsors.github;
  const metrics = data.metrics;
  assert.ok(metrics.activeSponsors > 0);
  assert.ok(metrics.monthlySponsorshipCents > 0);
  assert.ok(metrics.totalSponsorshipCents >= metrics.monthlySponsorshipCents);
  assert.equal(metrics.monthlyRecurringSponsorshipCents + metrics.oneTimeSponsorshipCents, metrics.totalSponsorshipCents);
  assert.equal(data.series.activeSponsors.at(-1).count, metrics.activeSponsors);
  assert.equal(data.series.monthlySponsorship.at(-1).cents, metrics.monthlySponsorshipCents);
  assert.equal(data.series.totalSponsorship.at(-1).cents, metrics.totalSponsorshipCents);
  for (let index = 1; index < data.series.totalSponsorship.length; index += 1) {
    assert.ok(data.series.totalSponsorship[index].cents >= data.series.totalSponsorship[index - 1].cents);
  }
  assert.ok(Array.isArray(data.sponsors));
  assert.equal(data.sponsors.length, metrics.publicSponsors);
  assert.ok(data.sponsors.every((sponsor) => sponsor.privacy === "PUBLIC"));
  const activePublic = data.sponsors.filter((sponsor) => sponsor.active);
  assert.ok(activePublic.length <= metrics.activeSponsors);
  const monthlyFromPublicActive = activePublic.reduce((sum, sponsor) => sum + sponsor.monthlyCents, 0);
  assert.ok(monthlyFromPublicActive <= metrics.monthlySponsorshipCents);
  assert.ok(metrics.privateSponsorsCount >= 0);
});

test("Open Collective sponsor metrics and series agree", () => {
  const data = snapshot.sponsors.opencollective;
  const metrics = data.metrics;
  assert.equal(metrics.activeSponsors, 0);
  assert.equal(metrics.monthlySponsorshipCents, 0);
  assert.equal(metrics.totalSponsorshipCents, 16000);
  assert.equal(metrics.monthlyRecurringSponsorshipCents + metrics.oneTimeSponsorshipCents, metrics.totalSponsorshipCents);
  assert.equal(data.series.activeSponsors.at(-1).count, metrics.activeSponsors);
  assert.equal(data.series.monthlySponsorship.at(-1).cents, metrics.monthlySponsorshipCents);
  assert.equal(data.series.totalSponsorship.at(-1).cents, metrics.totalSponsorshipCents);
  assert.equal(data.sponsors.reduce((sum, sponsor) => sum + sponsor.totalCents, 0), metrics.totalSponsorshipCents);
  assert.equal(data.sponsors.length, metrics.publicSponsors);
  assert.ok(data.sponsors.every((sponsor) => sponsor.privacy === "PUBLIC"));
});

test("sponsor source registry records defaults, availability, and caveats", () => {
  const sources = snapshot.sponsorSources;
  assert.equal(sources.github.status, "available");
  assert.equal(sources.github.account, "balupton");
  assert.equal(sources.opencollective.status, "available");
  assert.equal(sources.opencollective.account, "bevry");
  assert.equal(sources.thanksdev.status, "available");
  assert.equal(sources.thanksdev.account, "bevry");
  assert.equal(sources.thanksdev.platform, "gh");
  assert.equal(sources.thanksdev.history, false);
  assert.equal(sources.thanksdev.monthlySponsorshipCents, 1007);
  assert.equal(sources.thanksdev.annualSponsorshipCents, 21974);
  assert.equal(sources.thanksdev.windows.last30Days.donorCount, 1);
  assert.equal(sources.thanksdev.windows.last30Days.totalCents, 1007);
  assert.equal(sources.thanksdev.windows.last30Days.donors[0].login, "frontendmasters");
  assert.equal(sources.thanksdev.windows.last365Days.donorCount, 11);
  assert.equal(sources.thanksdev.windows.last365Days.totalCents, 21974);
  assert.ok(sources.thanksdev.windows.last365Days.donors.every((donor) => donor.cents > 0));
  assert.equal(sources.liberapay.status, "available");
  assert.equal(sources.liberapay.patrons, 0);
  for (const id of ["patreon", "buymeacoffee", "flattr", "crypto", "paypal"]) {
    assert.equal(sources[id].status, "not-supported", id);
    assert.equal(sources[id].history, false, id);
  }
});

test("Rust crates metrics and series agree", () => {
  const data = snapshot.crates;
  assert.ok(data, "crates section is present");
  assert.equal(data.metrics.crates, data.packages.length);
  assert.equal(data.metrics.allTimeDownloads, data.packages.reduce((sum, pkg) => sum + pkg.downloads, 0));
  assert.equal(data.metrics.recentDownloads, data.packages.reduce((sum, pkg) => sum + pkg.recentDownloads, 0));
  assert.equal(data.metrics.recentDownloadsPeriod, "last 90 days");
  assert.equal(data.series.packages.at(-1).count, data.metrics.crates);
  assert.equal(data.series.allTimeDownloads.at(-1).downloads, data.metrics.allTimeDownloads);
  for (let index = 1; index < data.series.allTimeDownloads.length; index += 1) {
    assert.ok(data.series.allTimeDownloads[index].downloads >= data.series.allTimeDownloads[index - 1].downloads);
  }
});

test("social data records YouTube, Twitch, Medium, and profiles without invented history", () => {
  const social = snapshot.social;
  assert.ok(social, "social section is present");
  assert.equal(social.youtube.channels.length, 4);
  assert.equal(social.youtube.totals.channels, 4);
  assert.equal(
    social.youtube.totals.subscribers,
    social.youtube.channels.reduce((sum, channel) => sum + (channel.subscribers || 0), 0),
  );
  assert.equal(
    social.youtube.totals.views,
    social.youtube.channels.reduce((sum, channel) => sum + (channel.views || 0), 0),
  );
  assert.equal(social.youtube.channels[0].url, "https://www.youtube.com/user/balupton");
  assert.equal(social.youtube.channels[1].url, "https://www.youtube.com/channel/UC0HLq-UQ49GA43aHbxJlXNg");
  assert.equal(social.youtube.channels[2].url, "https://www.youtube.com/@bevry-study-group");
  assert.equal(social.youtube.channels[3].url, "https://www.youtube.com/@bevry-readings");
  assert.ok(social.twitch.followers > 0);
  assert.equal(social.twitch.url, "https://www.twitch.tv/balupton");
  assert.equal(social.medium.recentArticleCount, social.medium.recentArticles.length);
  assert.equal(social.medium.followers, null);
  assert.ok(social.medium.note.includes("latest 10"));
  assert.ok(social.profiles.some((profile) => profile.url === "https://x.com/balupton"));
  assert.ok(social.profiles.some((profile) => profile.url === "https://x.com/BevryMe"));
  assert.ok(social.profiles.some((profile) => profile.url === "https://bsky.app/profile/balupton.bsky.social"));
  assert.ok(social.profiles.some((profile) => profile.url === "https://www.inaturalist.org/people/balupton"));
  assert.equal(social.bluesky.status, "available");
  assert.equal(social.bluesky.url, "https://bsky.app/profile/balupton.bsky.social");
  assert.ok(social.bluesky.followers > 0);
  assert.ok(social.bluesky.posts > 0);
  assert.ok(social.bluesky.createdAt);
  assert.equal(social.inaturalist.status, "available");
  assert.equal(social.inaturalist.url, "https://www.inaturalist.org/people/balupton");
  assert.ok(social.inaturalist.observations > 0);
  assert.ok(social.inaturalist.species > 0);
  assert.ok(social.inaturalist.createdAt);
});

test("Cloudflare analytics metrics and series agree", () => {
  const data = snapshot.cloudflare;
  assert.ok(data, "cloudflare section is present");
  assert.equal(data.metrics.zones, data.source.zones.length);
  assert.equal(data.series.daily.length, data.period.days);
  assert.equal(data.metrics.requests, data.series.daily.reduce((sum, day) => sum + day.requests, 0));
  assert.equal(data.metrics.pageViews, data.series.daily.reduce((sum, day) => sum + day.pageViews, 0));
  assert.equal(data.metrics.averageDailyUniqueVisitors, Math.round(data.metrics.uniqueVisitorDays / data.period.days));
  assert.ok(data.metrics.requests > 0);
  assert.ok(data.zones.every((zone) => typeof zone.name === "string"));
});

test("funding registry mirrors bevry.me/fund and records auth limits", () => {
  const sources = snapshot.sponsorSources;
  for (const id of ["wise", "venmo", "kofi", "stackaid", "tidelift", "ringerhq", "gitcoin", "bountysource", "fundrequest", "bounties"]) {
    assert.ok(sources[id], id);
    assert.ok(sources[id].url, id);
  }
  assert.equal(sources.tidelift.status, "requires-auth");
  assert.equal(sources.tidelift.url, "https://tidelift.com/lifter/income");
  assert.equal(sources.tidelift.receiptsUrl, "https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml");
  assert.equal(sources.opencollective.dashboardUrl, "https://opencollective.com/dashboard/bevry");
  assert.ok(snapshot.sources.some((source) => source.id === "crates.io"));
  assert.ok(snapshot.sources.some((source) => source.id === "youtube.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "cloudflare.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "medium.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "bsky.app"));
  assert.ok(snapshot.sources.some((source) => source.id === "inaturalist.org"));
  assert.ok(snapshot.sources.some((source) => source.id === "tidelift.com"));
});

test("Discourse public metrics and series agree", () => {
  const data = snapshot.discourse;
  assert.ok(data.metrics.topics > 0);
  assert.ok(data.metrics.posts > 0);
  assert.ok(data.metrics.views > 0);
  assert.equal(data.metrics.users, data.metrics.aboutUsersCount);
  assert.equal(data.metrics.topics, data.series.topics.at(-1).count);
  assert.equal(data.metrics.posts, data.series.posts.at(-1).count);
  assert.equal(data.metrics.views, data.series.views.at(-1).count);
  for (const key of ["topics", "posts", "views"]) {
    const series = data.series[key];
    assert.ok(series.length > 1, key);
    for (let index = 1; index < series.length; index += 1) {
      assert.ok(series[index].count >= series[index - 1].count, key);
      assert.equal(series[index].count, series[index - 1].count + series[index].added, key);
    }
  }
  assert.equal(data.metrics.topics, 648);
  assert.equal(data.metrics.posts, 1392);
  assert.equal(data.metrics.views, 1133159);
});
