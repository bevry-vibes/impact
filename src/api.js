// JSON payload builders for the public API.

import { DESIGNS, REPOSITORY_URL, SITE_URL, THEMES } from "./config.js";

export function buildNpmPayload(snapshot, id) {
  const data = snapshot?.npm?.[id];
  if (!data) return null;
  return {
    scope: "npm",
    maintainer: id,
    label: data.label,
    title: data.title,
    generatedAt: snapshot.generatedAt,
    sourceUrls: {
      npmProfile: data.npmUrl,
      ecosystemsMaintainer: data.sourceUrl,
    },
    metrics: {
      packageCount: data.packagesCount,
      monthlyDownloads: data.monthlyDownloads,
      monthlyDownloadsPeriod: data.monthlyDownloadsPeriod,
      monthlyDownloadsSource: data.monthlyDownloadsSource,
      allTimeDownloads: data.allTimeDownloads,
      downloadsRecordedSince: data.downloadsRecordedSince,
      downloadsThrough: data.downloadsThrough,
      ecosystemsTotalDownloads: data.ecosystemsTotalDownloads,
    },
    series: data.series,
    annualDownloads: data.annualDownloads,
    packages: data.packages,
  };
}

export function buildReposPayload(snapshot, scopeId = "owned") {
  const data = snapshot?.repos?.[scopeId];
  if (!data) return null;
  return {
    scope: "repos",
    id: scopeId,
    label: data.label,
    title: data.title,
    generatedAt: snapshot.generatedAt,
    metrics: data.metrics,
    series: data.series,
    owners: data.owners,
    repositories: data.repositories || [],
    topRepositories: data.topRepositories,
    unavailableOwners: data.unavailableOwners || [],
    unavailableRepositories: data.unavailableRepositories || [],
    issuesUnavailableRepositories: data.issuesUnavailableRepositories || [],
    repositoriesMissingCommitData: data.repositoriesMissingCommitData || [],
    ...(data.annualBaluptonCommits ? { annualBaluptonCommits: data.annualBaluptonCommits } : {}),
  };
}

export function buildSponsorsPayload(snapshot, sourceId = "github") {
  const data = snapshot?.sponsors?.[sourceId];
  if (!data) return null;
  const isGithub = sourceId === "github";
  return {
    scope: "sponsors",
    id: sourceId,
    label: isGithub ? "GitHub Sponsors revenue" : "Open Collective revenue",
    title: data.title || (isGithub ? "GitHub Sponsors revenue" : "Open Collective"),
    generatedAt: data.generatedAt || snapshot.generatedAt,
    sourceUrls: isGithub
      ? {
          sponsorsPage: "https://github.com/sponsors/balupton",
          ecosystemsSponsors: "https://sponsors.ecosyste.ms/accounts/balupton",
        }
      : {
          collective: "https://opencollective.com/bevry",
        },
    metrics: data.metrics,
    series: data.series,
    sponsors: data.sponsors || [],
    methodology: {
      totalSponsorship: isGithub
        ? "Sum of one-time sponsorship amounts plus monthly tier amounts for each elapsed billing month in the GitHub Sponsors activity history."
        : "Sum of Open Collective CREDIT CONTRIBUTION transactions in the public GraphQL ledger for the bevry collective.",
      sponsorsList: isGithub
        ? "The sponsors array includes PUBLIC sponsorship records only. Private sponsors count toward aggregate metrics without disclosure."
        : "Open Collective contributions are public. Monthly active status counts open monthly orders; cancelled monthly orders stop at the month after their last contribution.",
    },
  };
}

export function buildDiscoursePayload(snapshot) {
  const data = snapshot?.discourse;
  if (!data) return null;
  return {
    scope: "discourse",
    id: "community",
    label: data.label,
    title: data.title,
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    sourceUrl: data.source?.url || "https://discourse.bevry.me",
    metrics: data.metrics,
    series: data.series,
    categories: data.categories || [],
    topics: data.topics || [],
    posts: data.posts || [],
    methodology: {
      topics: "Count of public topics from the latest topic stream by creation year.",
      posts: "Posts count of each public topic attributed to the topic creation year.",
      views: "View count of each public topic attributed to the topic creation year.",
      aboutCounts:
        "Discourse about.json totals include private or deleted content, so banner values use the public topic stream. about.json totals, user counts, likes, and 30-day activity stay in metrics.",
    },
  };
}

