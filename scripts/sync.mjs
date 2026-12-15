#!/usr/bin/env node
// Data sync for ecosystems-banner.
// Sources: ecosyste.ms packages, repos, and commits APIs, plus the official npm downloads API.
// Writes data/snapshot.json. No other API sources are used.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_PATH = resolve(ROOT, "data/snapshot.json");
const USER_AGENT = "ecosystems-banner/0.1 (+https://github.com/bevry-vibes/ecosystems-banner; b@lupton.cc)";
const PACKAGES_API = "https://packages.ecosyste.ms/api/v1/registries/npmjs.org";
const REPOS_API = "https://repos.ecosyste.ms/api/v1/hosts/GitHub";
const COMMITS_API = "https://commits.ecosyste.ms/api/v1/hosts/GitHub";
const NPM_DOWNLOADS_API = "https://api.npmjs.org/downloads/point";
const DOWNLOADS_START_YEAR = 2015;
const DOWNLOADS_START_DATE = "2015-01-10";
const NPM_BULK_LIMIT = 128;

export const MAINTAINERS = [
  {
    id: "bevryme",
    label: "Bevry",
    title: "Bevry npm ecosystem",
    npmUrl: "https://www.npmjs.com/~bevryme",
    sourceUrl: "https://packages.ecosyste.ms/registries/npmjs.org/maintainers/bevryme",
  },
  {
    id: "balupton",
    label: "Benjamin Lupton",
    title: "Benjamin Lupton npm ecosystem",
    npmUrl: "https://www.npmjs.com/~balupton",
    sourceUrl: "https://packages.ecosyste.ms/registries/npmjs.org/maintainers/balupton",
  },
];

export const REPO_OWNERS = [
  { login: "balupton", kind: "user" },
  { login: "bevry", kind: "org" },
  { login: "bevry-actions", kind: "org" },
  { login: "bevry-archive", kind: "org" },
  { login: "bevry-labs", kind: "org" },
  { login: "bevry-trading", kind: "org" },
  { login: "bevry-vibes", kind: "org" },
  { login: "browserstate", kind: "org" },
  { login: "chainyjs", kind: "org" },
  { login: "docpad-archive", kind: "org" },
  { login: "docpad", kind: "org" },
  { login: "elegant-talk", kind: "org" },
  { login: "farenessdev", kind: "org" },
  { login: "interconnectapp", kind: "org" },
];

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

