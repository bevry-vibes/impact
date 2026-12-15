#!/usr/bin/env node
// Data sync for ecosystems-banner.
// Sources: ecosyste.ms packages, repos, and commits APIs, plus the official npm downloads API.
// Writes data/snapshot.json. No other API sources are used.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_PATH = resolve(ROOT, "data/snapshot.json");
const USER_AGENT = "ecosystems-banner/0.1 (+https://github.com/bevry-vibes/ecosystems-banner; b@lupton.cc)";
const PACKAGES_API = "https://packages.ecosyste.ms/api/v1/registries/npmjs.org";
const REPOS_API = "https://repos.ecosyste.ms/api/v1/hosts/GitHub";
const COMMITS_API = "https://commits.ecosyste.ms/api/v1/hosts/GitHub";
const ISSUES_API = "https://issues.ecosyste.ms/api/v1/hosts/GitHub";
const GITHUB_API = "https://api.github.com";
const NPM_DOWNLOADS_API = "https://api.npmjs.org/downloads/point";
const CACHE_DIR = resolve(ROOT, ".cache/sync");
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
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
  const { headers = {}, retries = 4, timeoutMs = 60_000, allow404 = false, method = "GET", body = null } = options;
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method,
        headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...headers },
        body,
        signal: controller.signal,
      });
      if (allow404 && response.status === 404) return { data: null, response };
      if (response.status === 204) return { data: null, response };
      if (response.ok) {
        const text = await response.text();
        return { data: text.length ? JSON.parse(text) : null, response };
      }
      const errorBody = await response.text().catch(() => "");
      lastError = new Error(`HTTP ${response.status} for ${url}: ${errorBody.slice(0, 200)}`);
      const transient = response.status === 429 || response.status >= 500 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0");
      if (!transient || attempt >= retries) throw lastError;
      const retryAfter = Number(response.headers.get("retry-after") || 0);
      const remaining = response.headers.get("x-ratelimit-remaining");
      const resetAt = Number(response.headers.get("x-ratelimit-reset") || 0) * 1000;
      let waitMs;
      if (retryAfter > 0) waitMs = retryAfter * 1000 + 250;
      else if (response.status === 403 && remaining === "0" && resetAt > Date.now()) waitMs = Math.min(15 * 60_000, resetAt - Date.now() + 1500);
      else waitMs = Math.min(30_000, 2500 * 2 ** attempt);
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

let cacheRefresh = false;
const cacheMemory = new Map();
const cacheInFlight = new Map();
const githubFallbacks = { ownerLists: [], repositoryMetadata: 0, commitDetails: 0, issuesRepositories: 0 };

function cacheFile(key) {
  const hash = createHash("sha256").update(key).digest("hex");
  return resolve(CACHE_DIR, `${hash}.json`);
}

async function readCacheEntry(key, ttlMs) {
  if (cacheRefresh) return null;
  const memory = cacheMemory.get(key);
  if (memory && Date.now() - memory.fetchedAt <= ttlMs) return memory;
  try {
    const entry = JSON.parse(await readFile(cacheFile(key), "utf8"));
    if (entry && typeof entry.fetchedAt === "number" && Date.now() - entry.fetchedAt <= ttlMs) {
      cacheMemory.set(key, entry);
      return entry;
    }
  } catch {
    return null;
  }
  return null;
}

async function writeCacheEntry(key, entry) {
  cacheMemory.set(key, entry);
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cacheFile(key), JSON.stringify(entry));
  } catch (error) {
    console.warn(`cache write failed for ${key}: ${error?.message || error}`);
  }
}

// Disk-backed GET cache with TTL, shared across runs by the Actions cache.
async function cachedFetch(url, options = {}) {
  const { cacheTtlMs = 6 * HOUR_MS, cacheKey = url, ...fetchOptions } = options;
  const cached = await readCacheEntry(cacheKey, cacheTtlMs);
  if (cached) return { data: cached.data, response: { status: cached.status }, cached: true };
  if (cacheInFlight.has(cacheKey)) return cacheInFlight.get(cacheKey);
  const promise = (async () => {
    const result = await fetchJson(url, fetchOptions);
    await writeCacheEntry(cacheKey, {
      key: cacheKey,
      url,
      fetchedAt: Date.now(),
      status: result.response.status,
      data: result.data,
    });
    return { data: result.data, response: result.response, cached: false };
  })();
  cacheInFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    cacheInFlight.delete(cacheKey);
  }
}

function githubHeaders(extra = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("GITHUB_TOKEN is missing for the GitHub API fallback. Run: export GITHUB_TOKEN=\$(gh auth token)");
  }
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    ...extra,
  };
}