export function buildCratesPayload(snapshot) {
  const data = snapshot?.crates;
  if (!data) return null;
  return {
    scope: "crates",
    label: data.label,
    title: data.title,
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    series: data.series,
    packages: data.packages,
    methodology: data.methodology,
  };
}

export function buildSocialPayload(snapshot) {
  const data = snapshot?.social;
  if (!data) return null;
  return {
    scope: "social",
    label: "Audience and channels",
    title: "Audience and channels",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    youtube: data.youtube,
    twitch: data.twitch,
    medium: data.medium,
    bluesky: data.bluesky || null,
    inaturalist: data.inaturalist || null,
    profiles: data.profiles || [],
    methodology: {
      youtube: "Current subscribers, videos, total views, and join date from each public YouTube channel about page. Historical subscriber snapshots, exact video publish dates, durations, and views come from archived public channel pages and public video metadata.",
      twitch: "Current follower total from Twitch's public channel response. Recorded views are current views on remaining public VODs and clips; expired streams and watch time are not public.",
      medium: "Owner-verified Medium creator Stats and Audience data (followers, email subscribers, story views and reads) plus the public RSS feed latest 10 stories and the 2026-12-27 Medium export summary.",
      bluesky: "Current follower, following, post, and account creation data from the public AT Protocol profile API; no historical series is public.",
      inaturalist: "Current observation, identification, species, and activity totals from the public iNaturalist users API; no historical series is public.",
    },
  };
}

export function buildGistsPayload(snapshot) {
  const data = snapshot?.gists;
  if (!data) return null;
  return {
    scope: "gists",
    label: "GitHub Gists",
    title: "GitHub Gists statistics",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    series: data.series,
    gists: data.gistsList || [],
    note: data.note,
    methodology: {
      gists: "All public gists returned by the GitHub Gists API for balupton, with files, comments, creation dates, and update dates.",
      starsForks: "Star and fork counts are current public counts recorded from gist pages and attributed to the gist creation year for grouped charts; they are not historical snapshots.",
    },
  };
}

export function buildEducationPayload(snapshot) {
  const data = snapshot?.education;
  if (!data) return null;
  return {
    scope: "education",
    label: "Talks, training & workshops",
    title: "Talks, training, and workshops",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    sources: data.sources,
    metrics: data.metrics,
    series: data.series,
    items: data.items || [],
    slides: data.slides || null,
    billingActivities: data.billingActivities || snapshot?.billing?.activities || null,
    methodology: data.methodology,
  };
}

export function buildStackExchangePayload(snapshot) {
  const data = snapshot?.stackexchange;
  if (!data) return null;
  return {
    scope: "stackexchange",
    label: "Stack Exchange",
    title: "Stack Exchange reputation and network accounts",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    accounts: data.accounts || [],
  };
}

export function buildGitlabPayload(snapshot) {
  const data = snapshot?.gitlab;
  if (!data) return null;
  return {
    scope: "gitlab",
    label: "GitLab",
    title: "GitLab projects and profile metrics",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    projects: data.projects || [],
    note: data.note || null,
  };
}

export function buildResearchGatePayload(snapshot) {
  const data = snapshot?.researchgate;
  if (!data) return null;
  return {
    scope: "researchgate",
    label: "ResearchGate",
    title: "ResearchGate profile metrics",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    observedAt: data.observedAt || data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    profile: data.profile || null,
    note: data.note || null,
  };
}

export function buildCodaPayload(snapshot) {
  const data = snapshot?.coda;
  if (!data) return null;
  return {
    scope: "coda",
    label: data.label || "Coda Packs",
    title: "Coda Packs and pack sales",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    repo: data.repo || null,
    metrics: data.metrics,
    packs: data.packs || [],
    stripeExpress: data.stripeExpress || null,
  };
}

export function buildEmployeeIncomePayload(snapshot) {
  const data = snapshot?.employeeIncome;
  if (!data) return null;
  return {
    scope: "employee-income",
    label: data.label || "Employee income",
    title: "Employee income (PAYG, not invoices)",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    employers: data.employers || [],
    records: data.records || [],
  };
}

