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

const SPONSOR_META = {
  github: {
    name: "GitHub Sponsors",
    monogram: null,
    avatar: AVATARS.balupton,
    kicker: "GITHUB SPONSORS",
    subtitle: "Sponsorship revenue for Benjamin Lupton (@balupton).",
    compactSubtitle: "@balupton · sponsors revenue",
    metaRight: "github.com/sponsors/balupton",
    ledgerMeta: "Sources: GitHub Sponsors · ecosyste.ms",
  },
  opencollective: {
    name: "Open Collective",
    monogram: "B",
    avatar: null,
    kicker: "OPEN COLLECTIVE",
    subtitle: "Sponsorship revenue for Bevry (@bevry) on Open Collective.",
    compactSubtitle: "@bevry · Open Collective",
    metaRight: "opencollective.com/bevry",
    ledgerMeta: "Source: Open Collective GraphQL",
  },
};

export function buildSponsorsModel(snapshot, sourceId = "github") {
  const data = snapshot?.sponsors?.[sourceId];
  const meta = SPONSOR_META[sourceId];
  if (!data || !meta) return null;
  const updatedLabel = formatDate(data.generatedAt || snapshot.generatedAt);
  const toPoints = (series, key, divisor = 1) =>
    (series || []).map((point) => ({
      label: String(point.year),
      value: Math.max(0, (Number(point[key]) || 0) / divisor),
    }));
  const panels = [
    {
      id: "activeSponsors",
      label: "ACTIVE SPONSORS",
      value: formatNumber(data.metrics.activeSponsors),
      caption: "current · by year",
      points: toPoints(data.series?.activeSponsors, "count"),
      chart: "area",
      accent: "a",
      seriesLabel: "active monthly sponsors at each year end",
    },
    {
      id: "monthlySponsorship",
      label: "MONTHLY SPONSORSHIP",
      value: formatCurrencyCents(data.metrics.monthlySponsorshipCents),
      caption: "per month · current",
      points: toPoints(data.series?.monthlySponsorship, "cents", 100),
      chart: "area",
      accent: "b",
      seriesLabel: "monthly recurring sponsorship at each year end",
    },
    {
      id: "totalSponsorship",
      label: "TOTAL SPONSORSHIP",
      value: formatCurrencyCents(data.metrics.totalSponsorshipCents),
      caption: "all-time · cumulative",
      points: toPoints(data.series?.totalSponsorship, "cents", 100),
      chart: "area",
      accent: "c",
      seriesLabel: "cumulative sponsorship value by year",
    },
  ];
  return {
    kind: "sponsors",
    scope: sourceId,
    name: meta.name,
    kicker: meta.kicker,
    subtitle: meta.subtitle,
    descriptionLines: wrapWords(meta.subtitle, 33),
    avatar: meta.avatar,
    monogram: meta.monogram,
    updatedLabel,
    compactSubtitle: meta.compactSubtitle,
    metaRight: [`Updated ${updatedLabel}`, meta.metaRight],
    panels,
    ariaTitle: `${meta.name} revenue statistics`,
    ariaDescription: `${formatNumber(data.metrics.activeSponsors)} active sponsors, ${formatCurrencyCents(data.metrics.monthlySponsorshipCents)} per month, and ${formatCurrencyCents(data.metrics.totalSponsorshipCents)} in all-time sponsorship on ${meta.name}.`,
    ledgerMeta: [`Updated ${updatedLabel}`, meta.ledgerMeta],
  };
}


function formatBillingAmount(value, currency) {
  const number = Math.round((Number(value) || 0) * 100) / 100;
  const whole = Math.floor(Math.abs(number));
  const fraction = Math.round((Math.abs(number) - whole) * 100);
  const sign = number < 0 ? "-" : "";
  const formatted = fraction ? `${formatNumber(whole)}.${String(fraction).padStart(2, "0")}` : formatNumber(whole);
  return `${sign}${currency || ""} ${formatted}`.trim();
}

