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
  assert.ok(creations.owners.some((owner) => owner.login === "bevry-vibes" && owner.repositories > 0));
  assert.ok(creations.topRepositories.every((repo) => creations.owners.some((owner) => owner.login === repo.owner)));
  assert.equal(creations.metrics.publicRepositories, creations.metrics.repositories + creations.metrics.forksExcluded);
  assert.ok(creations.metrics.repositories < owned.metrics.repositories);
  for (const [id, data] of Object.entries(snapshot.repos)) {
    assert.equal(data.repositories.length, data.metrics.repositories, id);
    assert.equal(data.topRepositories.length, Math.min(10, data.repositories.length), id);
    assert.ok(data.repositories.every((repo) => repo.fullName && repo.url && repo.owner), id);
    assert.equal(data.repositories.reduce((sum, repo) => sum + repo.stars, 0), data.metrics.stars, id);
  }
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
  assert.equal(sources.thanksdev.history, true);
  assert.equal(sources.thanksdev.monthlySponsorshipCents, 1007);
  assert.equal(sources.thanksdev.annualSponsorshipCents, 21974);
  assert.equal(sources.thanksdev.windows.last30Days.donorCount, 1);
  assert.equal(sources.thanksdev.windows.last30Days.totalCents, 1007);
  assert.equal(sources.thanksdev.windows.last30Days.donors[0].login, "frontendmasters");
  assert.equal(sources.thanksdev.windows.last365Days.donorCount, 11);
  assert.equal(sources.thanksdev.windows.last365Days.totalCents, 21974);
  assert.ok(sources.thanksdev.windows.last365Days.donors.every((donor) => donor.cents > 0));
  assert.equal(sources.thanksdev.ownerHistory.account, "gh/bevry");
  assert.equal(sources.thanksdev.ownerHistory.metrics.transactions, 344);
  assert.equal(sources.thanksdev.ownerHistory.metrics.donors, 32);
  assert.equal(sources.thanksdev.ownerHistory.metrics.totalReceivedUsdCents, 72792);
  assert.equal(sources.thanksdev.ownerHistory.metrics.payouts, 5);
  assert.equal(sources.thanksdev.ownerHistory.metrics.payoutTotalUsdCents, 41400);
  assert.equal(sources.thanksdev.ownerHistory.metrics.currentBalanceUsdCents, 31500);
  assert.equal(sources.thanksdev.ownerHistory.transactions.length, 344);
  assert.equal(sources.thanksdev.ownerHistory.payouts.length, 5);
  assert.ok(sources.thanksdev.ownerHistory.transactions.every((row) => !/browserify/i.test(row.donor)));
  assert.equal(sources.thanksdev.ownerHistory.series.byYear.find((row) => row.year === "2026").amountUsdCents, 24958);
  assert.equal(sources.liberapay.status, "available");
  assert.equal(sources.liberapay.patrons, 0);
  for (const id of ["patreon", "buymeacoffee", "crypto", "paypal"]) {
    assert.equal(sources[id].status, "not-supported", id);
    assert.equal(sources[id].history, false, id);
  }
  for (const id of ["flattr", "stackaid", "ringerhq", "bountysource", "fundrequest", "bounties"]) {
    assert.equal(sources[id], undefined, id);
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
  assert.equal(social.medium.followers, 1193);
  assert.equal(social.medium.emailSubscribers, 1);
  assert.equal(social.medium.statsSummary.articleCount, 51);
  assert.equal(social.medium.statsSummary.totalViews, 55164);
  assert.equal(social.medium.statsSummary.totalReads, 19850);
  assert.equal(social.medium.statsSummary.averageViewsPerArticle, 1082);
  assert.equal(social.medium.statsSummary.averageReadsPerArticle, 389);
  assert.equal(social.medium.articleStats.length, 51);
  assert.ok(social.medium.articleStats.every((article) => article.title && article.url && Number.isFinite(article.views) && Number.isFinite(article.reads)));
  assert.equal(social.medium.exportSummary.publishedPostFiles, 96);
  assert.equal(social.medium.exportSummary.draftPostFiles, 21);
  assert.ok(social.medium.note.includes("Owner-verified"));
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
  assert.ok(social.youtube.videos.length > 0);
  assert.equal(social.youtube.videosListed, social.youtube.videos.length);
  assert.ok(social.youtube.videos.every((video) => video.id && video.title && video.url && video.channelId));
  assert.ok(social.youtube.videos.every((video) => ["videos", "shorts", "streams"].includes(video.tab)));
  assert.equal(social.bluesky.postsList.length, social.bluesky.posts);
  assert.ok(social.bluesky.postsList.every((post) => post.uri && post.url && post.createdAt));
  assert.equal(social.inaturalist.observationsList.length, social.inaturalist.observations);
  assert.ok(social.inaturalist.observationsList.every((observation) => observation.id && observation.url));
  assert.ok(social.bluesky.engagement.total > 0);
  assert.equal(
    social.bluesky.engagement.total,
    social.bluesky.engagement.likes + social.bluesky.engagement.replies + social.bluesky.engagement.reposts + social.bluesky.engagement.quotes,
  );
  assert.ok(social.inaturalist.engagement.photos > 0);
  assert.ok(social.inaturalist.engagement.faves >= 0);
  assert.ok(social.inaturalist.engagement.comments >= 0);
  assert.ok(social.inaturalist.speciesObservedListed > 0);
  assert.ok(social.inaturalist.observationsByYear.length > 1);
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
  assert.ok(data.history, "cloudflare history is present");
  assert.ok(data.history.period.days >= 300, "cloudflare history covers available retention window");
  assert.equal(data.history.series.daily.length, data.history.period.days);
  assert.equal(data.history.metrics.requests, data.history.series.daily.reduce((sum, day) => sum + day.requests, 0));
  assert.equal(data.history.metrics.pageViews, data.history.series.daily.reduce((sum, day) => sum + day.pageViews, 0));
  assert.equal(data.history.zones.length, data.history.metrics.zones);
  assert.ok(data.history.zones.every((zone) => zone.series.length === zone.days));
  assert.ok(data.history.zones.some((zone) => zone.requests > 0 && zone.peakDay?.date));
});

