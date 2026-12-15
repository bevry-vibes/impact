// Builds the view model for banners and JSON payloads from a data snapshot.

import { AVATARS } from "./brand.js";
import { formatCurrencyCents, formatDate, formatMonth, formatNumber } from "./format.js";

function toPoints(series, key) {
  if (!Array.isArray(series)) return [];
  return series.map((entry) => ({
    label: String(entry.year ?? ""),
    value: Math.max(0, Number(entry[key]) || 0),
  }));
}

function wrapWords(text, maxChars = 32) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function firstYear(panel) {
  return panel.points.length ? panel.points[0].label : "";
}

function lastYear(panel) {
  return panel.points.length ? panel.points[panel.points.length - 1].label : "";
}

export function buildNpmModel(snapshot, id) {
  const data = snapshot?.npm?.[id];
  if (!data) return null;
  const updatedLabel = formatDate(snapshot.generatedAt);
  const firstReleaseYear = data.packages.length
    ? data.packages.map((pkg) => String(pkg.firstRelease || "").slice(0, 4)).filter(Boolean).sort()[0]
    : "";
  const isBevry = id === "bevryme";
  const packagesSeries = toPoints(data.series?.packages, "count");
  const monthlySeries = toPoints(data.series?.monthlyDownloads, "downloads");
  const allTimeSeries = toPoints(data.series?.allTimeDownloads, "downloads");
  const panels = [
    {
      id: "packages",
      label: "PACKAGES",
      value: formatNumber(data.packagesCount),
      caption: `cumulative · since ${firstReleaseYear || lastYear({ points: packagesSeries })}`,
      points: packagesSeries,
      chart: "area",
      accent: "a",
      seriesLabel: "cumulative packages by first release year",
    },
    {
      id: "monthly",
      label: "MONTHLY DOWNLOADS",
      value: formatNumber(data.monthlyDownloads),
      caption: "last 30 days · yearly avg",
      points: monthlySeries,
      chart: "area",
      accent: "b",
      seriesLabel: "average monthly downloads per year",
    },
    {
      id: "allTime",
      label: "ALL-TIME DOWNLOADS",
      value: formatNumber(data.allTimeDownloads),
      caption: `npm downloads since ${firstYear({ points: allTimeSeries }) || "2015"}`,
      points: allTimeSeries,
      chart: "area",
      accent: "c",
      seriesLabel: "cumulative recorded downloads by year",
    },
  ];
  const name = isBevry ? "Bevry" : "Benjamin Lupton";
  const kicker = "NPM ECOSYSTEM";
  const subtitle = isBevry
    ? `Own packages under the @${id} npm moniker.`
    : `Packages associated with @${id}: contributions, consulting, and legacy.`;
  return {
    kind: "npm",
    scope: id,
    name,
    kicker,
    subtitle,
    descriptionLines: wrapWords(subtitle, 33),
    avatar: isBevry ? null : AVATARS.balupton,
    monogram: isBevry ? "B" : null,
    updatedLabel,
    compactSubtitle: `@${id} · ${isBevry ? "own" : "associated"} packages`,
    metaRight: [`Updated ${updatedLabel}`, "ecosyste.ms · npm"],
    panels,
    ariaTitle: `${name} npm ecosystem statistics`,
    ariaDescription: `${formatNumber(data.packagesCount)} packages, ${formatNumber(data.monthlyDownloads)} downloads in the last 30 days, and ${formatNumber(data.allTimeDownloads)} all-time npm downloads since ${firstYear({ points: allTimeSeries }) || "2015"}.`,
    ledgerMeta: [`Updated ${updatedLabel}`, "Sources: ecosyste.ms · npm"],
  };
}