export function buildBillingModel(snapshot, providerId = "bevry") {
  const provider = snapshot?.billing?.providers?.[providerId];
  if (!provider) return null;
  const metrics = provider.metrics || {};
  const series = provider.series || {};
  const updatedLabel = formatDate(snapshot.billing.generatedAt || snapshot.generatedAt);
  const currency = metrics.primaryCurrency || "AUD";
  const providerLabel = provider.label || providerId;
  const invoicePoints = (series.invoicesByYear || []).map((row) => ({
    label: String(row.year),
    value: Math.max(0, Number(row.invoices) || 0),
  }));
  const clientPoints = (series.clientsByYear || []).map((row) => ({
    label: String(row.year),
    value: Math.max(0, Number(row.count) || 0),
  }));
  const billingPoints = (series.primaryCurrencyByYear || []).map((row) => ({
    label: String(row.year),
    value: Math.max(0, Number(row.amount) || 0),
  }));
  const panels = [
    {
      id: "invoices",
      label: "INVOICES",
      value: formatNumber(metrics.invoices),
      caption: `per career year · avg ${metrics.averageInvoicesPerCareerYear ?? metrics.averageInvoicesPerSpanYear ?? 0} across ${metrics.careerYears ?? metrics.spanYears ?? 0} career years`,
      points: invoicePoints,
      chart: "area",
      accent: "a",
      seriesLabel: "consulting invoices issued per year",
    },
    {
      id: "clients",
      label: "ANONYMISED CLIENTS",
      value: formatNumber(metrics.clients),
      caption: `cumulative · avg ${metrics.averageNewClientsPerCareerYear ?? metrics.averageNewClientsPerSpanYear ?? 0} new per career year`,
      points: clientPoints,
      chart: "area",
      accent: "b",
      seriesLabel: "cumulative distinct anonymised clients by first invoice year",
    },
    {
      id: "annualBilling",
      label: `AVG ${currency} / YEAR`,
      value: formatBillingAmount(metrics.averagePrimaryCurrencyPerCareerYear ?? metrics.averagePrimaryCurrencyPerSpanYear, currency),
      caption: `${currency} · ${provider.label || "entity"} career avg ${metrics.firstYear ?? ""}–${metrics.lastYear ?? ""} (${metrics.careerYears ?? metrics.spanYears ?? 0} yrs, ${metrics.yearsWithInvoices ?? 0} with invoices)`,
      points: billingPoints,
      chart: "area",
      accent: "c",
      seriesLabel: `${currency} billed per year`,
    },
  ];
  const subtitle = provider.projectScope === "bevry"
    ? `Bevry: anonymised billing related to Bevry projects across every career year since 2007 (recorded Sponsorship invoices for DocPad and Bevry). Consulting on non-Bevry projects is in the Consulting view even when issued under Bevry Pty Ltd.`
    : provider.projectScope === "non-bevry"
      ? `Consulting: anonymised billing related to non-Bevry projects across every career year since 2007 (client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry invoices issued under Bevry Pty Ltd).`
      : `balupton: all anonymised billing across every career year since 2007, combining Bevry projects and non-Bevry projects.`;
  return {
    kind: "billing",
    scope: providerId,
    name: providerLabel,
    kicker: "CONSULTING & BILLING",
    subtitle,
    descriptionLines: wrapWords(subtitle, 33),
    avatar: providerId === "balupton" ? AVATARS.balupton : null,
    monogram: providerId === "balupton" ? null : (providerLabel[0] || "B"),
    updatedLabel,
    compactSubtitle: providerLabel,
    metaRight: [`Updated ${updatedLabel}`, "bevry/billing"],
    panels,
    ariaTitle: `${providerLabel} billing statistics`,
    ariaDescription: `${formatNumber(metrics.invoices)} anonymised invoices for ${providerLabel}, ${formatNumber(metrics.clients)} anonymised clients, and an average of ${formatBillingAmount(metrics.averagePrimaryCurrencyPerCareerYear ?? metrics.averagePrimaryCurrencyPerSpanYear, currency)} per career year in ${currency}.`,
    ledgerMeta: [`Updated ${updatedLabel}`, "Source: bevry/billing (anonymised)"],
  };
}

export function buildDiscourseModel(snapshot) {
  const data = snapshot?.discourse;
  if (!data) return null;
  const updatedLabel = formatDate(data.generatedAt || snapshot.generatedAt);
  const seriesPoints = (key) => (data.series?.[key] || []).map((point) => ({ label: String(point.year), value: Math.max(0, Number(point.count) || 0) }));
  const panels = [
    {
      id: "topics",
      label: "TOPICS",
      value: formatNumber(data.metrics.topics),
      caption: "public topics · cumulative by year",
      points: seriesPoints("topics"),
      chart: "area",
      accent: "a",
      seriesLabel: "cumulative public forum topics by creation year",
    },
    {
      id: "posts",
      label: "POSTS",
      value: formatNumber(data.metrics.posts),
      caption: "in public topics · by topic year",
      points: seriesPoints("posts"),
      chart: "area",
      accent: "b",
      seriesLabel: "cumulative posts in public forum topics by topic creation year",
    },
    {
      id: "views",
      label: "VIEWS",
      value: formatNumber(data.metrics.views),
      caption: "topic views · by topic year",
      points: seriesPoints("views"),
      chart: "area",
      accent: "c",
      seriesLabel: "cumulative views on public forum topics by topic creation year",
    },
  ];
  const subtitle = "Public community activity on Bevry's Discourse forum.";
  return {
    kind: "discourse",
    scope: "community",
    name: "Discourse community",
    kicker: "DISCOURSE FORUM",
    subtitle,
    descriptionLines: wrapWords(subtitle, 33),
    avatar: null,
    monogram: "D",
    updatedLabel,
    compactSubtitle: "discourse.bevry.me",
    metaRight: [`Updated ${updatedLabel}`, "discourse.bevry.me"],
    panels,
    ariaTitle: "Discourse community statistics",
    ariaDescription: `${formatNumber(data.metrics.topics)} public topics, ${formatNumber(data.metrics.posts)} posts in public topics, and ${formatNumber(data.metrics.views)} topic views on Bevry's Discourse forum.`,
    ledgerMeta: [`Updated ${updatedLabel}`, "Source: discourse.bevry.me API"],
  };
}

export { formatMonth };