export function buildCareerPayload(snapshot) {
  const data = snapshot?.career;
  if (!data) return null;
  return {
    scope: "career",
    label: "Experience and backstory",
    title: "Benjamin Lupton experience and backstory",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    backstory: data.backstory,
    metrics: data.metrics,
    experience: data.experience || [],
    education: data.education || [],
    focus: data.focus || [],
    focusNote: data.focusNote || null,
  };
}

export function buildBillingProviderPayload(snapshot, providerId) {
  const billing = snapshot?.billing;
  const provider = billing?.providers?.[providerId];
  if (!provider) return null;
  return {
    scope: "billing",
    id: providerId,
    label: provider.label,
    title: provider.label,
    generatedAt: billing.generatedAt || snapshot.generatedAt,
    source: billing.source,
    anonymisation: billing.anonymisation,
    metrics: provider.metrics,
    annualAverages: provider.annualAverages,
    byCurrency: provider.byCurrency,
    services: provider.services,
    series: provider.series,
    methodology: billing.methodology,
  };
}

export function buildCloudflarePayload(snapshot) {
  const data = snapshot?.cloudflare;
  if (!data) return null;
  return {
    scope: "cloudflare",
    label: "Cloudflare web analytics",
    title: "Cloudflare web analytics",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: {
      url: data.source?.url,
      apiUrl: data.source?.apiUrl,
      zones: data.source?.zones || [],
    },
    period: data.period,
    metrics: data.metrics,
    series: data.series,
    zones: data.zones || [],
    history: data.history || null,
    worker: data.worker || null,
    methodology: data.methodology || {},
  };
}

export function buildFundingPayload(snapshot) {
  const sources = snapshot?.sponsorSources;
  if (!sources) return null;
  return {
    scope: "funding",
    label: "Funding options",
    title: "Bevry funding options",
    generatedAt: snapshot.generatedAt,
    sources: Object.entries(sources).map(([id, source]) => ({ id, ...source })),
    sponsorMetrics: Object.fromEntries(
      Object.entries(snapshot.sponsors || {})
        .filter(([, data]) => data && data.metrics)
        .map(([id, data]) => [id, data.metrics]),
    ),
    publicSponsors: {
      github: (snapshot.sponsors?.github?.sponsors || []).filter((sponsor) => sponsor.privacy === "PUBLIC"),
      opencollective: (snapshot.sponsors?.opencollective?.sponsors || []).filter((sponsor) => sponsor.privacy === "PUBLIC"),
    },
    methodology: {
      registry: "Funding options mirror the services listed on https://bevry.me/fund and the default accounts in @bevry/github-api's github-backers badge configuration.",
      status: "available means a public metric source exists; requires-auth means the service needs owner credentials; not-supported means the service is a link without a public revenue or history API.",
    },
  };
}

export function buildBillingPayload(snapshot) {
  const data = snapshot?.billing;
  if (!data) return null;
  return {
    scope: "billing",
    label: data.label,
    title: data.title,
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    anonymisation: data.anonymisation,
    providers: data.providers,
    methodology: data.methodology,
  };
}

export function buildTideliftPayload(snapshot) {
  const data = snapshot?.tidelift;
  if (!data) return null;
  return {
    scope: "tidelift",
    label: "TideLift",
    title: "TideLift lifter income and impact",
    status: data.status || "defunct",
    defunctSince: data.defunctSince || "2026-12",
    note: data.note || "TideLift lifter program is defunct as of December 2026; figures are historical.",
    generatedAt: data.generatedAt || snapshot.generatedAt,
    source: data.source,
    metrics: data.metrics,
    packages: data.packages || [],
    receipts: data.receipts || null,
    methodology: data.methodology,
  };
}