const REPO_SCOPE_META = {
  owned: {
    name: "Benjamin Lupton",
    monogram: null,
    avatar: AVATARS.balupton,
    kicker: "GITHUB ECOSYSTEM",
    subtitle: (data) => `Public source repositories across ${data.metrics.owners} owned GitHub accounts.`,
    compactSubtitle: "owned GitHub ecosystem",
    repositoryCaption: "public source repos · cumulative",
    ariaTitle: "Owned GitHub ecosystem statistics",
    ariaDescription: (data) =>
      `${formatNumber(data.metrics.repositories)} public source repositories, ${formatNumber(data.metrics.stars)} stars, and ${formatNumber(data.metrics.contributors)} contributors across owned GitHub accounts.`,
  },
  "bevry-creations": {
    name: "Bevry creations",
    monogram: "B",
    avatar: null,
    kicker: "GITHUB ORGANISATIONS",
    subtitle: (data) => `Public source repositories across ${data.metrics.owners} Bevry GitHub organisations.`,
    compactSubtitle: (data) => `${data.metrics.owners} GitHub organisations`,
    repositoryCaption: "public source repos · cumulative",
    ariaTitle: "Bevry creations statistics",
    ariaDescription: (data) =>
      `${formatNumber(data.metrics.repositories)} public source repositories, ${formatNumber(data.metrics.stars)} stars, and ${formatNumber(data.metrics.contributors)} contributors across ${data.metrics.owners} Bevry GitHub organisations.`,
  },
  "balupton-contributions": {
    name: "balupton contributions",
    monogram: null,
    avatar: AVATARS.balupton,
    kicker: "GITHUB CONTRIBUTIONS",
    subtitle: () => "Public repositories that @balupton has contributed commits to.",
    compactSubtitle: "repositories contributed to",
    repositoryCaption: "repos with commits · cumulative",
    ariaTitle: "balupton contributions statistics",
    ariaDescription: (data) =>
      `${formatNumber(data.metrics.repositories)} repos with @balupton commits, ${formatNumber(data.metrics.commitsByBalupton)} commits by @balupton, and ${formatNumber(data.metrics.issuesByBalupton)} issues by @balupton in those repositories.`,
  },
};

export function buildReposModel(snapshot, scopeId = "owned") {
  const data = snapshot?.repos?.[scopeId];
  const meta = REPO_SCOPE_META[scopeId];
  if (!data || !meta) return null;
  const updatedLabel = formatDate(snapshot.generatedAt);
  const repositorySeries = toPoints(data.series?.repositories, "count");
  const starsSeries = toPoints(data.series?.stars, "stars");
  const contributorsSeries = toPoints(data.series?.contributors, "contributors");
  const isContributions = scopeId === "balupton-contributions";
  const panels = isContributions
    ? [
        {
          id: "repositories",
          label: "REPOS",
          value: formatNumber(data.metrics.repositories),
          caption: "repos with commits · cumulative",
          points: repositorySeries,
          chart: "area",
          accent: "a",
          seriesLabel: "cumulative repositories with balupton commits by creation year",
        },
        {
          id: "commits",
          label: "COMMITS",
          value: formatNumber(data.metrics.commitsByBalupton),
          caption: "by @balupton · cumulative",
          points: toPoints(data.series?.commitsByBalupton, "count"),
          chart: "area",
          accent: "b",
          seriesLabel: "cumulative commits authored by balupton by year",
        },
        {
          id: "issues",
          label: "ISSUES",
          value: formatNumber(data.metrics.issuesByBalupton),
          caption: "by @balupton · in commit repos",
          points: toPoints(data.series?.issuesByBalupton, "count"),
          chart: "area",
          accent: "c",
          seriesLabel: "cumulative issues authored by balupton in contributed repositories",
        },
      ]
    : [
        {
          id: "repositories",
          label: "REPOSITORIES",
          value: formatNumber(data.metrics.repositories),
          caption: meta.repositoryCaption,
          points: repositorySeries,
          chart: "area",
          accent: "a",
          seriesLabel: "cumulative repositories by creation year",
        },
        {
          id: "stars",
          label: "STARS",
          value: formatNumber(data.metrics.stars),
          caption: "cumulative · by repo creation year",
          points: starsSeries,
          chart: "area",
          accent: "b",
          seriesLabel: "stars on repositories created up to each year",
        },
        {
          id: "contributors",
          label: "CONTRIBUTORS",
          value: formatNumber(data.metrics.contributors),
          caption: "unique people · by first repo year",
          points: contributorsSeries,
          chart: "area",
          accent: "c",
          seriesLabel: "unique human contributors by earliest repository creation year",
        },
      ];
  const subtitle = meta.subtitle(data);
  const compactSubtitle = typeof meta.compactSubtitle === "function" ? meta.compactSubtitle(data) : meta.compactSubtitle;
  return {
    kind: "repos",
    scope: scopeId,
    name: meta.name,
    kicker: meta.kicker,
    subtitle,
    descriptionLines: wrapWords(subtitle, 33),
    avatar: meta.avatar,
    monogram: meta.monogram,
    updatedLabel,
    compactSubtitle,
    metaRight: [`Updated ${updatedLabel}`, "ecosyste.ms · commits"],
    panels,
    ariaTitle: meta.ariaTitle,
    ariaDescription: meta.ariaDescription(data),
    ledgerMeta: [`Updated ${updatedLabel}`, "Sources: repos + commits.ecosyste.ms"],
  };
}