test("funding registry lists active services only and records owner-verified TideLift", () => {
  const sources = snapshot.sponsorSources;
  for (const id of ["github", "opencollective", "thanksdev", "liberapay", "patreon", "buymeacoffee", "crypto", "paypal", "wise", "venmo", "kofi", "gitcoin"]) {
    assert.ok(sources[id], id);
    assert.ok(sources[id].url, id);
  }
  for (const id of ["flattr", "stackaid", "tidelift", "ringerhq", "bountysource", "fundrequest", "bounties", "gitcash"]) {
    assert.equal(sources[id], undefined, id);
  }
  assert.equal(sources.opencollective.dashboardUrl, "https://opencollective.com/dashboard/bevry");
  assert.ok(snapshot.sources.some((source) => source.id === "crates.io"));
  assert.ok(snapshot.sources.some((source) => source.id === "youtube.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "cloudflare.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "medium.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "bsky.app"));
  assert.ok(snapshot.sources.some((source) => source.id === "inaturalist.org"));
  assert.ok(snapshot.sources.some((source) => source.id === "tidelift.com"));
  assert.ok(snapshot.sources.some((source) => source.id === "billing.bevry.me"));
});

test("billing impact is separated by project relation and anonymised", () => {
  const billing = snapshot.billing;
  assert.ok(billing, "billing section is present");
  assert.deepEqual(Object.keys(billing.providers).sort(), ["balupton", "bevry", "consulting"]);
  assert.deepEqual(billing.providers.bevry.providerIds, ["bevry"]);
  assert.deepEqual(billing.providers.consulting.providerIds, ["balupton", "balupton-my", "bevry"]);
  assert.deepEqual(billing.providers.balupton.providerIds, ["balupton", "balupton-my", "bevry"]);
  assert.equal(billing.providers.bevry.label, "Bevry project invoices");
  assert.equal(billing.providers.consulting.label, "Non-Bevry project invoices");
  assert.equal(billing.providers.balupton.label, "All project invoices");
  assert.equal(billing.providers.bevry.projectScope, "bevry");
  assert.equal(billing.providers.consulting.projectScope, "non-bevry");
  assert.equal(billing.providers.balupton.projectScope, "all");
  assert.equal(billing.providers.bevry.metrics.invoices, 20);
  assert.equal(billing.providers.consulting.metrics.invoices, 90);
  assert.equal(billing.providers.balupton.metrics.invoices, 110);
  assert.equal(billing.providers.bevry.metrics.clients, 4);
  assert.equal(billing.providers.consulting.metrics.clients, 26);
  assert.equal(billing.providers.balupton.metrics.clients, 29);
  assert.deepEqual(Object.keys(billing.providers.bevry.byCurrency).sort(), ["AUD", "CAD", "USD"]);
  assert.deepEqual(Object.keys(billing.providers.consulting.byCurrency).sort(), ["AUD", "EUR", "GBP", "USD"]);
  assert.deepEqual(Object.keys(billing.providers.balupton.byCurrency).sort(), ["AUD", "CAD", "EUR", "GBP", "USD"]);
  assert.equal(billing.providers.bevry.byCurrency.AUD.total, 3900);
  assert.equal(billing.providers.bevry.byCurrency.USD.total, 52000);
  assert.equal(billing.providers.bevry.byCurrency.CAD.total, 1065.93);
  assert.equal(billing.providers.consulting.byCurrency.AUD.total, 217690.03);
  assert.equal(billing.providers.consulting.byCurrency.USD.total, 32259);
  assert.equal(billing.providers.balupton.byCurrency.AUD.total, 221590.03);
  assert.equal(billing.providers.balupton.byCurrency.USD.total, 84259);
  assert.equal(billing.providers.balupton.byCurrency.EUR.total, 6050);
  assert.equal(billing.providers.balupton.byCurrency.GBP.total, 180);
  assert.equal(billing.providers.balupton.byCurrency.CAD.total, 1065.93);
  assert.ok(billing.methodology.classification.includes("non-Bevry projects"));
  assert.ok(billing.methodology.classification.includes("sole trader"));
  assert.ok(billing.methodology.averages.includes("2007"));
  for (const id of ["bevry", "consulting", "balupton"]) {
    const provider = billing.providers[id];
    assert.equal(provider.series.invoicesByYear.length, 20, id);
    assert.equal(provider.series.clientsByYear.length, 20, id);
    assert.equal(provider.series.primaryCurrencyByYear.length, 20, id);
    assert.equal(provider.metrics.firstYear, "2007", id);
    assert.equal(provider.metrics.lastYear, "2026", id);
    assert.equal(provider.metrics.careerYears, 20, id);
    assert.equal(provider.metrics.activeYears, 20, id);
    assert.equal(provider.metrics.spanYears, 20, id);
    assert.equal(provider.series.invoicesByYear[0].year, "2007", id);
    assert.equal(provider.series.invoicesByYear.at(-1).year, "2026", id);
  }
  assert.equal(billing.providers.consulting.services.Development.series.invoicesByYear.length, 20);
  assert.equal(billing.providers.consulting.services.Development.series.invoicesByYear.reduce((sum, row) => sum + row.invoices, 0), 82);
  assert.equal(billing.providers.consulting.services.Education.series.invoicesByYear.reduce((sum, row) => sum + row.invoices, 0), 3);
  assert.equal(billing.providers.bevry.services.Sponsorship.series.invoicesByYear.reduce((sum, row) => sum + row.invoices, 0), 20);
  assert.equal(billing.providers.bevry.metrics.firstInvoiceYear, "2013");
  assert.equal(billing.providers.bevry.metrics.lastInvoiceYear, "2014");
  assert.equal(billing.providers.bevry.metrics.yearsWithInvoices, 2);
  assert.equal(billing.providers.consulting.metrics.yearsWithInvoices, 14);
  assert.equal(billing.providers.balupton.metrics.yearsWithInvoices, 14);
  assert.equal(billing.providers.bevry.metrics.averageInvoicesPerCareerYear, 1);
  assert.equal(billing.providers.consulting.metrics.averageInvoicesPerCareerYear, 4.5);
  assert.equal(billing.providers.balupton.metrics.averageInvoicesPerCareerYear, 5.5);
  assert.equal(billing.providers.bevry.metrics.averageNewClientsPerCareerYear, 0.2);
  assert.equal(billing.providers.consulting.metrics.averageNewClientsPerCareerYear, 1.3);
  assert.equal(billing.providers.balupton.metrics.averageNewClientsPerCareerYear, 1.45);
  assert.equal(billing.providers.bevry.annualAverages.primaryCurrency, "USD");
  assert.equal(billing.providers.consulting.annualAverages.primaryCurrency, "AUD");
  assert.equal(billing.providers.balupton.annualAverages.primaryCurrency, "AUD");
  assert.equal(billing.providers.bevry.metrics.averagePrimaryCurrencyPerCareerYear, 2600);
  assert.equal(billing.providers.consulting.metrics.averagePrimaryCurrencyPerCareerYear, 10884.5);
  assert.equal(billing.providers.balupton.metrics.averagePrimaryCurrencyPerCareerYear, 11079.5);
  assert.equal(billing.providers.bevry.metrics.averagePrimaryCurrencyPerSpanYear, 2600);
  assert.equal(billing.providers.balupton.metrics.averagePrimaryCurrencyPerSpanYear, 11079.5);
  assert.equal(billing.providers.bevry.byCurrency.USD.averagePerCareerYear, 2600);
  assert.equal(billing.providers.bevry.byCurrency.AUD.averagePerCareerYear, 195);
  assert.equal(billing.providers.bevry.byCurrency.CAD.averagePerCareerYear, 53.3);
  assert.equal(billing.providers.consulting.byCurrency.AUD.averagePerCareerYear, 10884.5);
  assert.equal(billing.providers.consulting.byCurrency.USD.averagePerCareerYear, 1612.95);
  assert.equal(billing.providers.consulting.byCurrency.EUR.averagePerCareerYear, 302.5);
  assert.equal(billing.providers.consulting.byCurrency.GBP.averagePerCareerYear, 9);
  assert.equal(billing.providers.balupton.byCurrency.AUD.averagePerCareerYear, 11079.5);
  assert.equal(billing.providers.balupton.byCurrency.USD.averagePerCareerYear, 4212.95);
  assert.equal(billing.providers.balupton.byCurrency.EUR.averagePerCareerYear, 302.5);
  assert.equal(billing.providers.balupton.byCurrency.GBP.averagePerCareerYear, 9);
  assert.equal(billing.providers.balupton.byCurrency.CAD.averagePerCareerYear, 53.3);
  assert.equal(billing.activities.categories.find((c) => c.id === "education").invoices, 3);
  assert.equal(billing.activities.categories.find((c) => c.id === "education").byCurrency.AUD, 832.8);
  assert.equal(billing.activities.categories.find((c) => c.id === "sponsorship").invoices, 20);
  const forbidden = ["client", "clients", "project", "projects", "contact", "email", "invoiceId", "invoiceIds"];
  const walk = (value, path = "") => {
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      assert.ok(!forbidden.includes(key) || key === "clients" && typeof child === "number", `billing exposes forbidden field ${path}${key}`);
      if (!(key === "clients" && typeof child === "number")) walk(child, `${path}${key}.`);
    }
  };
  for (const provider of Object.values(billing.providers)) walk(provider);
});

test("TideLift historical owner-verified income and impact metrics are recorded as defunct", () => {
  const tidelift = snapshot.tidelift;
  assert.ok(tidelift, "tidelift section is present");
  assert.equal(tidelift.status, "defunct");
  assert.equal(tidelift.defunctSince, "2026-12");
  assert.ok(tidelift.note.includes("defunct"));
  assert.equal(tidelift.metrics.estimatedMonthlyIncomeCents, 30000);
  assert.equal(tidelift.metrics.fundedPackages, 6);
  assert.equal(tidelift.metrics.approvedLiftings, 7);
  assert.equal(tidelift.metrics.awaitingFundingLiftings, 260);
  assert.equal(tidelift.metrics.totalLiftings, 267);
  assert.equal(tidelift.metrics.nextPayDate, "2027-01-05");
  assert.equal(tidelift.metrics.lastPayDate, "2026-11-30");
  assert.equal(tidelift.metrics.receiptsVisibleTotalCents, 1320000);
  assert.equal(tidelift.metrics.visiblePaymentCount, 50);
  assert.equal(tidelift.receipts.payments.length, 50);
  assert.equal(tidelift.receipts.payments[0].date, "2026-12-19");
  assert.equal(tidelift.receipts.payments.at(-1).date, "2022-12-06");
  assert.equal(tidelift.packages.length, 6);
  assert.equal(tidelift.metrics.maintainerImpact.maintainedPackages, 8386);
  assert.equal(tidelift.source.incomeUrl, "https://tidelift.com/lifter/income");
  assert.equal(tidelift.source.receiptsUrl, "https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml");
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
  assert.equal(data.metrics.topics, 649);
  assert.equal(data.metrics.posts, 1393);
  assert.equal(data.metrics.views, 1133992);
  assert.equal(data.topics.length, data.metrics.topics);
  assert.ok(data.posts.length >= data.metrics.posts);
  assert.ok(Array.isArray(data.categories) && data.categories.length > 0, "public Discourse categories are present");
  const publicCategoryIds = new Set(data.categories.map((category) => category.id));
  assert.ok(data.topics.every((topic) => topic.categoryId == null || publicCategoryIds.has(topic.categoryId)));
  assert.ok(data.posts.every((post) => publicCategoryIds.has(post.categoryId)), "every listed post is in a public category");
  assert.ok(data.topics.every((topic) => topic.title && topic.url && topic.createdAt));
  assert.ok(data.posts.every((post) => post.id && post.url && post.topicTitle));
});

test("gists, education, Stack Exchange, GitLab, ResearchGate, and YouTube Studio metrics are recorded", () => {
  const gists = snapshot.gists;
  assert.equal(gists.metrics.gists, 329);
  assert.equal(gists.metrics.files, 690);
  assert.equal(gists.metrics.stars, 1052);
  assert.equal(gists.metrics.forks, 219);
  assert.equal(gists.metrics.comments, 367);
  assert.equal(gists.gistsList.length, 329);
  assert.ok(gists.series.byYear.length > 10);

  const education = snapshot.education;
  assert.equal(education.items.length, 45);
  assert.equal(education.metrics.delivered, 28);
  assert.equal(education.metrics.talks, 18);
  assert.equal(education.metrics.workshops, 6);
  assert.equal(education.metrics.trainings, 4);
  assert.equal(education.metrics.proposals, 11);
  assert.equal(education.metrics.resources, 5);
  assert.equal(education.metrics.hosts, 32);
  assert.equal(education.metrics.campjsItems, 6);
  assert.equal(education.metrics.plugItems, 2);
  assert.equal(education.metrics.slidesDecks, 10);
  assert.equal(education.metrics.slidesDelivered, 5);
  assert.equal(education.metrics.slidesProposals, 4);
  assert.equal(education.metrics.slidesResources, 1);
  assert.equal(education.slides.decks.length, 10);
  assert.ok(education.slides.decks.some((deck) => deck.url === "https://slides.com/balupton/what" && deck.status === "delivered"));
  assert.ok(education.slides.decks.some((deck) => deck.url === "https://slides.com/balupton/how-to-be-a-vegan" && deck.status === "proposal"));
  assert.ok(education.items.some((item) => item.id === "port80-perth-2016-javascript-can-do-what" && item.status === "delivered"));
  assert.ok(education.items.some((item) => item.id === "slides-proposal-bevry-chapters" && item.status === "proposal"));
  assert.ok(education.items.some((item) => /CampJS XI/i.test(item.host)));
  assert.ok(education.items.some((item) => /PLUG/.test(item.host)));
  assert.ok(education.items.some((item) => /Meta Refresh/i.test(item.host)));
  assert.equal(education.billingActivities.categories.find((c) => c.id === "education").byCurrency.AUD, 832.8);

  const stack = snapshot.stackexchange;
  assert.equal(stack.metrics.accounts, 58);
  assert.equal(stack.metrics.stackoverflowReputation, 49209);
  assert.equal(stack.metrics.stackoverflowAnswers, 326);
  assert.equal(stack.metrics.stackoverflowQuestions, 76);
  assert.equal(stack.metrics.stackoverflowBadges, 355);
  assert.equal(stack.accounts.length, 58);

  const gitlab = snapshot.gitlab;
  assert.equal(gitlab.metrics.projects, 2);
  assert.equal(gitlab.metrics.contributedProjects, 1);
  assert.equal(gitlab.metrics.totalStars, 191);
  assert.equal(gitlab.metrics.memberSince, "2013-12-12");
  assert.equal(gitlab.projects.length, 3);

  const rg = snapshot.researchgate;
  assert.equal(rg.metrics.followers, 20);
  assert.equal(rg.metrics.following, 25);
  assert.equal(rg.metrics.citations, 0);
  assert.equal(rg.metrics.hIndex, 0);
  assert.equal(rg.metrics.disciplines, 3);

  assert.equal(snapshot.website, undefined);
  assert.equal(snapshot.stackexchange.metrics.websiteClaim, undefined);
  assert.ok(!snapshot.education.sources.some((source) => source.id === "website"));
  assert.ok(snapshot.education.items.every((item) => (item.sources || []).every((source) => !/website/i.test(source.label || ""))));

  const studios = snapshot.social.youtube.channels.filter((channel) => channel.studio);
  assert.equal(studios.length, 4);
  assert.equal(snapshot.social.youtube.studios.totals.views28Days, 243);
  assert.equal(snapshot.social.youtube.studios.totals.watchTimeHours28Days, 5.1);
  assert.equal(snapshot.social.youtube.studios.totals.monthlyAudience, 118);
});

test("career experience is verified and excludes confidential references and legacy claims", () => {
  const career = snapshot.career;
  assert.ok(career);
  assert.equal(career.experience.length, 11);
  assert.equal(career.education.length, 2);
  assert.equal(career.metrics.entries, 11);
  assert.equal(career.metrics.publicEvidenceEntries, 8);
  assert.equal(career.metrics.ownerCvOnlyEntries, 3);
  assert.equal(career.metrics.focusAreas, career.focus.length);
  const dorothy = career.experience.find((item) => item.id === "dorothy");
  assert.ok(dorothy);
  assert.equal(dorothy.period, "2021–present");
  assert.equal(dorothy.current, true);
  assert.ok(dorothy.summary.includes("continues to lead"));
  assert.ok(dorothy.metrics.some((metric) => metric.label === "GitHub stars" && metric.value === 585));
  assert.ok(career.experience.some((item) => item.id === "history-js" && item.metrics.some((metric) => metric.label === "GitHub stars" && metric.value === 10635)));
  assert.ok(career.experience.some((item) => item.id === "docpad" && item.evidence.some((link) => link.url === "https://github.com/docpad/docpad")));
  assert.ok(career.experience.every((item) => item.period && item.title && item.summary && item.verification));
  const careerJson = JSON.stringify(career);
  for (const forbidden of [
    "sumit.Rai@icloud.com",
    "rob@prismatik.com.au",
    "Kasper Tidemann",
    "Bethany Baillie",
    "Yashar Rassoulli",
    "Eden Full Goh",
    "400 million installs",
    "most active open-source developer in Australia",
    "first inline WYSIWYG",
    "top jQuery plugin",
    "recruitment tests of Facebook",
    "OpenIDEO prize",
    "first dynamic Static Site Generator",
  ]) {
    assert.ok(!careerJson.includes(forbidden), `career payload must not include ${forbidden}`);
  }
});

test("employee income records Platform Interactive and News Corp/CXC separately from billing invoices", () => {
  const income = snapshot.employeeIncome;
  assert.ok(income);
  assert.equal(income.metrics.employers, 2);
  assert.equal(income.metrics.records, 7);
  assert.equal(income.metrics.payslips, 5);
  assert.equal(income.metrics.paymentSummaries, 2);
  assert.equal(income.metrics.recordedGrossCents, 5561673);
  assert.equal(income.metrics.recordedTaxCents, 1670700);
  assert.equal(income.metrics.recordedNetCents, 3889973);
  assert.equal(income.metrics.bankWageCredits, 10);
  assert.equal(income.metrics.bankWageCreditsCents, 2467045);
  assert.equal(income.metrics.recordedSuperCents, 139569);
  assert.equal(income.metrics.reportedSuperDepositCents, 178800);
  const platform = income.employers.find((employer) => employer.id === "platform-interactive");
  assert.equal(platform.totals.grossCents, 1550773);
  assert.equal(platform.totals.bankCreditsCents, 1744837);
  assert.equal(platform.super.reportedDepositCents, 178800);
  const news = income.employers.find((employer) => employer.id === "news-corp-cxc");
  assert.equal(news.totals.grossCents, 4010900);
  assert.equal(news.totals.taxCents, 1433600);
  assert.equal(news.totals.netCents, 2577300);
  assert.equal(income.records.length, 7);
  assert.ok(income.records.every((record) => record.employer && record.type && record.grossCents > 0));
  assert.ok(income.source.note.includes("accounting artifacts of billing invoices"));
  assert.ok(!JSON.stringify(income).includes("Bevry Salary"));
});

test("Coda Packs metadata and owner-verified aggregate sales are recorded without customer names", () => {
  const coda = snapshot.coda;
  assert.ok(coda);
  assert.equal(coda.metrics.repoPacks, 10);
  assert.equal(coda.metrics.publishedPacks, 6);
  assert.equal(coda.metrics.draftPacks, 4);
  assert.equal(coda.metrics.paidPacks, 5);
  assert.equal(coda.metrics.freePacks, 1);
  assert.equal(coda.metrics.totalReleases, 75);
  assert.equal(coda.metrics.publicDocsUsingPacks, 5);
  assert.equal(coda.metrics.observedPaidSubscriptions, 29);
  assert.equal(coda.metrics.observedGrossMrrCents, 30400);
  assert.equal(coda.metrics.observedNetMrrAfterCodaFeeCents, 21280);
  assert.equal(coda.metrics.observedSaleNotifications, 27);
  assert.equal(coda.metrics.lastSaleNotificationAt.slice(0, 10), "2025-04-23");
  assert.equal(coda.packs.length, 10);
  const published = coda.packs.filter((pack) => pack.published);
  assert.equal(published.length, 6);
  const coin = published.find((pack) => pack.id === "coingecko");
  assert.equal(coin.packId, 11734);
  assert.equal(coin.packVersion, "71");
  assert.equal(coin.releasesCount, 53);
  assert.equal(coin.pricing.amount, 2);
  assert.equal(coin.publicDocs[0].url, "https://coda.io/@balupton/coingecko");
  assert.equal(coin.sales.paidSubscriptions, 6);
  assert.equal(coin.sales.grossMrrCents, 16800);
  const zapier = published.find((pack) => pack.id === "zapier");
  assert.equal(zapier.name, "Zapier Hooks");
  assert.equal(zapier.sales.paidSubscriptions, 20);
  assert.equal(zapier.sales.grossMrrCents, 11600);
  const formatting = published.find((pack) => pack.id === "formatting");
  assert.equal(formatting.sales.paidSubscriptions, 3);
  assert.equal(formatting.sales.grossMrrCents, 2000);
  const middle = published.find((pack) => pack.id === "middle");
  assert.equal(middle.pricing.type, "Free");
  assert.equal(middle.sales, null);
  assert.equal(coda.metrics.stripeTransactionCount, 1652);
  assert.equal(coda.metrics.stripePaymentCount, 1520);
  assert.equal(coda.metrics.stripeRefundCount, 86);
  assert.equal(coda.metrics.stripePayoutCount, 46);
  assert.equal(coda.metrics.stripeNetAudCents, 943913);
  assert.equal(coda.metrics.stripePayoutAudCents, 862718);
  assert.equal(coda.metrics.stripeBalanceAudCents, 81195);
  assert.equal(coda.metrics.stripeCustomerFacingNetUsdCents, 629644);
  assert.equal(coda.metrics.stripeTrailing12NetAudCents, 140959);
  const stripe = coda.stripeExpress;
  assert.ok(stripe);
  assert.equal(stripe.metrics.transactions, 1652);
  assert.equal(stripe.metrics.paymentCount, 1520);
  assert.equal(stripe.metrics.refundCount, 86);
  assert.equal(stripe.metrics.payoutCount, 46);
  assert.equal(stripe.metrics.paymentAmountCents, 978887);
  assert.equal(stripe.metrics.feeCents, 1373);
  assert.equal(stripe.metrics.refundAmountCents, -33601);
  assert.equal(stripe.metrics.netAfterRefundsCents, 943913);
  assert.equal(stripe.metrics.payoutTotalCents, 862718);
  assert.equal(stripe.metrics.remainingBalanceCents, 81195);
  assert.equal(stripe.metrics.trailing12Months.from, "2025-12-27");
  assert.equal(stripe.metrics.trailing12Months.to, "2026-12-26");
  assert.equal(stripe.metrics.trailing12Months.netCents, 140959);
  assert.equal(stripe.transactions.length, 1652);
  assert.equal(stripe.payouts.length, 46);
  assert.equal(stripe.series.byYear.length, 5);
  assert.equal(stripe.series.byMonth.length, 49);
  const codaJson = JSON.stringify(coda);
  for (const forbidden of ["solo.io", "ycombinator.com", "themany.com", "SafeStreets", "Hello Virtuoso", "txn_", "po_", "py_", "ba_", "Destination Last 4", "Trace ID", "Statement Descriptor"]) {
    assert.ok(!codaJson.includes(forbidden), `Coda payload must not include private/stripe identifier ${forbidden}`);
  }
});