async function githubFetch(path, options = {}) {
  const { cacheTtlMs = 12 * HOUR_MS, extraHeaders = {}, allow404 = true, retries = 5, timeoutMs = 60_000 } = options;
  const url = `${GITHUB_API}${path}`;
  return cachedFetch(url, {
    headers: githubHeaders(extraHeaders),
    allow404,
    retries,
    timeoutMs,
    cacheTtlMs,
    cacheKey: `github:${path}`,
  });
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

export async function listGithubOwnerRepositories(owner) {
  const path = owner.kind === "org" ? `/orgs/${owner.login}/repos?per_page=100&type=public` : `/users/${owner.login}/repos?per_page=100&type=owner`;
  const repositories = [];
  for (let page = 1; ; page += 1) {
    const { data } = await githubFetch(`${path}&page=${page}`, { cacheTtlMs: DAY_MS });
    if (!Array.isArray(data) || data.length === 0) break;
    for (const repo of data) repositories.push({ ...repo, _owner: owner.login, _fallback: "github" });
    if (data.length < 100) break;
  }
  return repositories;
}

export async function listOwnerRepositories(owner) {
  const repositories = [];
  for (let page = 1; ; page += 1) {
    const { data } = await cachedFetch(`${REPOS_API}/owners/${owner.login}/repositories?per_page=100&page=${page}`, {
      allow404: true,
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: `ecosystems:owner-repos:${owner.login}:${page}`,
    });
    if (data == null) {
      if (page === 1) {
        console.log(`  fallback github repositories for ${owner.login}`);
        githubFallbacks.ownerLists.push(owner.login);
        return listGithubOwnerRepositories(owner);
      }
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
  const type = String(committer?.type || "");
  return type.toLowerCase() === "bot" || /\[bot\]$/i.test(login) || /\[bot\]$/i.test(name) || /\[bot\]/i.test(email) || /^(dependabot|renovate|greenkeeper)(\[bot\])?$/i.test(login);
}

function committerKey(committer) {
  const login = String(committer?.login || "").trim().toLowerCase();
  if (login) return `login:${login}`;
  const email = String(committer?.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  return `name:${String(committer?.name || "").trim().toLowerCase()}`;
}

async function githubRepositoryDetails(repo) {
  const humans = new Set();
  let humanCommits = 0;
  let totalCommits = 0;
  let hasRows = false;
  for (let page = 1; ; page += 1) {
    const { data, response } = await githubFetch(`/repos/${repo.full_name}/contributors?per_page=100&anon=0&page=${page}`, { cacheTtlMs: DAY_MS });
    if (response.status === 404) return null;
    if (response.status === 204 || !Array.isArray(data) || data.length === 0) break;
    hasRows = true;
    for (const contributor of data) {
      const contributions = Number(contributor.contributions) || 0;
      totalCommits += contributions;
      if (!isBotCommitter(contributor)) {
        humans.add(committerKey(contributor));
        humanCommits += contributions;
      }
    }
    if (data.length < 100) break;
  }
  if (!hasRows) {
    return { hasCommitData: true, contributorKeys: humans, contributors: 0, commits: 0, totalCommits: 0, githubFallback: true };
  }
  return {
    hasCommitData: true,
    contributorKeys: humans,
    contributors: humans.size,
    commits: humanCommits,
    totalCommits,
    githubFallback: true,
  };
}

const repoMetaCache = new Map();
const commitsDetailCache = new Map();

export async function syncRepositoryDetails(repo) {
  if (commitsDetailCache.has(repo.full_name)) return commitsDetailCache.get(repo.full_name);
  const { data } = await cachedFetch(`${COMMITS_API}/repositories/${encodeURIComponent(repo.full_name)}`, {
    allow404: true,
    cacheTtlMs: 6 * HOUR_MS,
    cacheKey: `ecosystems:commits-repo:${repo.full_name}`,
  });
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
    let githubDetails = null;
    try {
      githubDetails = await githubRepositoryDetails(repo);
    } catch (error) {
      console.warn(`  github contributor fallback failed for ${repo.full_name}: ${error?.message || error}`);
    }
    if (githubDetails) {
      githubFallbacks.commitDetails += 1;
      result = githubDetails;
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

async function githubCommitCountForYear(year, now) {
  const query = `author:balupton author-date:${year}-01-01..${year}-12-31 is:public`;
  const path = `/search/commits?q=${encodeURIComponent(query)}&per_page=1`;
  const ttlMs = year === now.getUTCFullYear() ? 12 * HOUR_MS : 30 * DAY_MS;
  const { data, cached } = await githubFetch(path, { cacheTtlMs: ttlMs });
  if (!cached) await sleep(350);
  return Number(data?.total_count) || 0;
}

async function syncGithubCommitYears(now = new Date()) {
  const currentYear = now.getUTCFullYear();
  const yearly = [];
  for (let year = 2008; year <= currentYear; year += 1) {
    yearly.push({ year: String(year), commits: await githubCommitCountForYear(year, now) });
  }
  const firstWithCommits = yearly.findIndex((entry) => entry.commits > 0);
  const trimmed = firstWithCommits >= 0 ? yearly.slice(firstWithCommits) : [{ year: String(currentYear), commits: 0 }];
  let cumulative = 0;
  const series = trimmed.map((entry) => {
    cumulative += entry.commits;
    return { year: entry.year, added: entry.commits, count: cumulative };
  });
  console.log(`  github commits by @balupton: ${cumulative} (${trimmed[0].year}-${currentYear})`);
  return { annual: trimmed, commitsByBalupton: cumulative, series };
}

async function fetchGithubAuthoredIssues(fullName) {
  const years = [];
  for (let page = 1; ; page += 1) {
    const path = `/repos/${fullName}/issues?creator=balupton&state=all&per_page=100&page=${page}`;
    const { data, response } = await githubFetch(path, { cacheTtlMs: DAY_MS });
    if (response.status === 404 || !Array.isArray(data) || data.length === 0) break;
    for (const item of data) {
      if (item.pull_request) continue;
      if (String(item.user?.login || "").toLowerCase() !== "balupton") continue;
      const year = yearOf(String(item.created_at || ""));
      if (year) years.push(year);
    }
    if (data.length < 100 || page >= 20) break;
  }
  return years;
}

async function syncGithubIssueYears(repos, aliasToCanonical, now = new Date()) {
  const { data: author } = await cachedFetch(`${ISSUES_API}/authors/balupton`, {
    allow404: true,
    cacheTtlMs: 6 * HOUR_MS,
    cacheKey: "ecosystems:issues-author:balupton",
  });
  const canonicalSet = new Set(repos.map((repo) => repo.full_name));
  let candidateRepos;
  if (author && Array.isArray(author.issue_repos)) {
    const set = new Set();
    for (const row of author.issue_repos) {
      const canonical = aliasToCanonical.get(row.repository) || (canonicalSet.has(row.repository) ? row.repository : null);
      if (canonical) set.add(canonical);
    }
    candidateRepos = [...set].sort();
  } else {
    candidateRepos = [...canonicalSet].sort();
  }
  console.log(`  github issues by @balupton in contributed repos: checking ${candidateRepos.length} repositories`);

  const yearCounts = new Map();
  const unavailable = [];
  let processed = 0;
  await mapLimit(candidateRepos, 4, async (fullName) => {
    try {
      const years = await fetchGithubAuthoredIssues(fullName);
      githubFallbacks.issuesRepositories += 1;
      for (const year of years) yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    } catch (error) {
      unavailable.push(fullName);
      console.warn(`  github issues fallback failed for ${fullName}: ${error?.message || error}`);
    }
    processed += 1;
    if (processed % 50 === 0 || processed === candidateRepos.length) {
      console.log(`  contribution issues ${processed}/${candidateRepos.length}`);
    }
    return null;
  });

  const currentYear = now.getUTCFullYear();
  const yearsWithIssues = [...yearCounts.keys()].map(Number).filter((year) => Number.isFinite(year));
  const firstYear = yearsWithIssues.length ? Math.min(...yearsWithIssues) : null;
  const series = [];
  let cumulative = 0;
  if (firstYear != null) {
    for (let year = firstYear; year <= currentYear; year += 1) {
      const added = yearCounts.get(String(year)) || 0;
      cumulative += added;
      series.push({ year: String(year), added, count: cumulative });
    }
  }
  console.log(`  github issues by @balupton in contributed repos: ${cumulative} across ${candidateRepos.length} repositories`);
  return { issuesByBalupton: cumulative, series, repositoriesChecked: candidateRepos.length, unavailable };
}

export async function syncBaluptonContributions(now = new Date(), existingStatsByRepo = new Map()) {
  const login = "balupton";
  const perPage = 500;
  const committerRows = [];
  let committer = null;
  for (let page = 1; ; page += 1) {
    const { data } = await cachedFetch(`${COMMITS_API}/committers/${login}?per_page=${perPage}&page=${page}`, {
      allow404: true,
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: `ecosystems:committer:${login}:${page}`,
    });
    if (!data) throw new Error("commits.ecosyste.ms committer lookup failed for balupton");
    committer = data;
    const rows = Array.isArray(data.repositories) ? data.repositories : [];
    committerRows.push(...rows);
    if (rows.length < perPage || committerRows.length >= (Number(data.repositories_count) || 0)) break;
  }
  const recordCommitCounts = new Map();
  for (const row of committerRows) {
    if (!row?.full_name) continue;
    const count = Number(row.commit_count) || 0;
    recordCommitCounts.set(row.full_name, Math.max(recordCommitCounts.get(row.full_name) || 0, count));
  }
  const contributed = [...recordCommitCounts.keys()].sort();
  console.log(`contributions: ${contributed.length} committer-record repositories for @${login}`);

  const missingMeta = contributed.filter((fullName) => !repoMetaCache.has(fullName));
  let metaProcessed = 0;
  let fallbackMeta = 0;
  await mapLimit(missingMeta, 5, async (fullName) => {
    const { data: eco } = await cachedFetch(`${REPOS_API}/repositories/${encodeURIComponent(fullName)}`, {
      allow404: true,
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: `ecosystems:repo:${fullName}`,
    });
    let repo = null;
    if (eco && eco.full_name) {
      repo = { ...eco, _owner: repoOwnerLogin(eco) };
    } else {
      try {
        const { data: gh } = await githubFetch(`/repos/${fullName}`, { cacheTtlMs: DAY_MS });
        if (gh && gh.full_name) {
          repo = { ...gh, _owner: repoOwnerLogin(gh) };
          githubFallbacks.repositoryMetadata += 1;
          fallbackMeta += 1;
        }
      } catch (error) {
        console.warn(`  github repository fallback failed for ${fullName}: ${error?.message || error}`);
      }
    }
    metaProcessed += 1;
    if (metaProcessed % 100 === 0 || metaProcessed === missingMeta.length) {
      console.log(`  contribution metadata ${metaProcessed}/${missingMeta.length}`);
    }
    if (repo) {
      repoMetaCache.set(fullName, repo);
      if (!repoMetaCache.has(repo.full_name)) repoMetaCache.set(repo.full_name, repo);
    }
    return null;
  });
  if (fallbackMeta > 0) console.log(`  github repository metadata fallback resolved ${fallbackMeta} repositories`);

  const resolved = new Map();
  const unresolved = [];
  for (const fullName of contributed) {
    const repo = repoMetaCache.get(fullName);
    if (!repo) {
      unresolved.push(fullName);
      continue;
    }
    const canonical = repo.full_name || fullName;
    const commitCount = recordCommitCounts.get(fullName) || 0;
    const existing = resolved.get(canonical);
    if (existing) {
      existing.commitCount = Math.max(existing.commitCount, commitCount);
      existing.recordNames.push(fullName);
    } else {
      resolved.set(canonical, {
        repo: { ...repo, full_name: canonical, _owner: repoOwnerLogin(repo) },
        commitCount,
        recordNames: [fullName],
      });
    }
  }
  const aliasToCanonical = new Map();
  for (const [canonical, info] of resolved) {
    aliasToCanonical.set(canonical, canonical);
    for (const name of info.recordNames) aliasToCanonical.set(name, canonical);
  }
  const resolvedRepos = [...resolved.values()].map((info) => info.repo);
  console.log(`  resolved ${resolvedRepos.length} unique contributed repositories; ${unresolved.length} unavailable on ecosyste.ms and GitHub`);

  const missingStats = resolvedRepos.filter((repo) => !existingStatsByRepo.has(repo.full_name));
  const fetchedStatsByRepo = new Map();
  let statsProcessed = 0;
  await mapLimit(missingStats, 4, async (repo) => {
    const details = await syncRepositoryDetails(repo);
    fetchedStatsByRepo.set(repo.full_name, toRepoStat(repo, details));
    statsProcessed += 1;
    if (statsProcessed % 100 === 0 || statsProcessed === missingStats.length) {
      console.log(`  contribution commit details ${statsProcessed}/${missingStats.length}`);
    }
    return null;
  });
  const stats = resolvedRepos
    .map((repo) => existingStatsByRepo.get(repo.full_name) || fetchedStatsByRepo.get(repo.full_name))
    .filter(Boolean);

  const commitTimeline = await syncGithubCommitYears(now);
  const issueTimeline = await syncGithubIssueYears(resolvedRepos, aliasToCanonical, now);
  const committerRecordCommits =
    [...resolved.values()].reduce((sum, info) => sum + info.commitCount, 0) +
    unresolved.reduce((sum, name) => sum + (recordCommitCounts.get(name) || 0), 0);

  const aggregated = aggregateRepoStats(stats, {
    now,
    label: "balupton contributions",
    title: "balupton contributions",
    extraMetrics: {
      commitsByBalupton: commitTimeline.commitsByBalupton,
      issuesByBalupton: issueTimeline.issuesByBalupton,
      committerRecordCommits,
      contributedRepositories: resolvedRepos.length + unresolved.length,
      unavailableRepositories: unresolved.length,
      committerRecords: contributed.length,
      committerUpdatedAt: committer?.updated_at || null,
      issueRepositoriesChecked: issueTimeline.repositoriesChecked,
      issuesUnavailableRepositories: issueTimeline.unavailable.length,
      baluptonCommits: committerRecordCommits,
    },
  });
  return {
    ...aggregated,
    unavailableRepositories: unresolved,
    issuesUnavailableRepositories: issueTimeline.unavailable,
    annualBaluptonCommits: commitTimeline.annual,
    series: {
      ...aggregated.series,
      commitsByBalupton: commitTimeline.series,
      issuesByBalupton: issueTimeline.series,
    },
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

export async function githubGraphql(cacheKey, query, variables = {}, options = {}) {
  const { cacheTtlMs = 6 * HOUR_MS } = options;
  const { data } = await cachedFetch(`${GITHUB_API}/graphql`, {
    method: "POST",
    headers: githubHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ query, variables }),
    cacheTtlMs,
    cacheKey: `github:graphql:${cacheKey}`,
    retries: 4,
    timeoutMs: 60_000,
  });
  if (data?.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(data.errors).slice(0, 300)}`);
  }
  return data?.data;
}

function isoDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function countMonthlyCharges(segment, limitMs) {
  const dayMs = 24 * HOUR_MS;
  const startDateMs = Math.floor(segment.startMs / dayMs) * dayMs;
  const limitDateMs = Math.floor(limitMs / dayMs) * dayMs;
  const endDateMs = segment.endMs != null ? Math.floor(segment.endMs / dayMs) * dayMs : Infinity;
  if (segment.startMs > limitMs) return 0;
  let count = 0;
  const anchor = new Date(segment.anchorStartMs);
  let year = anchor.getUTCFullYear();
  let month = anchor.getUTCMonth();
  for (let index = 0; index < 600; index += 1) {
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const day = Math.min(segment.anchorDay, daysInMonth);
    const dateMs = Date.UTC(year, month, day);
    if (dateMs > limitDateMs) break;
    if (dateMs >= startDateMs) {
      if (segment.endMs == null) {
        if (dateMs <= limitDateMs) count += 1;
      } else if (dateMs < endDateMs || (dateMs === endDateMs && segment.endMs > dateMs)) {
        if (dateMs <= limitDateMs) count += 1;
      }
    }
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  return count;
}

export function buildSponsorStats({ sponsorships, activities, meta, ecoSponsorships = [], now = new Date() }) {
  const nowMs = now.getTime();
  const sponsorNodes = (sponsorships || [])
    .filter(Boolean)
    .map((node) => {
      const login = node.sponsorEntity?.login || "unknown";
      const name = node.sponsorEntity?.name || login;
      const monthlyCents = Number(node.tier?.monthlyPriceInCents) || 0;
      return {
        login,
        name,
        key: login.toLowerCase(),
        createdAtMs: Date.parse(node.createdAt),
        isActive: Boolean(node.isActive),
        isOneTime: Boolean(node.isOneTimePayment || node.tier?.isOneTime),
        monthlyCents,
        privacy: node.privacyLevel || "PRIVATE",
      };
    });
  const nodeByKey = new Map();
  for (const node of sponsorNodes) {
    const existing = nodeByKey.get(node.key);
    if (!existing || node.createdAtMs < existing.createdAtMs) nodeByKey.set(node.key, node);
  }
  const activeKeys = new Set(sponsorNodes.filter((node) => node.isActive && !node.isOneTime && node.monthlyCents > 0).map((node) => node.key));

  const activityList = (activities || [])
    .filter(Boolean)
    .map((activity) => ({
      timestampMs: Date.parse(activity.timestamp),
      action: activity.action,
      key: String(activity.sponsor?.login || "").toLowerCase(),
      login: activity.sponsor?.login || "",
      name: activity.sponsor?.name || activity.sponsor?.login || "",
      tierCents: Number(activity.sponsorsTier?.monthlyPriceInCents) || 0,
      tierIsOneTime: Boolean(activity.sponsorsTier?.isOneTime),
    }))
    .filter((activity) => activity.key && Number.isFinite(activity.timestampMs))
    .sort((a, b) => a.timestampMs - b.timestampMs);

  const ecoByKey = new Map();
  for (const record of ecoSponsorships || []) {
    const key = String(record?.funder?.login || "").toLowerCase();
    if (key) {
      ecoByKey.set(key, {
        status: record.status,
        updatedAtMs: Date.parse(record.updated_at),
        createdAtMs: Date.parse(record.created_at),
      });
    }
  }

  const sponsorMeta = new Map();
  for (const node of sponsorNodes) {
    const current = sponsorMeta.get(node.key);
    if (!current) {
      sponsorMeta.set(node.key, { login: node.login, name: node.name, privacy: node.privacy, startedAtMs: node.createdAtMs });
    } else {
      current.startedAtMs = Math.min(current.startedAtMs, node.createdAtMs);
    }
  }
  for (const activity of activityList) {
    if (!sponsorMeta.has(activity.key)) {
      sponsorMeta.set(activity.key, { login: activity.login, name: activity.name, privacy: null, startedAtMs: activity.timestampMs });
    } else if (!sponsorMeta.get(activity.key).name && activity.name) {
      sponsorMeta.get(activity.key).name = activity.name;
    }
  }

  const states = new Map();
  const closedSegments = [];
  const oneTimeEvents = [];
  const closeSegment = (state, endMs) => {
    if (!state || state.segmentStartMs == null) return;
    if (endMs > state.segmentStartMs) {
      closedSegments.push({
        key: state.key,
        startMs: state.segmentStartMs,
        endMs,
        rateCents: state.rateCents,
        anchorStartMs: state.anchorStartMs,
        anchorDay: state.anchorDay,
      });
    }
    state.segmentStartMs = null;
  };
  const startState = (key, startMs, rateCents, anchorStartMs) => {
    const existing = states.get(key);
    const state = existing || {
      key,
      rateCents,
      anchorStartMs,
      anchorDay: new Date(anchorStartMs).getUTCDate(),
      segmentStartMs: null,
    };
    state.rateCents = rateCents;
    state.anchorStartMs = anchorStartMs;
    state.anchorDay = new Date(anchorStartMs).getUTCDate();
    state.segmentStartMs = startMs;
    states.set(key, state);
    return state;
  };

  const firstEventMs = activityList.length ? activityList[0].timestampMs : Infinity;
  for (const node of sponsorNodes) {
    if (!node.isOneTime && node.monthlyCents > 0 && node.createdAtMs < firstEventMs) {
      if (!states.get(node.key)?.segmentStartMs) {
        startState(node.key, node.createdAtMs, node.monthlyCents, node.createdAtMs);
      }
    }
  }

  for (const activity of activityList) {
    if (activity.action === "NEW_SPONSORSHIP") {
      if (activity.tierIsOneTime) {
        if (activity.tierCents > 0) oneTimeEvents.push({ key: activity.key, cents: activity.tierCents, timestampMs: activity.timestampMs });
        continue;
      }
      if (activity.tierCents <= 0) continue;
      const existing = states.get(activity.key);
      if (existing && existing.segmentStartMs != null) {
        if (existing.rateCents !== activity.tierCents) {
          closeSegment(existing, activity.timestampMs);
          startState(activity.key, activity.timestampMs, activity.tierCents, existing.anchorStartMs);
        }
      } else {
        const node = nodeByKey.get(activity.key);
        const createdMs = node && node.createdAtMs <= activity.timestampMs + 2 * DAY_MS ? node.createdAtMs : activity.timestampMs;
        startState(activity.key, createdMs, activity.tierCents, createdMs);
      }
    } else if (activity.action === "TIER_CHANGE") {
      const state = states.get(activity.key);
      if (!state) continue;
      if (activity.tierCents > 0 && activity.tierCents !== state.rateCents) {
        if (state.segmentStartMs != null) closeSegment(state, activity.timestampMs);
        startState(activity.key, activity.timestampMs, activity.tierCents, state.anchorStartMs);
      }
    } else if (activity.action === "CANCELLED_SPONSORSHIP") {
      const state = states.get(activity.key);
      if (state && state.segmentStartMs != null) {
        closeSegment(state, activity.timestampMs);
      }
    }
  }

  for (const state of [...states.values()]) {
    if (state.segmentStartMs == null) continue;
    if (!activeKeys.has(state.key)) {
      const eco = ecoByKey.get(state.key);
      let endMs = state.segmentStartMs;
      if (eco?.updatedAtMs && eco.updatedAtMs > state.segmentStartMs) {
        endMs = Math.min(eco.updatedAtMs, nowMs);
      } else {
        const lastActivity = [...activityList].reverse().find((activity) => activity.key === state.key);
        if (lastActivity && lastActivity.timestampMs > endMs) endMs = lastActivity.timestampMs;
      }
      closeSegment(state, endMs);
    }
  }
  for (const key of activeKeys) {
    const state = states.get(key);
    if (!state || state.segmentStartMs == null) {
      const node = nodeByKey.get(key);
      if (node) startState(key, node.createdAtMs, node.monthlyCents, node.createdAtMs);
    }
  }
  const openSegments = [...states.values()]
    .filter((state) => state.segmentStartMs != null)
    .map((state) => ({
      key: state.key,
      startMs: state.segmentStartMs,
      endMs: null,
      rateCents: state.rateCents,
      anchorStartMs: state.anchorStartMs,
      anchorDay: state.anchorDay,
    }));
  const segments = [...closedSegments, ...openSegments].sort((a, b) => a.startMs - b.startMs);

  const totalsAsOf = (limitMs) => {
    let totalCents = 0;
    for (const event of oneTimeEvents) {
      if (event.timestampMs <= limitMs) totalCents += event.cents;
    }
    for (const segment of segments) {
      if (segment.startMs > limitMs) continue;
      totalCents += segment.rateCents * countMonthlyCharges(segment, limitMs);
    }
    return totalCents;
  };
  const stateAsOf = (limitMs) => {
    const activeByKey = new Map();
    for (const segment of segments) {
      if (segment.startMs <= limitMs && (segment.endMs == null || segment.endMs > limitMs)) {
        activeByKey.set(segment.key, (activeByKey.get(segment.key) || 0) + segment.rateCents);
      }
    }
    let monthlyCents = 0;
    for (const rate of activeByKey.values()) monthlyCents += rate;
    return { activeSponsors: activeByKey.size, monthlyCents };
  };

  const earliestMs = Math.min(
    ...sponsorNodes.map((node) => node.createdAtMs).filter(Number.isFinite),
    ...activityList.map((activity) => activity.timestampMs).filter(Number.isFinite),
  );
  const firstYear = Number.isFinite(earliestMs) ? new Date(earliestMs).getUTCFullYear() : now.getUTCFullYear();
  const currentYear = now.getUTCFullYear();
  const activeSponsorsSeries = [];
  const monthlySponsorshipSeries = [];
  const totalSponsorshipSeries = [];
  for (let year = firstYear; year <= currentYear; year += 1) {
    const limitMs = year === currentYear ? nowMs : Date.UTC(year, 11, 31, 23, 59, 59, 999);
    const state = stateAsOf(limitMs);
    activeSponsorsSeries.push({ year: String(year), count: state.activeSponsors });
    monthlySponsorshipSeries.push({ year: String(year), cents: state.monthlyCents });
    totalSponsorshipSeries.push({ year: String(year), cents: totalsAsOf(limitMs) });
  }
  const currentState = stateAsOf(nowMs);
  const totalSponsorshipCents = totalsAsOf(nowMs);
  const oneTimeSponsorshipCents = oneTimeEvents.reduce((sum, event) => sum + event.cents, 0);

  const sponsorSummaries = [];
  for (const [key, metaRow] of sponsorMeta) {
    const segmentsForSponsor = segments.filter((segment) => segment.key === key);
    const oneTimeForSponsor = oneTimeEvents.filter((event) => event.key === key);
    if (segmentsForSponsor.length === 0 && oneTimeForSponsor.length === 0) continue;
    const oneTimeCents = oneTimeForSponsor.reduce((sum, event) => sum + event.cents, 0);
    const monthlyCents = segmentsForSponsor.reduce((sum, segment) => sum + segment.rateCents * countMonthlyCharges(segment, nowMs), 0);
    const totalCents = oneTimeCents + monthlyCents;
    const activeSegments = segmentsForSponsor.filter((segment) => segment.endMs == null);
    const active = activeSegments.length > 0;
    const starts = [...segmentsForSponsor.map((segment) => segment.startMs), ...oneTimeForSponsor.map((event) => event.timestampMs), metaRow.startedAtMs].filter(Number.isFinite);
    const ends = segmentsForSponsor.map((segment) => segment.endMs).filter((value) => value != null);
    const lastOneTime = Math.max(0, ...oneTimeForSponsor.map((event) => event.timestampMs));
    const endMs = Math.max(...ends, lastOneTime);
    sponsorSummaries.push({
      login: metaRow.login,
      name: metaRow.name,
      active,
      monthlyCents: activeSegments.reduce((sum, segment) => sum + segment.rateCents, 0),
      oneTimeCents,
      totalCents,
      startedAt: isoDate(Math.min(...starts)),
      endedAt: active || !endMs ? null : isoDate(endMs),
      privacy: metaRow.privacy,
    });
  }
  const publicSponsors = sponsorSummaries
    .filter((sponsor) => sponsor.privacy === "PUBLIC" && sponsor.totalCents > 0)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.totalCents - a.totalCents || a.login.localeCompare(b.login));
  const privateSponsorCount = sponsorSummaries.filter((sponsor) => sponsor.privacy === "PRIVATE").length;
  const unknownPrivacyCount = sponsorSummaries.filter((sponsor) => sponsor.privacy !== "PUBLIC" && sponsor.privacy !== "PRIVATE").length;
  const goal = meta?.activeGoal
    ? { targetValue: meta.activeGoal.targetValue, kind: meta.activeGoal.kind, percentComplete: meta.activeGoal.percentComplete, title: meta.activeGoal.title }
    : null;

  return {
    label: "GitHub Sponsors revenue",
    title: "GitHub Sponsors revenue",
    generatedAt: now.toISOString(),
    metrics: {
      activeSponsors: currentState.activeSponsors,
      monthlySponsorshipCents: currentState.monthlyCents,
      monthlyEstimatedSponsorsIncomeCents: Number(meta?.monthlyEstimatedSponsorsIncomeInCents) || 0,
      estimatedNextSponsorsPayoutCents: Number(meta?.estimatedNextSponsorsPayoutInCents) || 0,
      totalSponsorshipCents,
      oneTimeSponsorshipCents,
      monthlyRecurringSponsorshipCents: totalSponsorshipCents - oneTimeSponsorshipCents,
      totalSponsors: sponsorSummaries.length,
      publicSponsors: publicSponsors.length,
      privateSponsorsCount: privateSponsorCount,
      unknownPrivacySponsorsCount: unknownPrivacyCount,
      goal,
    },
    series: {
      activeSponsors: activeSponsorsSeries,
      monthlySponsorship: monthlySponsorshipSeries,
      totalSponsorship: totalSponsorshipSeries,
    },
    sponsors: publicSponsors,
  };
}

export async function syncGithubSponsors(now = new Date(), previous = null) {
  try {
    const sponsorships = [];
    let meta = null;
    let cursor = null;
    do {
      const query = `query($after: String) {
        user(login: "${SPONSORS_LOGIN}") {
          monthlyEstimatedSponsorsIncomeInCents
          estimatedNextSponsorsPayoutInCents
          sponsorsListing {
            activeGoal { ... on SponsorsGoal { targetValue kind percentComplete title } }
            tiers(first: 20) { totalCount nodes { name monthlyPriceInCents isOneTime isCustomAmount } }
          }
          sponsorshipsAsMaintainer(first: 100, after: $after, includePrivate: true, activeOnly: false) {
            totalCount pageInfo { hasNextPage endCursor }
            nodes { id createdAt isActive isOneTimePayment privacyLevel tier { name monthlyPriceInCents isOneTime } sponsorEntity { ... on User { login name } ... on Organization { login name } } }
          }
        }
      }`;
      const data = await githubGraphql(`sponsorships:${cursor || "first"}`, query, { after: cursor }, { cacheTtlMs: 6 * HOUR_MS });
      const user = data?.user;
      if (!user) throw new Error("GitHub GraphQL returned no sponsors user");
      for (const node of user.sponsorshipsAsMaintainer?.nodes || []) if (node) sponsorships.push(node);
      meta = {
        monthlyEstimatedSponsorsIncomeInCents: user.monthlyEstimatedSponsorsIncomeInCents,
        estimatedNextSponsorsPayoutInCents: user.estimatedNextSponsorsPayoutInCents,
        activeGoal: user.sponsorsListing?.activeGoal,
        tiers: user.sponsorsListing?.tiers,
      };
      cursor = user.sponsorshipsAsMaintainer?.pageInfo?.hasNextPage ? user.sponsorshipsAsMaintainer.pageInfo.endCursor : null;
    } while (cursor);

    const activities = [];
    cursor = null;
    do {
      const query = `query($after: String) {
        viewer {
          login
          sponsorsActivities(first: 100, after: $after, includePrivate: true, includeAsSponsor: false, period: ALL, orderBy: {field: TIMESTAMP, direction: DESC}) {
            totalCount pageInfo { hasNextPage endCursor }
            nodes { timestamp action sponsorsTier { name monthlyPriceInCents isOneTime } previousSponsorsTier { name monthlyPriceInCents isOneTime } sponsor { ... on User { login name } ... on Organization { login name } } }
          }
        }
      }`;
      const data = await githubGraphql(`sponsor-activities:${cursor || "first"}`, query, { after: cursor }, { cacheTtlMs: 6 * HOUR_MS });
      const viewer = data?.viewer;
      if (!viewer) throw new Error("GitHub GraphQL returned no viewer for sponsor activities");
      if (String(viewer.login || "").toLowerCase() !== SPONSORS_LOGIN) {
        throw new Error(`GITHUB_TOKEN viewer is ${viewer.login || "unknown"}; a ${SPONSORS_LOGIN} token with read:user is required`);
      }
      for (const node of viewer.sponsorsActivities?.nodes || []) if (node) activities.push(node);
      cursor = viewer.sponsorsActivities?.pageInfo?.hasNextPage ? viewer.sponsorsActivities.pageInfo.endCursor : null;
    } while (cursor);

    const { data: ecoSponsorships } = await cachedFetch(`https://sponsors.ecosyste.ms/api/v1/accounts/${SPONSORS_LOGIN}/sponsorships?per_page=100`, {
      allow404: true,
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: `ecosystems:sponsorships:${SPONSORS_LOGIN}`,
    });
    const result = buildSponsorStats({
      sponsorships,
      activities,
      meta,
      ecoSponsorships: Array.isArray(ecoSponsorships) ? ecoSponsorships : [],
      now,
    });
    console.log(`  github sponsors: active=${result.metrics.activeSponsors} monthly=${result.metrics.monthlySponsorshipCents}c total=${result.metrics.totalSponsorshipCents}c public=${result.sponsors.length}`);
    return result;
  } catch (error) {
    console.warn(`  sponsors sync failed: ${error?.message || error}`);
    if (previous?.sponsors?.github) {
      console.warn("  reusing previous sponsors snapshot");
      return { ...previous.sponsors.github, reusedPreviousSnapshot: true };
    }
    throw error;
  }
}

const SPONSORS_LOGIN = "balupton";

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
  const sponsors = { github: await syncGithubSponsors(now, options.previous) };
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
        id: "issues.ecosyste.ms",
        url: "https://issues.ecosyste.ms",
        note: "issue author records used to find repositories with issues authored by balupton",
      },
      {
        id: "npm",
        url: "https://api.npmjs.org/downloads/point",
        note: "official npm download totals for every package and year from 2015-01-10 to the latest complete month",
      },
      {
        id: "sponsors.ecosyste.ms",
        url: "https://sponsors.ecosyste.ms",
        note: "historical sponsorship records used as fallback end dates for cancelled sponsorships",
      },
      {
        id: "api.github.com",
        url: "https://api.github.com",
        note: "fallback for ecosyste.ms gaps (organisation repositories, repository metadata, contributors, commits authored per year, issues authored in contributed repositories) and GitHub Sponsors GraphQL data (sponsorships, activities, monthly income, goal)",
      },
    ],
    fallbacks: {
      github: {
        ownerLists: [...githubFallbacks.ownerLists].sort(),
        repositoryMetadata: githubFallbacks.repositoryMetadata,
        commitDetails: githubFallbacks.commitDetails,
        issuesRepositories: githubFallbacks.issuesRepositories,
      },
    },
    owners: REPO_OWNERS,
    npm,
    repos,
    sponsors,
  };
}

async function main() {
  const started = Date.now();
  const full = process.argv.includes("--full");
  cacheRefresh = process.argv.includes("--refresh");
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
    const extra = id === "balupton-contributions"
      ? ` baluptonCommits=${repo.metrics.commitsByBalupton} baluptonIssues=${repo.metrics.issuesByBalupton} unavailableRepositories=${repo.metrics.unavailableRepositories}`
      : "";
    console.log(`  repos/${id}: repositories=${repo.metrics.repositories} stars=${repo.metrics.stars} contributors=${repo.metrics.contributors} commits=${repo.metrics.commits} missingCommitData=${repo.repositoriesMissingCommitData.length} unavailableOwners=${repo.unavailableOwners.join(",")}${extra}`);
  }
  const sponsors = snapshot.sponsors.github;
  console.log(`  sponsors/github: active=${sponsors.metrics.activeSponsors} monthlyCents=${sponsors.metrics.monthlySponsorshipCents} totalCents=${sponsors.metrics.totalSponsorshipCents} publicSponsors=${sponsors.sponsors.length}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