async function fetchJson(url, options = {}) {
  const { headers = {}, retries = 4, timeoutMs = 60_000, allow404 = false } = options;
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...headers },
        signal: controller.signal,
      });
      if (allow404 && response.status === 404) return { data: null, response };
      if (response.status === 204) return { data: null, response };
      if (response.ok) {
        const text = await response.text();
        return { data: text.length ? JSON.parse(text) : null, response };
      }
      const body = await response.text().catch(() => "");
      lastError = new Error(`HTTP ${response.status} for ${url}: ${body.slice(0, 200)}`);
      const transient = response.status === 429 || response.status >= 500 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0");
      if (!transient || attempt >= retries) throw lastError;
      const retryAfter = Number(response.headers.get("retry-after") || 0);
      const waitMs = retryAfter > 0 ? retryAfter * 1000 + 250 : Math.min(30_000, 2500 * 2 ** attempt);
      console.warn(`  retry ${attempt + 1} for ${url} after HTTP ${response.status} (${(waitMs / 1000).toFixed(1)}s)`);
      await sleep(waitMs);
    } catch (error) {
      lastError = error;
      if (error?.message?.startsWith("HTTP ")) {
        if (!/^HTTP (429|5\d\d|403)/.test(error.message) || attempt >= retries) throw error;
      }
      if (attempt >= retries) break;
      await sleep(Math.min(30_000, 2500 * 2 ** attempt));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function run() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

function dateOnly(value) {
  return typeof value === "string" && value.length >= 10 ? value.slice(0, 10) : null;
}

function yearOf(value) {
  return typeof value === "string" && value.length >= 4 ? value.slice(0, 4) : null;
}

function normalizeRepositoryUrl(value) {
  if (!value) return null;
  let url = String(value).trim();
  url = url.replace(/^git\+/, "").replace(/\.git$/, "");
  const github = url.match(/github\.com[/:]([^/]+)\/([^/#?]+)/i);
  if (github) return `https://github.com/${github[1]}/${github[2]}`;
  return url;
}

function pad2(number) {
  return String(number).padStart(2, "0");
}

function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function latestCompleteMonth(now = new Date()) {
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth() + 1 - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return {
    year,
    month,
    key: `${year}-${pad2(month)}`,
    start: `${year}-${pad2(month)}-01`,
    end: `${year}-${pad2(month)}-${lastDayOfMonth(year, month)}`,
  };
}

function yearRange(year, currentYear, latestMonth) {
  const start = year === DOWNLOADS_START_YEAR ? DOWNLOADS_START_DATE : `${year}-01-01`;
  if (year === currentYear) return `${start}:${latestMonth.end}`;
  return `${start}:${year}-12-31`;
}

const unavailableNpmPackages = new Set();
let npmNextSlot = 0;

async function npmFetch(url) {
  const now = Date.now();
  const startAt = Math.max(now, npmNextSlot);
  npmNextSlot = startAt + 800;
  if (startAt > now) await sleep(startAt - now);
  return fetchJson(url, { retries: 6, timeoutMs: 90_000, allow404: true });
}

function normalizePointResponse(data, names) {
  if (data && typeof data === "object" && !Array.isArray(data) && typeof data.package === "string" && "downloads" in data) {
    if (data.downloads == null) {
      unavailableNpmPackages.add(data.package);
      return { [data.package]: 0 };
    }
    return { [data.package]: Number(data.downloads) || 0 };
  }
  const values = {};
  for (const name of names) {
    const entry = data && typeof data === "object" ? data[name] : null;
    if (!entry || entry.downloads == null) {
      if (!entry) unavailableNpmPackages.add(name);
      values[name] = 0;
    } else {
      values[name] = Number(entry.downloads) || 0;
    }
  }
  return values;
}

export async function fetchNpmPoint(range, packageNames) {
  const unscoped = packageNames.filter((name) => !name.startsWith("@"));
  const scoped = packageNames.filter((name) => name.startsWith("@"));
  const result = {};
  const chunks = [];
  for (let index = 0; index < unscoped.length; index += NPM_BULK_LIMIT) {
    chunks.push(unscoped.slice(index, index + NPM_BULK_LIMIT));
  }
  const bulkResults = await mapLimit(chunks, 2, async (chunk) => {
    const path = chunk.map(encodeURIComponent).join(",");
    const { data } = await npmFetch(`${NPM_DOWNLOADS_API}/${range}/${path}`);
    return normalizePointResponse(data, chunk);
  });
  for (const values of bulkResults) Object.assign(result, values);
  const scopedResults = await mapLimit(scoped, 2, async (name) => {
    const { data } = await npmFetch(`${NPM_DOWNLOADS_API}/${range}/${encodeURIComponent(name)}`);
    return normalizePointResponse(data, [name]);
  });
  for (const values of scopedResults) Object.assign(result, values);
  return result;
}

export async function syncMaintainerPackages(maintainer) {
  console.log(`packages: ${maintainer.id}`);
  const base = `${PACKAGES_API}/maintainers/${maintainer.id}`;
  const { data: meta } = await fetchJson(base);
  const packages = [];
  let pages = 0;
  for (let page = 1; ; page += 1) {
    const { data } = await fetchJson(`${base}/packages?per_page=100&page=${page}&order=desc&sort=downloads`);
    if (!Array.isArray(data) || data.length === 0) break;
    pages += 1;
    for (const pkg of data) {
      packages.push({
        name: pkg.name,
        downloads: Number(pkg.downloads) || 0,
        downloadsPeriod: pkg.downloads_period || "last-month",
        firstRelease: dateOnly(pkg.first_release_published_at),
        latestRelease: dateOnly(pkg.latest_release_published_at),
        versions: Number(pkg.versions_count) || 0,
        dependentRepos: Number(pkg.dependent_repos_count) || 0,
        dependentPackages: Number(pkg.dependent_packages_count) || 0,
        repository: normalizeRepositoryUrl(pkg.repository_url),
      });
    }
    if (data.length < 100) break;
  }
  if (meta?.packages_count != null && packages.length !== meta.packages_count) {
    throw new Error(`${maintainer.id}: expected ${meta.packages_count} packages, received ${packages.length}`);
  }
  packages.sort((a, b) => b.downloads - a.downloads || a.name.localeCompare(b.name));
  return {
    login: maintainer.id,
    label: maintainer.label,
    title: maintainer.title,
    npmUrl: maintainer.npmUrl,
    sourceUrl: maintainer.sourceUrl,
    packagesCount: packages.length,
    ecosystemsTotalDownloads: Number(meta?.total_downloads) || packages.reduce((sum, pkg) => sum + pkg.downloads, 0),
    ecosystemsLastMonthDownloads: packages.reduce((sum, pkg) => sum + pkg.downloads, 0),
    pages,
    packages,
  };
}

function buildPackageCountSeries(packages, currentYear) {
  const counts = new Map();
  let earliest = null;
  for (const pkg of packages) {
    const year = yearOf(pkg.firstRelease);
    if (!year) continue;
    counts.set(year, (counts.get(year) || 0) + 1);
    if (!earliest || year < earliest) earliest = year;
  }
  if (!earliest) return [];
  const series = [];
  let total = 0;
  for (let year = Number(earliest); year <= currentYear; year += 1) {
    const key = String(year);
    total += counts.get(key) || 0;
    series.push({ year: key, count: total });
  }
  return series;
}

export async function syncDownloadHistory(maintainerPackages, now = new Date(), options = {}) {
  const { previous = null, full = false } = options;
  const latestMonth = latestCompleteMonth(now);
  const currentYear = now.getUTCFullYear();
  const nameSets = Object.fromEntries(Object.entries(maintainerPackages).map(([id, data]) => [id, new Set(data.packages.map((pkg) => pkg.name))]));
  const firstReleaseYear = new Map();
  for (const data of Object.values(maintainerPackages)) {
    for (const pkg of data.packages) {
      const year = Number(yearOf(pkg.firstRelease)) || DOWNLOADS_START_YEAR;
      const existing = firstReleaseYear.get(pkg.name);
      if (!existing || year < existing) firstReleaseYear.set(pkg.name, year);
    }
  }
  const allNames = [...new Set(Object.values(nameSets).flatMap((set) => [...set]))].sort();
  const scopedNames = allNames.filter((name) => name.startsWith("@"));
  const unscopedNames = allNames.filter((name) => !name.startsWith("@"));

  const reusable = {};
  for (const [id, set] of Object.entries(nameSets)) {
    const prev = previous?.npm?.[id];
    const samePackages = prev?.packages && prev.packages.length === set.size && prev.packages.every((pkg) => set.has(pkg.name));
    const prevYears = new Map((prev?.annualDownloads || []).map((entry) => [entry.year, entry]));
    reusable[id] = full || !samePackages ? new Map() : new Map([...prevYears].filter(([, entry]) => entry.months === 12));
  }

  const yearsToFetch = [];
  for (let year = DOWNLOADS_START_YEAR; year <= currentYear; year += 1) {
    const yearKey = String(year);
    const needsFetch = Object.entries(nameSets).some(([id]) => !reusable[id].has(yearKey));
    if (needsFetch) yearsToFetch.push(year);
  }
  console.log(`downloads: ${allNames.length} unique packages (${scopedNames.length} scoped); fetching ${yearsToFetch.length ? yearsToFetch.join(", ") : "no years"}`);

  const annualByMaintainer = Object.fromEntries(Object.keys(nameSets).map((id) => [id, new Map()]));
  for (const [id, reusableYears] of Object.entries(reusable)) {
    for (const [year, entry] of reusableYears) annualByMaintainer[id].set(year, { ...entry });
  }
  for (const year of yearsToFetch) {
    const yearKey = String(year);
    const range = yearRange(year, currentYear, latestMonth);
    const activeScoped = scopedNames.filter((name) => (firstReleaseYear.get(name) || DOWNLOADS_START_YEAR) <= year);
    const queried = [...unscopedNames, ...activeScoped];
    const totals = await fetchNpmPoint(range, queried);
    const months = year === currentYear ? latestMonth.month : 12;
    for (const [id, set] of Object.entries(nameSets)) {
      let downloads = 0;
      for (const name of set) downloads += totals[name] || 0;
      annualByMaintainer[id].set(yearKey, {
        year: yearKey,
        downloads,
        months,
        monthlyAverage: Math.round(downloads / Math.max(1, months)),
      });
    }
    console.log(`  npm downloads ${range} (${queried.length} packages, ${activeScoped.length} scoped)`);
  }

  const results = {};
  for (const [id, set] of Object.entries(nameSets)) {
    const annual = [];
    for (let year = DOWNLOADS_START_YEAR; year <= currentYear; year += 1) {
      annual.push(annualByMaintainer[id].get(String(year)));
    }
    let cumulative = 0;
    const allTimeSeries = annual.map((entry) => {
      cumulative += entry ? entry.downloads : 0;
      return { year: entry?.year || "", downloads: cumulative };
    });
    const monthlyDownloads = maintainerPackages[id].ecosystemsLastMonthDownloads;
    results[id] = {
      monthlyDownloads,
      monthlyDownloadsPeriod: "last-month",
      monthlyDownloadsSource: "ecosyste.ms packages API (sum of package downloads, downloads_period last-month)",
      downloadsSource: "npm downloads API (api.npmjs.org/downloads/point)",
      downloadsRecordedSince: DOWNLOADS_START_DATE,
      downloadsThrough: latestMonth.end,
      latestMonth: latestMonth.key,
      allTimeDownloads: cumulative,
      annualDownloads: annual,
      series: {
        monthlyDownloads: annual.filter(Boolean).map((entry) => ({ year: entry.year, downloads: entry.monthlyAverage })),
        allTimeDownloads: allTimeSeries,
      },
    };
  }
  return results;
}

export async function listOwnerRepositories(owner) {
  const repositories = [];
  for (let page = 1; ; page += 1) {
    const { data } = await fetchJson(`${REPOS_API}/owners/${owner.login}/repositories?per_page=100&page=${page}`, { allow404: true });
    if (data == null) {
      if (page === 1) return null;
      break;
    }
    if (!Array.isArray(data) || data.length === 0) break;
    repositories.push(...data);
    if (data.length < 100) break;
  }
  return repositories;
}

function isBotCommitter(committer) {
  const login = String(committer?.login || "");
  const name = String(committer?.name || "");
  const email = String(committer?.email || "");
  return /\[bot\]$/i.test(login) || /\[bot\]$/i.test(name) || /\[bot\]/i.test(email) || /^(dependabot|renovate|greenkeeper)(\[bot\])?$/i.test(login);
}

function committerKey(committer) {
  const login = String(committer?.login || "").trim().toLowerCase();
  if (login) return `login:${login}`;
  const email = String(committer?.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  return `name:${String(committer?.name || "").trim().toLowerCase()}`;
}

const repoMetaCache = new Map();
const commitsDetailCache = new Map();

export async function syncRepositoryDetails(repo) {
  if (commitsDetailCache.has(repo.full_name)) return commitsDetailCache.get(repo.full_name);
  const { data } = await fetchJson(`${COMMITS_API}/repositories/${encodeURIComponent(repo.full_name)}`, { allow404: true });
  let result;
  if (data && data.full_name) {
    const humans = new Set();
    for (const committer of data.committers || []) {
      if (!isBotCommitter(committer)) humans.add(committerKey(committer));
    }
    const totalCommits = Number(data.total_commits) || 0;
    const botCommits = Number(data.total_bot_commits) || 0;
    result = {
      hasCommitData: true,
      contributorKeys: humans,
      contributors: humans.size,
      commits: Math.max(0, totalCommits - botCommits),
      totalCommits,
    };
  } else {
    const stats = repo.commit_stats;
    if (stats && (stats.total_committers != null || stats.total_commits != null)) {
      result = {
        hasCommitData: true,
        contributorKeys: null,
        contributors: Number(stats.total_committers) || 0,
        commits: Number(stats.total_commits) || 0,
        totalCommits: Number(stats.total_commits) || 0,
        fromRepoStats: true,
      };
    } else {
      result = { hasCommitData: false, contributorKeys: new Set(), contributors: 0, commits: 0, totalCommits: 0 };
    }
  }
  commitsDetailCache.set(repo.full_name, result);
  return result;
}

function repoOwnerLogin(repo) {
  if (repo._owner) return repo._owner;
  if (typeof repo.owner === "string") return repo.owner;
  if (repo.owner && typeof repo.owner === "object" && repo.owner.login) return repo.owner.login;
  return String(repo.full_name || "").split("/")[0];
}

function toRepoStat(repo, details) {
  const createdAt = dateOnly(repo.created_at);
  return {
    fullName: repo.full_name,
    owner: repoOwnerLogin(repo),
    createdAt,
    createdYear: yearOf(createdAt),
    archived: Boolean(repo.archived),
    fork: Boolean(repo.fork),
    language: repo.language || null,
    stars: Number(repo.stargazers_count) || 0,
    forks: Number(repo.forks_count) || 0,
    ...details,
  };
}

function aggregateRepoStats(stats, options) {
  const { now, ownerMeta = null, label, title, extraMetrics = {}, unavailableOwners = [] } = options;
  const currentYear = now.getUTCFullYear();
  const ownerAggregates = new Map();
  if (ownerMeta) {
    for (const [login, meta] of ownerMeta) {
      ownerAggregates.set(login, {
        login,
        kind: meta.kind,
        available: meta.available,
        publicRepositories: meta.publicRepositories || 0,
        repositories: 0,
        forks: meta.forks || 0,
        archived: 0,
        stars: 0,
        contributors: 0,
        commits: 0,
        contributorKeys: new Set(),
      });
    }
  }
  const globalContributors = new Set();
  const contributorEarliestYear = new Map();
  let fallbackContributors = 0;
  const missingContributorRepos = [];
  let starsTotal = 0;
  let commitsTotal = 0;
  let archivedCount = 0;
  for (const stat of stats) {
    if (!ownerAggregates.has(stat.owner)) {
      const known = REPO_OWNERS.find((owner) => owner.login === stat.owner);
      ownerAggregates.set(stat.owner, {
        login: stat.owner,
        kind: known?.kind || "org",
        available: true,
        repositories: 0,
        forks: 0,
        archived: 0,
        stars: 0,
        contributors: 0,
        commits: 0,
        contributorKeys: new Set(),
      });
    }
    const owner = ownerAggregates.get(stat.owner);
    owner.repositories += 1;
    owner.stars += stat.stars;
    owner.commits += stat.commits;
    if (stat.archived) owner.archived += 1;
    if (stat.hasCommitData) {
      if (stat.contributorKeys) {
        for (const key of stat.contributorKeys) {
          owner.contributorKeys.add(key);
          globalContributors.add(key);
        }
      } else {
        owner.contributorsFallback = (owner.contributorsFallback || 0) + stat.contributors;
      }
    } else {
      missingContributorRepos.push(stat.fullName);
    }
    if (stat.createdYear) {
      if (stat.contributorKeys) {
        for (const key of stat.contributorKeys) {
          const existing = contributorEarliestYear.get(key);
          if (!existing || stat.createdYear < existing) contributorEarliestYear.set(key, stat.createdYear);
        }
      } else if (stat.contributors > 0) {
        fallbackContributors += stat.contributors;
      }
    }
    starsTotal += stat.stars;
    commitsTotal += stat.commits;
    if (stat.archived) archivedCount += 1;
  }

  const owners = [...ownerAggregates.values()].map((aggregate) => ({
    login: aggregate.login,
    kind: aggregate.kind,
    available: aggregate.available,
    ...(ownerMeta ? { publicRepositories: aggregate.publicRepositories } : {}),
    repositories: aggregate.repositories,
    forks: aggregate.forks,
    archived: aggregate.archived,
    stars: aggregate.stars,
    contributors: aggregate.contributorKeys.size + (aggregate.contributorsFallback || 0),
    commits: aggregate.commits,
  }));
  owners.sort((a, b) => b.stars - a.stars || b.repositories - a.repositories || a.login.localeCompare(b.login));

  const yearsWithRepos = stats.map((stat) => stat.createdYear).filter(Boolean).sort();
  const firstRepoYear = yearsWithRepos.length ? Number(yearsWithRepos[0]) : currentYear;
  const repoCountByYear = new Map();
  const starsByYear = new Map();
  for (const stat of stats) {
    if (!stat.createdYear) continue;
    repoCountByYear.set(stat.createdYear, (repoCountByYear.get(stat.createdYear) || 0) + 1);
    starsByYear.set(stat.createdYear, (starsByYear.get(stat.createdYear) || 0) + stat.stars);
  }
  const contributorCohortByYear = new Map();
  for (const year of contributorEarliestYear.values()) {
    contributorCohortByYear.set(year, (contributorCohortByYear.get(year) || 0) + 1);
  }
  const repositorySeries = [];
  const starSeries = [];
  const contributorSeries = [];
  let repoCumulative = 0;
  let starCumulative = 0;
  let contributorCumulative = 0;
  for (let year = firstRepoYear; year <= currentYear; year += 1) {
    const key = String(year);
    const repoAdded = repoCountByYear.get(key) || 0;
    const starAdded = starsByYear.get(key) || 0;
    const contributorAdded = contributorCohortByYear.get(key) || 0;
    repoCumulative += repoAdded;
    starCumulative += starAdded;
    contributorCumulative += contributorAdded;
    repositorySeries.push({ year: key, count: repoCumulative, added: repoAdded });
    starSeries.push({ year: key, stars: starCumulative, added: starAdded, repositories: repoAdded });
    contributorSeries.push({ year: key, contributors: contributorCumulative, added: contributorAdded });
  }

  const totalContributors = globalContributors.size + fallbackContributors;
  const topRepositories = [...stats]
    .sort((a, b) => b.stars - a.stars || b.contributors - a.contributors || a.fullName.localeCompare(b.fullName))
    .slice(0, 10)
    .map((repo) => ({
      fullName: repo.fullName,
      owner: repo.owner,
      stars: repo.stars,
      forks: repo.forks,
      contributors: repo.contributors,
      commits: repo.commits,
      createdAt: repo.createdAt,
      archived: repo.archived,
      language: repo.language,
    }));

  return {
    label,
    title,
    metrics: {
      repositories: stats.length,
      stars: starsTotal,
      contributors: totalContributors,
      commits: commitsTotal,
      archived: archivedCount,
      owners: owners.length,
      availableOwners: owners.filter((owner) => owner.available).length,
      repositoriesWithContributorData: stats.length - missingContributorRepos.length,
      ...extraMetrics,
    },
    unavailableOwners,
    repositoriesMissingCommitData: missingContributorRepos,
    owners,
    topRepositories,
    series: {
      repositories: repositorySeries,
      stars: starSeries,
      contributors: contributorSeries,
    },
  };
}

export async function syncBaluptonContributions(now = new Date(), existingStatsByRepo = new Map()) {
  const login = "balupton";
  const perPage = 500;
  const committerRepositories = [];
  let committer = null;
  for (let page = 1; ; page += 1) {
    const { data } = await fetchJson(`${COMMITS_API}/committers/${login}?per_page=${perPage}&page=${page}`, { allow404: true });
    if (!data) throw new Error("commits.ecosyste.ms committer lookup failed for balupton");
    committer = data;
    const rows = Array.isArray(data.repositories) ? data.repositories : [];
    committerRepositories.push(...rows);
    if (rows.length < perPage || committerRepositories.length >= (Number(data.repositories_count) || 0)) break;
  }
  const commitCounts = new Map();
  for (const row of committerRepositories) {
    if (!row?.full_name) continue;
    const count = Number(row.commit_count) || 0;
    commitCounts.set(row.full_name, Math.max(commitCounts.get(row.full_name) || 0, count));
  }
  const contributed = [...commitCounts.keys()].sort();
  console.log(`contributions: ${contributed.length} unique repositories for @${login} (${commitCounts.size} deduped)`);

  const missingMeta = contributed.filter((fullName) => !repoMetaCache.has(fullName));
  let metaProcessed = 0;
  await mapLimit(missingMeta, 6, async (fullName) => {
    const { data } = await fetchJson(`${REPOS_API}/repositories/${encodeURIComponent(fullName)}`, { allow404: true });
    metaProcessed += 1;
    if (metaProcessed % 100 === 0 || metaProcessed === missingMeta.length) {
      console.log(`  contribution metadata ${metaProcessed}/${missingMeta.length}`);
    }
    if (data && data.full_name) {
      repoMetaCache.set(fullName, { ...data, _owner: repoOwnerLogin(data) });
    }
    return null;
  });

  const matchedRepos = [];
  const unavailableRepositories = [];
  for (const fullName of contributed) {
    const repo = repoMetaCache.get(fullName);
    if (repo) matchedRepos.push(repo);
    else unavailableRepositories.push(fullName);
  }
  console.log(`  matched ${matchedRepos.length}/${contributed.length} repositories on repos.ecosyste.ms; unavailable ${unavailableRepositories.length}`);

  const missingStats = matchedRepos.filter((repo) => !existingStatsByRepo.has(repo.full_name));
  const fetchedStatsByRepo = new Map();
  let statsProcessed = 0;
  await mapLimit(missingStats, 6, async (repo) => {
    const details = await syncRepositoryDetails(repo);
    fetchedStatsByRepo.set(repo.full_name, toRepoStat(repo, details));
    statsProcessed += 1;
    if (statsProcessed % 100 === 0 || statsProcessed === missingStats.length) {
      console.log(`  contribution commit details ${statsProcessed}/${missingStats.length}`);
    }
    return null;
  });

  const stats = matchedRepos
    .map((repo) => existingStatsByRepo.get(repo.full_name) || fetchedStatsByRepo.get(repo.full_name))
    .filter(Boolean);
  const baluptonCommits = [...commitCounts.values()].reduce((sum, count) => sum + count, 0);
  return {
    ...aggregateRepoStats(stats, {
      now,
      label: "balupton contributions",
      title: "balupton contributions",
      extraMetrics: {
        contributedRepositories: contributed.length,
        unavailableRepositories: unavailableRepositories.length,
        baluptonCommits,
        committerUpdatedAt: committer?.updated_at || null,
      },
    }),
    unavailableRepositories,
  };
}

export async function syncRepositories(now = new Date()) {
  console.log(`repositories: ${REPO_OWNERS.length} owners`);
  const ownerRepos = await mapLimit(REPO_OWNERS, 4, async (owner) => {
    const repos = await listOwnerRepositories(owner);
    console.log(`  repos ${owner.login}: ${repos == null ? "unavailable on ecosyste.ms" : repos.length}`);
    return { owner, repos };
  });

  for (const { owner, repos } of ownerRepos) {
    for (const repo of repos || []) repoMetaCache.set(repo.full_name, { ...repo, _owner: owner.login });
  }
  const unavailableOwners = ownerRepos.filter(({ repos }) => repos == null).map(({ owner }) => owner.login);
  const allRepos = ownerRepos.flatMap(({ owner, repos }) => (repos || []).map((repo) => ({ ...repo, _owner: owner.login })));
  const sourceRepos = allRepos.filter((repo) => !repo.fork);

  let processed = 0;
  const statsByRepo = new Map();
  await mapLimit(sourceRepos, 5, async (repo) => {
    const details = await syncRepositoryDetails(repo);
    statsByRepo.set(repo.full_name, toRepoStat(repo, details));
    processed += 1;
    if (processed % 50 === 0 || processed === sourceRepos.length) {
      console.log(`  details ${processed}/${sourceRepos.length} (${repo.full_name})`);
    }
    return null;
  });
  const sourceStats = sourceRepos.map((repo) => statsByRepo.get(repo.full_name)).filter(Boolean);

  const ownerMeta = new Map(
    ownerRepos.map(({ owner, repos }) => [
      owner.login,
      {
        kind: owner.kind,
        available: repos != null,
        publicRepositories: repos ? repos.length : 0,
        forks: repos ? repos.filter((repo) => repo.fork).length : 0,
      },
    ]),
  );

  const owned = aggregateRepoStats(sourceStats, {
    now,
    ownerMeta,
    label: "Owned repositories",
    title: "Owned GitHub ecosystem",
    unavailableOwners,
    extraMetrics: {
      forksExcluded: allRepos.length - sourceRepos.length,
      publicRepositories: allRepos.length,
    },
  });

  const orgOwners = REPO_OWNERS.filter((owner) => owner.kind === "org");
  const orgOwnerLogins = new Set(orgOwners.map((owner) => owner.login));
  const orgOwnerRepos = ownerRepos.filter(({ owner }) => orgOwnerLogins.has(owner.login));
  const orgAllRepos = allRepos.filter((repo) => orgOwnerLogins.has(repo._owner));
  const orgSourceRepos = orgAllRepos.filter((repo) => !repo.fork);
  const orgUnavailableOwners = unavailableOwners.filter((login) => orgOwnerLogins.has(login));
  const bevryCreations = aggregateRepoStats(
    sourceStats.filter((stat) => orgOwnerLogins.has(stat.owner)),
    {
      now,
      ownerMeta: new Map(orgOwners.map((owner) => [owner.login, ownerMeta.get(owner.login)])),
      label: "Bevry creations",
      title: "Bevry creations",
      unavailableOwners: orgUnavailableOwners,
      extraMetrics: {
        forksExcluded: orgAllRepos.length - orgSourceRepos.length,
        publicRepositories: orgAllRepos.length,
      },
    },
  );

  const baluptonContributions = await syncBaluptonContributions(now, statsByRepo);

  return {
    owned,
    "bevry-creations": bevryCreations,
    "balupton-contributions": baluptonContributions,
  };
}

export async function buildSnapshot(now = new Date(), options = {}) {
  const maintainerPackages = {};
  for (const maintainer of MAINTAINERS) {
    maintainerPackages[maintainer.id] = await syncMaintainerPackages(maintainer);
  }
  const downloads = await syncDownloadHistory(maintainerPackages, now, options);
  const npm = {};
  const currentYear = now.getUTCFullYear();
  for (const [id, data] of Object.entries(maintainerPackages)) {
    npm[id] = {
      ...data,
      ...downloads[id],
      series: {
        packages: buildPackageCountSeries(data.packages, currentYear),
        ...downloads[id].series,
      },
    };
  }
  const repos = await syncRepositories(now);
  const latestMonth = latestCompleteMonth(now);
  return {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    downloadsRecordedSince: DOWNLOADS_START_DATE,
    downloadsThrough: latestMonth.end,
    latestMonth: latestMonth.key,
    unavailableNpmPackages: [...unavailableNpmPackages].sort(),
    sources: [
      {
        id: "packages.ecosyste.ms",
        url: "https://packages.ecosyste.ms",
        note: "npm maintainer package lists, package metadata, release dates, and last-month downloads",
      },
      {
        id: "repos.ecosyste.ms",
        url: "https://repos.ecosyste.ms",
        note: "public repositories, creation dates, and stars for owned accounts and contributed repositories",
      },
      {
        id: "commits.ecosyste.ms",
        url: "https://commits.ecosyste.ms",
        note: "commits, human committers, committer repository lists, and bot commit counts per repository",
      },
      {
        id: "npm",
        url: "https://api.npmjs.org/downloads/point",
        note: "official npm download totals for every package and year from 2015-01-10 to the latest complete month",
      },
    ],
    owners: REPO_OWNERS,
    npm,
    repos,
  };
}

async function main() {
  const started = Date.now();
  const full = process.argv.includes("--full");
  let previous = null;
  try {
    previous = JSON.parse(await readFile(SNAPSHOT_PATH, "utf8"));
  } catch {
    previous = null;
  }
  const snapshot = await buildSnapshot(new Date(), { previous, full });
  await mkdir(dirname(SNAPSHOT_PATH), { recursive: true });
  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  await writeFile(SNAPSHOT_PATH, json);
  console.log(`snapshot written: ${SNAPSHOT_PATH} (${(Buffer.byteLength(json) / 1024).toFixed(1)} KiB) in ${((Date.now() - started) / 1000).toFixed(0)}s`);
  for (const [id, data] of Object.entries(snapshot.npm)) {
    console.log(`  npm/${id}: packages=${data.packagesCount} monthly(last-month)=${data.monthlyDownloads} allTime(through ${data.downloadsThrough})=${data.allTimeDownloads}`);
  }
  for (const [id, repo] of Object.entries(snapshot.repos)) {
    console.log(`  repos/${id}: repositories=${repo.metrics.repositories} stars=${repo.metrics.stars} contributors=${repo.metrics.contributors} commits=${repo.metrics.commits} missingCommitData=${repo.repositoriesMissingCommitData.length} unavailableOwners=${repo.unavailableOwners.join(",")}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
