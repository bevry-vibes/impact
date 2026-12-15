// Builds the view model for banners and JSON payloads from a data snapshot.

import { AVATARS } from "./brand.js";
import { formatDate, formatMonth, formatNumber } from "./format.js";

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
    repositoryCaption: "contributed repos · cumulative",
    ariaTitle: "balupton contributions statistics",
    ariaDescription: (data) =>
      `${formatNumber(data.metrics.repositories)} repositories with @balupton commits, ${formatNumber(data.metrics.stars)} stars, and ${formatNumber(data.metrics.contributors)} contributors.`,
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
  const panels = [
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

export { formatMonth };