export function buildSponsorsModel(snapshot) {
  const data = snapshot?.sponsors?.github;
  if (!data) return null;
  const updatedLabel = formatDate(data.generatedAt || snapshot.generatedAt);
  const activePoints = (data.series?.activeSponsors || []).map((point) => ({
    label: String(point.year),
    value: Math.max(0, Number(point.count) || 0),
  }));
  const monthlyPoints = (data.series?.monthlySponsorship || []).map((point) => ({
    label: String(point.year),
    value: Math.max(0, (Number(point.cents) || 0) / 100),
  }));
  const totalPoints = (data.series?.totalSponsorship || []).map((point) => ({
    label: String(point.year),
    value: Math.max(0, (Number(point.cents) || 0) / 100),
  }));
  const panels = [
    {
      id: "activeSponsors",
      label: "ACTIVE SPONSORS",
      value: formatNumber(data.metrics.activeSponsors),
      caption: "current · by year",
      points: activePoints,
      chart: "area",
      accent: "a",
      seriesLabel: "active monthly sponsors at each year end",
    },
    {
      id: "monthlySponsorship",
      label: "MONTHLY SPONSORSHIP",
      value: formatCurrencyCents(data.metrics.monthlySponsorshipCents),
      caption: "per month · current",
      points: monthlyPoints,
      chart: "area",
      accent: "b",
      seriesLabel: "monthly recurring sponsorship at each year end",
    },
    {
      id: "totalSponsorship",
      label: "TOTAL SPONSORSHIP",
      value: formatCurrencyCents(data.metrics.totalSponsorshipCents),
      caption: "all-time · cumulative",
      points: totalPoints,
      chart: "area",
      accent: "c",
      seriesLabel: "cumulative sponsorship value by year",
    },
  ];
  const subtitle = "Sponsorship revenue for Benjamin Lupton (@balupton).";
  return {
    kind: "sponsors",
    scope: "github",
    name: "GitHub Sponsors",
    kicker: "GITHUB SPONSORS",
    subtitle,
    descriptionLines: wrapWords(subtitle, 33),
    avatar: AVATARS.balupton,
    monogram: null,
    updatedLabel,
    compactSubtitle: "@balupton · sponsors revenue",
    metaRight: [`Updated ${updatedLabel}`, "github.com/sponsors/balupton"],
    panels,
    ariaTitle: "GitHub Sponsors revenue statistics",
    ariaDescription: `${formatNumber(data.metrics.activeSponsors)} active sponsors, ${formatCurrencyCents(data.metrics.monthlySponsorshipCents)} per month, and ${formatCurrencyCents(data.metrics.totalSponsorshipCents)} in all-time sponsorship.`,
    ledgerMeta: [`Updated ${updatedLabel}`, "Sources: GitHub Sponsors · ecosyste.ms"],
  };
}

export { formatMonth };