export function buildIndexPayload(snapshot) {
  const reposMetrics = Object.fromEntries(
    Object.entries(snapshot.repos).map(([id, data]) => [
      id,
      {
        repositories: data.metrics.repositories,
        stars: data.metrics.stars,
        contributors: data.metrics.contributors,
        commits: data.metrics.commits,
        owners: data.metrics.owners,
        ...(data.metrics.commitsByBalupton != null
          ? { commitsByBalupton: data.metrics.commitsByBalupton, issuesByBalupton: data.metrics.issuesByBalupton }
          : {}),
      },
    ]),
  );
  const sponsorsBySource = Object.fromEntries(
    Object.entries(snapshot.sponsors || {})
      .filter(([, data]) => data && data.metrics)
      .map(([id, data]) => [
        id,
        {
          activeSponsors: data.metrics.activeSponsors,
          monthlySponsorshipCents: data.metrics.monthlySponsorshipCents,
          totalSponsorshipCents: data.metrics.totalSponsorshipCents,
        },
      ]),
  );
  const sponsorsMetrics = sponsorsBySource.github || null;
  const discourseMetrics = snapshot.discourse
    ? {
        topics: snapshot.discourse.metrics.topics,
        posts: snapshot.discourse.metrics.posts,
        views: snapshot.discourse.metrics.views,
        users: snapshot.discourse.metrics.users,
      }
    : null;
  const cratesMetrics = snapshot.crates ? snapshot.crates.metrics : null;
  const socialMetrics = snapshot.social
    ? {
        youtube: snapshot.social.youtube,
        twitch: snapshot.social.twitch,
        medium: snapshot.social.medium,
        bluesky: snapshot.social.bluesky || null,
        inaturalist: snapshot.social.inaturalist || null,
        profiles: snapshot.social.profiles || [],
      }
    : null;
  const cloudflareMetrics = snapshot.cloudflare
    ? {
        period: snapshot.cloudflare.period,
        metrics: snapshot.cloudflare.metrics,
        zones: snapshot.cloudflare.zones || [],
        worker: snapshot.cloudflare.worker || null,
      }
    : null;
  const billingMetrics = snapshot.billing
    ? {
        generatedAt: snapshot.billing.generatedAt,
        anonymisation: snapshot.billing.anonymisation,
        providers: snapshot.billing.providers,
        activities: snapshot.billing.activities || null,
      }
    : null;
  const gistsMetrics = snapshot.gists ? { ...snapshot.gists.metrics } : null;
  const educationMetrics = snapshot.education ? { ...snapshot.education.metrics } : null;
  const stackexchangeMetrics = snapshot.stackexchange ? { ...snapshot.stackexchange.metrics } : null;
  const gitlabMetrics = snapshot.gitlab ? { ...snapshot.gitlab.metrics } : null;
  const researchgateMetrics = snapshot.researchgate ? { ...snapshot.researchgate.metrics } : null;
  const careerMetrics = snapshot.career ? { ...snapshot.career.metrics } : null;
  const codaMetrics = snapshot.coda ? { ...snapshot.coda.metrics } : null;
  const employeeIncomeMetrics = snapshot.employeeIncome ? { ...snapshot.employeeIncome.metrics } : null;
  const tideliftMetrics = snapshot.tidelift
    ? {
        status: snapshot.tidelift.status || "defunct",
        defunctSince: snapshot.tidelift.defunctSince || "2026-12",
        note: snapshot.tidelift.note || "TideLift lifter program is defunct as of December 2026; figures are historical.",
        generatedAt: snapshot.tidelift.generatedAt,
        metrics: snapshot.tidelift.metrics,
        packages: snapshot.tidelift.packages || [],
        receipts: snapshot.tidelift.receipts || null,
      }
    : null;
  const topPackages = Object.entries(snapshot.npm || {})
    .flatMap(([id, data]) => (data.packages || []).map((pkg) => ({ ...pkg, scope: id })))
    .sort((a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0))
    .slice(0, 12)
    .map((pkg) => ({ name: pkg.name, downloads: pkg.downloads, scope: pkg.scope }));
  const topRepositories = Object.values(snapshot.repos || {})
    .flatMap((data) => data.topRepositories || [])
    .filter((repo, index, list) => list.findIndex((entry) => (entry.fullName || entry.name) === (repo.fullName || repo.name)) === index)
    .sort((a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0))
    .slice(0, 12)
    .map((repo) => ({ name: repo.fullName || repo.name || repo.repository, stars: repo.stars, forks: repo.forks }));
  const topRepositoriesByScope = Object.fromEntries(
    Object.entries(snapshot.repos || {}).map(([id, data]) => [
      id,
      [...(data.topRepositories || [])]
        .sort((a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0))
        .slice(0, 12)
        .map((repo) => ({ name: repo.fullName || repo.name || repo.repository, stars: repo.stars, forks: repo.forks })),
    ]),
  );
  return {
    name: "impact",
    description: "Measurable impact of Bevry and Benjamin Lupton across npm, GitHub, sponsors, and community",
    site: SITE_URL,
    repository: REPOSITORY_URL,
    generatedAt: snapshot.generatedAt,
    designs: DESIGNS,
    themes: THEMES,
    endpoints: {
      npmBevrymeSvg: "/v1/npm/bevryme.svg",
      npmBevrymeJson: "/v1/npm/bevryme.json",
      npmBaluptonSvg: "/v1/npm/balupton.svg",
      npmBaluptonJson: "/v1/npm/balupton.json",
      reposBevryCreationsSvg: "/v1/repos/bevry-creations.svg",
      reposBevryCreationsJson: "/v1/repos/bevry-creations.json",
      reposBaluptonContributionsSvg: "/v1/repos/balupton-contributions.svg",
      reposBaluptonContributionsJson: "/v1/repos/balupton-contributions.json",
      reposOwnedSvg: "/v1/repos/owned.svg",
      reposOwnedJson: "/v1/repos/owned.json",
      reposSvg: "/v1/repos.svg",
      reposJson: "/v1/repos.json",
      sponsorsSvg: "/v1/sponsors.svg",
      sponsorsJson: "/v1/sponsors.json",
      sponsorsGithubSvg: "/v1/sponsors/github.svg",
      sponsorsGithubJson: "/v1/sponsors/github.json",
      sponsorsOpencollectiveSvg: "/v1/sponsors/opencollective.svg",
      sponsorsOpencollectiveJson: "/v1/sponsors/opencollective.json",
      discourseSvg: "/v1/discourse.svg",
      discourseJson: "/v1/discourse.json",
      cratesJson: "/v1/crates.json",
      socialJson: "/v1/social.json",
      gistsJson: "/v1/gists.json",
      educationJson: "/v1/education.json",
      stackexchangeJson: "/v1/stackexchange.json",
      gitlabJson: "/v1/gitlab.json",
      researchgateJson: "/v1/researchgate.json",
      careerJson: "/v1/career.json",
      codaJson: "/v1/coda.json",
      employeeIncomeJson: "/v1/employee-income.json",
      cloudflareJson: "/v1/cloudflare.json",
      fundingJson: "/v1/funding.json",
      billingJson: "/v1/billing.json",
      billingBevrySvg: "/v1/billing/bevry.svg",
      billingBevryJson: "/v1/billing/bevry.json",
      billingConsultingSvg: "/v1/billing/consulting.svg",
      billingConsultingJson: "/v1/billing/consulting.json",
      billingBaluptonSvg: "/v1/billing/balupton.svg",
      billingBaluptonJson: "/v1/billing/balupton.json",
      tideliftJson: "/v1/tidelift.json",
      directoryJson: "/v1/directory.json",
      snapshotJson: "/v1/snapshot.json",
    },
    queryParameters: {
      design: DESIGNS.map((design) => design.id),
      theme: THEMES,
    },
    metrics: {
      npm: Object.fromEntries(
        Object.entries(snapshot.npm).map(([id, data]) => [
          id,
          {
            packageCount: data.packagesCount,
            monthlyDownloads: data.monthlyDownloads,
            allTimeDownloads: data.allTimeDownloads,
            downloadsThrough: data.downloadsThrough,
          },
        ]),
      ),
      repos: reposMetrics,
      sponsors: sponsorsMetrics,
      sponsorsBySource,
      sponsorSources: snapshot.sponsorSources || {},
      discourse: discourseMetrics,
      crates: cratesMetrics,
      social: socialMetrics,
      gists: gistsMetrics,
      education: educationMetrics,
      stackexchange: stackexchangeMetrics,
      gitlab: gitlabMetrics,
      researchgate: researchgateMetrics,
      career: careerMetrics,
      coda: codaMetrics,
      employeeIncome: employeeIncomeMetrics,
      cloudflare: cloudflareMetrics,
      billing: billingMetrics,
      tidelift: tideliftMetrics,
      highlights: { topPackages, topRepositories, topRepositoriesByScope },
    },
  };
}

