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
    topRepositories: data.topRepositories,
    unavailableOwners: data.unavailableOwners || [],
    unavailableRepositories: data.unavailableRepositories || [],
    repositoriesMissingCommitData: data.repositoriesMissingCommitData || [],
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
      },
    ]),
  );
  return {
    name: "ecosystems-banner",
    description: "Live SVG and JSON banners for npm package and GitHub repository ecosystem statistics.",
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
    },
  };
}