export function buildDirectoryPayload(snapshot) {
  const repoByKey = new Map();
  const addRepo = (repo, ecosystemId) => {
    if (!repo?.fullName || repoByKey.has(repo.fullName)) return;
    repoByKey.set(repo.fullName, {
      id: repo.fullName,
      kind: "repository",
      name: repo.fullName,
      fullName: repo.fullName,
      owner: repo.owner || repo.fullName.split("/")[0],
      description: repo.description || "",
      url: repo.url || `https://github.com/${repo.fullName}`,
      homepage: repo.homepage || null,
      stars: Number(repo.stars) || 0,
      forks: Number(repo.forks) || 0,
      contributors: Number(repo.contributors) || 0,
      commits: Number(repo.commits) || 0,
      createdAt: repo.createdAt || null,
      language: repo.language || null,
      archived: Boolean(repo.archived),
      baluptonRecordedCommits: repo.baluptonRecordedCommits,
      ecosystemId,
    });
  };
  for (const repo of snapshot?.repos?.owned?.repositories || []) addRepo(repo, "repos-owned");
  for (const repo of snapshot?.repos?.["bevry-creations"]?.repositories || []) addRepo(repo, "repos-bevry");
  for (const repo of snapshot?.repos?.["balupton-contributions"]?.repositories || []) addRepo(repo, "repos-owned");
  const repoByName = new Map([...repoByKey.values()].map((repo) => [repo.fullName.toLowerCase(), repo]));
  const repoNameFromUrl = (url) => {
    const match = String(url || "").match(/github\.com\/([^/]+\/[^/#?]+)/i);
    return match ? match[1].replace(/\.git$/i, "") : null;
  };
  const packages = [];
  const packageByName = new Map();
  for (const [scopeKey, scopeLabel] of [["bevryme", "@bevryme"], ["balupton", "@balupton"]]) {
    for (const pkg of snapshot?.npm?.[scopeKey]?.packages || []) {
      if (!pkg?.name) continue;
      const repoName = repoNameFromUrl(pkg.repository);
      const repo = repoName ? repoByName.get(repoName.toLowerCase()) : null;
      let record = packageByName.get(pkg.name);
      if (!record) {
        record = {
          id: pkg.name,
          kind: "package",
          name: pkg.name,
          scope: scopeLabel,
          scopes: [scopeLabel],
          ecosystemId: scopeKey === "bevryme" ? "npm-bevryme" : "npm-balupton",
          description: repo?.description || "",
          downloads: Number(pkg.downloads) || 0,
          allTimeDownloads: null,
          yearly: [],
          firstRelease: pkg.firstRelease || null,
          latestRelease: pkg.latestRelease || null,
          versions: Number(pkg.versions) || 0,
          dependentRepos: Number(pkg.dependentRepos) || 0,
          dependentPackages: Number(pkg.dependentPackages) || 0,
          repository: pkg.repository || null,
          repoName: repo?.fullName || null,
          stars: repo?.stars ?? null,
          forks: repo?.forks ?? null,
          contributors: repo?.contributors ?? null,
          commits: repo?.commits ?? null,
          language: repo?.language ?? null,
          createdAt: repo?.createdAt ?? null,
          homepage: repo?.homepage ?? null,
        };
        packageByName.set(pkg.name, record);
        packages.push(record);
      } else if (scopeLabel !== record.scope) {
        record.scope = `${record.scope} · ${scopeLabel}`;
        record.scopes.push(scopeLabel);
      }
      if (!record.repoName && repo?.fullName) {
        record.repoName = repo.fullName;
        record.stars = repo.stars;
        record.forks = repo.forks;
        record.contributors = repo.contributors;
        record.commits = repo.commits;
        record.language = repo.language;
        record.createdAt = repo.createdAt;
        record.homepage = repo.homepage;
        record.description = record.description || repo.description || "";
      }
    }
  }
  const packageByRepo = new Map();
  for (const pkg of packages) if (pkg.repoName && !packageByRepo.has(pkg.repoName.toLowerCase())) packageByRepo.set(pkg.repoName.toLowerCase(), pkg);
  const repositories = [...repoByKey.values()].map((repo) => {
    const pkg = packageByRepo.get(repo.fullName.toLowerCase());
    return pkg ? { ...repo, relatedPackage: pkg.name } : repo;
  });
  return {
    generatedAt: snapshot?.generatedAt || null,
    packages,
    repositories,
  };
}
