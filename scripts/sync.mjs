#!/usr/bin/env node
// Data sync for impact.
// Sources: ecosyste.ms packages, repos, commits, and issues APIs; the official npm downloads API;
// GitHub REST/GraphQL; Open Collective GraphQL; ThanksDev; Liberapay; Discourse; crates.io;
// YouTube public channel pages; Twitch public channel response; Medium RSS; Cloudflare analytics.
// Writes data/snapshot.json. Values are recorded from public APIs, never estimated.

import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_PATH = resolve(ROOT, "data/snapshot.json");
const USER_AGENT = "impact/0.1 (+https://github.com/bevry-vibes/impact; b@lupton.cc)";
const PACKAGES_API = "https://packages.ecosyste.ms/api/v1/registries/npmjs.org";
const REPOS_API = "https://repos.ecosyste.ms/api/v1/hosts/GitHub";
const COMMITS_API = "https://commits.ecosyste.ms/api/v1/hosts/GitHub";
const ISSUES_API = "https://issues.ecosyste.ms/api/v1/hosts/GitHub";
const GITHUB_API = "https://api.github.com";
const NPM_DOWNLOADS_API = "https://api.npmjs.org/downloads/point";
const CACHE_DIR = resolve(ROOT, ".cache/sync");
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const OPENCOLLECTIVE_GRAPHQL = "https://api.opencollective.com/graphql/v2";
const DISCOURSE_BASE = "https://discourse.bevry.me";
const CRATES_API = "https://crates.io/api/v1";
const CRATES_USER_ID = 437022;
const CLOUDFLARE_API = "https://api.cloudflare.com/client/v4";
const MEDIUM_PROFILE_URL = "https://medium.com/@balupton";
const MEDIUM_FEED_URL = "https://medium.com/feed/@balupton";
const BLUESKY_PROFILE_URL = "https://bsky.app/profile/balupton.bsky.social";
const BLUESKY_PROFILE_API = "https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=balupton.bsky.social";
const INATURALIST_PROFILE_URL = "https://www.inaturalist.org/people/balupton";
const INATURALIST_USER_API = "https://api.inaturalist.org/v1/users/balupton";
const TIDELIFT_TASKS_URL = "https://tidelift.com/lifter/income";
const TIDELIFT_RECEIPTS_URL = "https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml";
const YOUTUBE_CHANNELS = [
  { id: "balupton", name: "Benjamin Lupton", url: "https://www.youtube.com/user/balupton", fetchUrl: "https://www.youtube.com/@balupton/about" },
  { id: "bevry-backstage", name: "Bevry Backstage", url: "https://www.youtube.com/channel/UC0HLq-UQ49GA43aHbxJlXNg", fetchUrl: "https://www.youtube.com/@bevry-backstage/about" },
  { id: "bevry-study-group", name: "Bevry Study Group", url: "https://www.youtube.com/@bevry-study-group", fetchUrl: "https://www.youtube.com/@bevry-study-group/about" },
  { id: "bevry-readings", name: "Bevry Readings", url: "https://www.youtube.com/@bevry-readings", fetchUrl: "https://www.youtube.com/@bevry-readings/about" },
];
const SOCIAL_PROFILES = [
  { id: "github-balupton", platform: "GitHub", label: "Benjamin Lupton on GitHub", url: "https://github.com/balupton", metric: "commits" },
  { id: "github-bevry", platform: "GitHub", label: "Bevry on GitHub", url: "https://github.com/bevry", metric: "repositories" },
  { id: "x-balupton", platform: "X", label: "Benjamin Lupton on X", url: "https://x.com/balupton", metric: null },
  { id: "x-bevry", platform: "X", label: "Bevry on X", url: "https://x.com/BevryMe", metric: null },
  { id: "twitch-balupton", platform: "Twitch", label: "balupton on Twitch", url: "https://www.twitch.tv/balupton", metric: "followers" },
  { id: "medium-balupton", platform: "Medium", label: "Benjamin Lupton on Medium", url: MEDIUM_PROFILE_URL, metric: null },
  { id: "bluesky-balupton", platform: "Bluesky", label: "Benjamin Lupton on Bluesky", url: BLUESKY_PROFILE_URL, metric: "followers" },
  { id: "inaturalist-balupton", platform: "iNaturalist", label: "Benjamin Lupton on iNaturalist", url: INATURALIST_PROFILE_URL, metric: "observations" },
  { id: "discourse-bevry", platform: "Discourse", label: "Bevry Discourse forum", url: "https://discourse.bevry.me", metric: "views" },
];
export const SPONSOR_SOURCE_DEFAULTS = {
  github: { label: "GitHub Sponsors", account: "balupton", url: "https://github.com/sponsors/balupton", defaultKey: "badges.config.githubSponsorsUsername", category: "recommended", kind: "donation" },
  opencollective: { label: "Open Collective", account: "bevry", url: "https://opencollective.com/bevry", dashboardUrl: "https://opencollective.com/dashboard/bevry", defaultKey: "badges.config.opencollectiveUsername", category: "alternative", kind: "donation" },
  thanksdev: { label: "ThanksDev", account: "bevry", platform: "gh", url: "https://thanks.dev/d/gh/bevry", defaultKey: "badges.config.thanksdevGithubUsername", category: "indirect", kind: "indirect" },
  patreon: { label: "Patreon", account: "bevry", url: "https://www.patreon.com/bevry", defaultKey: "badges.config.patreonUsername", category: "alternative", kind: "donation" },
  liberapay: { label: "Liberapay", account: "bevry", url: "https://liberapay.com/bevry", defaultKey: "badges.config.liberapayUsername", category: "alternative", kind: "donation" },
  buymeacoffee: { label: "Buy Me A Coffee", account: "balupton", url: "https://buymeacoffee.com/balupton", defaultKey: "badges.config.buymeacoffeeUsername", category: "alternative", kind: "donation" },
  crypto: { label: "Cryptocurrency", account: null, url: "https://bevry.me/crypto", defaultKey: "badges.config.cryptoURL", category: "crypto", kind: "crypto" },
  paypal: { label: "PayPal", account: null, url: "https://bevry.me/paypal", defaultKey: "badges.config.paypalURL", category: "alternative", kind: "donation" },
  wise: { label: "Wise", account: null, url: "https://wise.com/pay/me/benjaminl52", defaultKey: null, category: "recommended", kind: "donation" },
  venmo: { label: "Venmo", account: null, url: "https://www.venmo.com/u/balupton", defaultKey: null, category: "alternative", kind: "donation" },
  kofi: { label: "Ko-fi", account: "balupton", url: "https://ko-fi.com/balupton", defaultKey: null, category: "alternative", kind: "donation" },
  gitcoin: { label: "Gitcoin", account: null, url: "https://gitcoin.co", defaultKey: null, category: "bounty", kind: "bounty" },
};

// Defunct funding services are documented on the Bevry Discourse funding post,
// not listed as active funding options in the public impact registry.
export const DEFUNCT_FUNDING_SERVICES = [
  { id: "flattr", label: "Flattr", url: "https://bevry.me/flattr" },
  { id: "stackaid", label: "StackAid", url: "https://www.stackaid.us/invite?code=XPjRcdJeDz" },
  { id: "tidelift", label: "TideLift", url: "https://tidelift.com/about/lifter", note: "Lifter program ended December 2026" },
  { id: "ringerhq", label: "RingerHQ", url: "https://www.ringerhq.com/experts/balupton" },
  { id: "bountysource", label: "Bountysource", url: "https://www.bountysource.com" },
  { id: "fundrequest", label: "FundRequest", url: "https://fundrequest.io" },
  { id: "gitcash", label: "GitCash", url: "https://gitcash.io" },
  { id: "boostlab", label: "Boost Lab", url: "https://boost-lab.app" },
  { id: "givethanks", label: "Give Thanks", url: "https://givethanks.app" },
];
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

const allowStaleCache = process.env.IMPACT_ALLOW_STALE_CACHE === "true";
async function readCacheEntry(key, ttlMs) {
  if (cacheRefresh) return null;
  const memory = cacheMemory.get(key);
  if (memory && (allowStaleCache || Date.now() - memory.fetchedAt <= ttlMs)) return memory;
  try {
    const entry = JSON.parse(await readFile(cacheFile(key), "utf8"));
    if (entry && typeof entry.fetchedAt === "number" && (allowStaleCache || Date.now() - entry.fetchedAt <= ttlMs)) {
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

// Disk-backed text cache for HTML/XML endpoints that do not return JSON.
async function cachedText(url, options = {}) {
  const { cacheTtlMs = 6 * HOUR_MS, cacheKey = url, headers = {}, retries = 3, timeoutMs = 30_000 } = options;
  const cached = await readCacheEntry(cacheKey, cacheTtlMs);
  if (cached) return { data: String(cached.data ?? ""), response: { status: cached.status }, cached: true };
  if (cacheInFlight.has(cacheKey)) return cacheInFlight.get(cacheKey);
  const promise = (async () => {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", ...headers },
          signal: controller.signal,
        });
        if (response.ok) {
          const text = await response.text();
          await writeCacheEntry(cacheKey, { key: cacheKey, url, fetchedAt: Date.now(), status: response.status, data: text });
          return { data: text, response, cached: false };
        }
        lastError = new Error(`HTTP ${response.status} for ${url}`);
        if (![429, 403, 500, 502, 503, 504].includes(response.status) || attempt >= retries) throw lastError;
      } catch (error) {
        lastError = error;
        if (attempt >= retries) break;
      } finally {
        clearTimeout(timer);
      }
      await sleep(Math.min(15_000, 1500 * 2 ** attempt));
    }
    throw lastError;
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
  const fullName = repo.full_name;
  return {
    fullName,
    owner: repoOwnerLogin(repo),
    url: repo.html_url || `https://github.com/${fullName}`,
    description: repo.description || "",
    homepage: repo.homepage || null,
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
  const sortedRepositories = [...stats].sort(
    (a, b) => b.stars - a.stars || b.contributors - a.contributors || a.fullName.localeCompare(b.fullName),
  );
  const publicRepositoryRow = (repo) => ({
    fullName: repo.fullName,
    owner: repo.owner,
    url: repo.url || `https://github.com/${repo.fullName}`,
    description: repo.description || "",
    homepage: repo.homepage || null,
    stars: repo.stars,
    forks: repo.forks,
    contributors: repo.contributors,
    commits: repo.commits,
    createdAt: repo.createdAt,
    archived: repo.archived,
    language: repo.language,
    ...(repo.baluptonRecordedCommits != null ? { baluptonRecordedCommits: repo.baluptonRecordedCommits } : {}),
  });
  const repositories = sortedRepositories.map(publicRepositoryRow);
  const topRepositories = repositories.slice(0, 10);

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
    repositories,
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
    .map((repo) => {
      const stat = existingStatsByRepo.get(repo.full_name) || fetchedStatsByRepo.get(repo.full_name);
      if (!stat) return null;
      const info = resolved.get(repo.full_name);
      return { ...stat, baluptonRecordedCommits: info?.commitCount ?? 0 };
    })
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

export async function openCollectiveGraphql(cacheKey, query, variables = {}, options = {}) {
  const { cacheTtlMs = 6 * HOUR_MS } = options;
  const { data } = await cachedFetch(OPENCOLLECTIVE_GRAPHQL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    cacheTtlMs,
    cacheKey: `opencollective:${cacheKey}`,
    retries: 4,
    timeoutMs: 60_000,
  });
  if (data?.errors?.length) {
    throw new Error(`Open Collective GraphQL error: ${JSON.stringify(data.errors).slice(0, 300)}`);
  }
  return data?.data;
}

export function buildOpenCollectiveStats({ collective, now = new Date() }) {
  const nowMs = now.getTime();
  const orders = (collective.orders?.nodes || []).filter(Boolean);
  const transactions = (collective.transactions?.nodes || [])
    .filter((node) => node && node.kind === "CONTRIBUTION" && Number(node.amount?.value) > 0)
    .map((node) => ({
      key: node.oppositeAccount?.slug || "unknown",
      name: node.oppositeAccount?.name || node.oppositeAccount?.slug || "unknown",
      timestampMs: Date.parse(node.createdAt),
      cents: Math.round(Number(node.amount?.value) * 100),
      description: node.description || "",
    }))
    .sort((a, b) => a.timestampMs - b.timestampMs);
  const memberNames = new Map();
  for (const member of collective.members?.nodes || []) {
    if (member?.account?.slug) memberNames.set(member.account.slug, member.account.name || member.account.slug);
  }
  for (const order of orders) {
    const slug = order.fromAccount?.slug;
    if (slug) memberNames.set(slug, order.fromAccount?.name || slug);
  }
  for (const contribution of transactions) {
    if (!memberNames.has(contribution.key)) memberNames.set(contribution.key, contribution.name);
  }
  const orderStarts = new Map();
  const rates = new Map();
  const activeNowKeys = new Set();
  for (const order of orders) {
    const slug = order.fromAccount?.slug;
    if (!slug || order.frequency !== "MONTHLY" || order.status === "ERROR") continue;
    const createdMs = Date.parse(order.createdAt);
    if (Number.isFinite(createdMs) && (!orderStarts.has(slug) || createdMs < orderStarts.get(slug))) orderStarts.set(slug, createdMs);
    rates.set(slug, Math.round(Number(order.totalAmount?.value) * 100));
    if (order.status === "ACTIVE") activeNowKeys.add(slug);
  }
  const contributionStats = new Map();
  for (const contribution of transactions) {
    const current = contributionStats.get(contribution.key) || { totalCents: 0, monthlyCents: 0, firstMs: Infinity, lastMs: 0, count: 0 };
    current.totalCents += contribution.cents;
    if (/monthly|recurring|subscription/i.test(contribution.description)) current.monthlyCents += contribution.cents;
    current.firstMs = Math.min(current.firstMs, contribution.timestampMs);
    current.lastMs = Math.max(current.lastMs, contribution.timestampMs);
    current.count += 1;
    contributionStats.set(contribution.key, current);
  }
  const monthlyAccounts = [];
  for (const [slug, rateCents] of rates) {
    const stats = contributionStats.get(slug);
    const startMs = Math.min(orderStarts.get(slug) ?? Infinity, stats?.firstMs ?? Infinity);
    if (!Number.isFinite(startMs)) continue;
    const active = activeNowKeys.has(slug);
    const endMs = active ? null : Math.min(nowMs, (stats?.lastMs || startMs) + 35 * DAY_MS);
    monthlyAccounts.push({ slug, rateCents, startMs, endMs, active, lastMs: stats?.lastMs || startMs });
  }
  const totalSponsorshipCents = transactions.reduce((sum, contribution) => sum + contribution.cents, 0);
  const monthlyRecurringSponsorshipCents = transactions
    .filter((contribution) => /monthly|recurring|subscription/i.test(contribution.description))
    .reduce((sum, contribution) => sum + contribution.cents, 0);
  const oneTimeSponsorshipCents = totalSponsorshipCents - monthlyRecurringSponsorshipCents;
  const stateAsOf = (limitMs) => {
    const activeKeys = new Set();
    let monthlyCents = 0;
    for (const account of monthlyAccounts) {
      if (account.startMs <= limitMs && (account.endMs == null || limitMs < account.endMs)) {
        activeKeys.add(account.slug);
        monthlyCents += account.rateCents;
      }
    }
    return { activeSponsors: activeKeys.size, monthlyCents };
  };
  const totalsAsOf = (limitMs) => transactions.filter((contribution) => contribution.timestampMs <= limitMs).reduce((sum, contribution) => sum + contribution.cents, 0);
  const firstMs = Math.min(
    ...transactions.map((contribution) => contribution.timestampMs).filter(Number.isFinite),
    ...monthlyAccounts.map((account) => account.startMs).filter(Number.isFinite),
  );
  const firstYear = Number.isFinite(firstMs) ? new Date(firstMs).getUTCFullYear() : now.getUTCFullYear();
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
  const sponsors = [...contributionStats.entries()]
    .map(([slug, stats]) => {
      const monthlyAccount = monthlyAccounts.find((account) => account.slug === slug);
      const active = Boolean(monthlyAccount && monthlyAccount.endMs == null);
      const startedAtMs = Math.min(stats.firstMs, monthlyAccount?.startMs ?? Infinity);
      return {
        login: slug,
        name: memberNames.get(slug) || slug,
        active,
        monthlyCents: active ? monthlyAccount.rateCents : 0,
        oneTimeCents: stats.totalCents - stats.monthlyCents,
        totalCents: stats.totalCents,
        startedAt: isoDate(startedAtMs),
        endedAt: active ? null : isoDate(monthlyAccount?.endMs ?? stats.lastMs),
        privacy: "PUBLIC",
      };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || b.totalCents - a.totalCents || a.login.localeCompare(b.login));
  return {
    label: "Open Collective",
    title: "Open Collective",
    generatedAt: now.toISOString(),
    source: {
      platform: "opencollective",
      slug: collective.slug || "bevry",
      name: collective.name || "Bevry",
      url: "https://opencollective.com/bevry",
      currency: collective.currency || "USD",
    },
    metrics: {
      activeSponsors: currentState.activeSponsors,
      monthlySponsorshipCents: currentState.monthlyCents,
      totalSponsorshipCents,
      oneTimeSponsorshipCents,
      monthlyRecurringSponsorshipCents,
      monthlyEstimatedSponsorsIncomeCents: currentState.monthlyCents,
      estimatedNextSponsorsPayoutCents: 0,
      totalSponsors: sponsors.length,
      publicSponsors: sponsors.length,
      privateSponsorsCount: 0,
      unknownPrivacySponsorsCount: 0,
      currency: collective.currency || "USD",
      goal: null,
    },
    series: {
      activeSponsors: activeSponsorsSeries,
      monthlySponsorship: monthlySponsorshipSeries,
      totalSponsorship: totalSponsorshipSeries,
    },
    sponsors,
  };
}

export async function syncOpenCollectiveSponsors(now = new Date(), previous = null) {
  try {
    const query = `query {
      collective(slug: "bevry") {
        name slug currency
        orders(limit: 100) { totalCount nodes { id createdAt status frequency totalAmount { value currency } fromAccount { name slug } } }
        transactions(limit: 100, type: CREDIT) { totalCount nodes { createdAt kind description amount { value currency } oppositeAccount { name slug } } }
        members(limit: 100) { totalCount nodes { role account { name slug } totalDonations { value currency } since } }
      }
    }`;
    const data = await openCollectiveGraphql("collective:bevry", query, {}, { cacheTtlMs: 6 * HOUR_MS });
    const collective = data?.collective;
    if (!collective) throw new Error("Open Collective returned no collective");
    const result = buildOpenCollectiveStats({ collective, now });
    console.log(`  open collective: active=${result.metrics.activeSponsors} monthlyCents=${result.metrics.monthlySponsorshipCents} totalCents=${result.metrics.totalSponsorshipCents} sponsors=${result.sponsors.length}`);
    return result;
  } catch (error) {
    console.warn(`  open collective sync failed: ${error?.message || error}`);
    if (previous?.sponsors?.opencollective) return { ...previous.sponsors.opencollective, reusedPreviousSnapshot: true };
    return null;
  }
}

export function parseThanksDevDonors(data, { thresholdCents = 100 } = {}) {
  const donors = (Array.isArray(data?.donors) ? data.donors : [])
    .filter((row) => Array.isArray(row) && row.length >= 3)
    .map(([platform, username, cents]) => ({
      platform: String(platform || ""),
      login: String(username || ""),
      cents: Math.max(0, Math.round(Number(cents) || 0)),
    }))
    .filter((donor) => donor.platform && donor.login);
  const positive = donors
    .filter((donor) => donor.cents > 0)
    .sort((a, b) => b.cents - a.cents || a.login.localeCompare(b.login));
  const qualifying = positive.filter((donor) => donor.cents >= thresholdCents);
  return {
    thresholdCents,
    totalCents: positive.reduce((sum, donor) => sum + donor.cents, 0),
    qualifyingCents: qualifying.reduce((sum, donor) => sum + donor.cents, 0),
    donorCount: positive.length,
    qualifyingDonorCount: qualifying.length,
    donors: positive.map((donor) => ({
      platform: donor.platform,
      login: donor.login,
      cents: donor.cents,
      url: `https://thanks.dev/d/${donor.platform}/${donor.login}`,
    })),
  };
}


function parseMetricNumber(value) {
  const match = String(value ?? "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([KMB])?/i);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const multiplier = { k: 1_000, m: 1_000_000, b: 1_000_000_000 }[String(match[2] || "").toLowerCase()] || 1;
  return Math.round(base * multiplier);
}

function parseJoinedDate(value) {
  const text = String(value ?? "").replace(/^Joined\s+/i, "");
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : null;
}

export function parseYouTubeAbout(html, channel) {
  const match = String(html || "").match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!match) throw new Error(`YouTube page for ${channel.id} has no ytInitialData`);
  const data = JSON.parse(match[1]);
  const stack = [data];
  let about = null;
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== "object") continue;
    if (node.aboutChannelViewModel) {
      about = node.aboutChannelViewModel;
      break;
    }
    for (const child of Object.values(node)) stack.push(child);
  }
  if (!about) throw new Error(`YouTube page for ${channel.id} has no aboutChannelViewModel`);
  const metadata = data.metadata?.channelMetadataRenderer || {};
  const canonicalUrl = about.canonicalChannelUrl ? String(about.canonicalChannelUrl).replace(/^http:/, "https:") : channel.url;
  return {
    id: channel.id,
    channelId: about.channelId || metadata.externalId || null,
    name: metadata.title || channel.name,
    handle: canonicalUrl.match(/@([^/?#]+)/)?.[0] || null,
    description: String(about.description || metadata.description || "").trim(),
    url: channel.url,
    canonicalUrl,
    subscribers: parseMetricNumber(about.subscriberCountText) ?? 0,
    videos: parseMetricNumber(about.videoCountText) ?? 0,
    views: parseMetricNumber(about.viewCountText) ?? 0,
    joinedAt: parseJoinedDate(about.joinedDateText?.content),
    country: about.country || null,
    status: "available",
    source: "youtube.com public channel about page",
  };
}


function parseYouTubeNumber(value) {
  const text = String(value ?? "").toLowerCase().replace(/,/g, "");
  const match = text.match(/([0-9]+(?:\.[0-9]+)?)\s*(thousand|million|billion|k|m|b)?/);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const multiplier = { k: 1_000, thousand: 1_000, m: 1_000_000, million: 1_000_000, b: 1_000_000_000, billion: 1_000_000_000 }[match[2] || ""] || 1;
  return Math.round(base * multiplier);
}

function collectYouTubeLockups(node, output = []) {
  if (!node || typeof node !== "object") return output;
  if (Array.isArray(node)) {
    for (const child of node) collectYouTubeLockups(child, output);
    return output;
  }
  if (node.lockupViewModel) output.push(node.lockupViewModel);
  for (const [key, value] of Object.entries(node)) {
    if (key === "lockupViewModel") continue;
    if (value && typeof value === "object") collectYouTubeLockups(value, output);
  }
  return output;
}

function findYouTubeContinuation(node) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findYouTubeContinuation(child);
      if (found) return found;
    }
    return null;
  }
  if (node.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token) {
    return node.continuationItemRenderer.continuationEndpoint.continuationCommand.token;
  }
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") {
      const found = findYouTubeContinuation(value);
      if (found) return found;
    }
  }
  return null;
}

function parseYouTubeVideoItem(item, channel, tab) {
  const id = item.contentId;
  if (!id) return null;
  if (item.contentType && item.contentType !== "LOCKUP_CONTENT_TYPE_VIDEO") return null;
  const meta = item.metadata?.lockupMetadataViewModel;
  const title = meta?.title?.content || "";
  const rows = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];
  const parts = rows.flatMap((row) => row.metadataParts || []);
  let views = null;
  let publishedText = null;
  for (const part of parts) {
    const label = String(part.accessibilityLabel || "");
    const text = String(part.text?.content || "");
    if (/views?/i.test(label) || (part.leadingIcon?.name === "PLAY_ARROW_OUTLINED" && /^[0-9.,]+[kmb]?$/i.test(text))) {
      const parsed = parseYouTubeNumber(label || text);
      if (parsed != null) views = parsed;
    } else if (/ago/i.test(label) || /ago/i.test(text)) {
      publishedText = text || label;
    }
  }
  return {
    id,
    channelId: channel.id,
    channelName: channel.name,
    title,
    url: `https://www.youtube.com/watch?v=${id}`,
    views,
    publishedText,
    tab,
  };
}

async function fetchYouTubeTabVideos(channel, tab) {
  const base = channel.fetchUrl.replace(/\/about$/, "");
  const pageUrl = `${base}/${tab}`;
  let html;
  try {
    const result = await cachedText(pageUrl, {
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: `youtube:videos:${channel.id}:${tab}`,
      timeoutMs: 40_000,
    });
    html = result.data;
  } catch {
    return [];
  }
  const match = String(html || "").match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!match) return [];
  const data = JSON.parse(match[1]);
  const selectedTab = data.contents?.twoColumnBrowseResultsRenderer?.tabs?.find((entry) => entry.tabRenderer?.selected);
  const expectedTitle = { videos: "Videos", shorts: "Shorts", streams: "Live" }[tab] || null;
  if (expectedTitle && selectedTab?.tabRenderer?.title !== expectedTitle) return [];
  const root = selectedTab?.tabRenderer?.content || data;
  const apiKey = String(html).match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || null;
  const clientVersion = String(html).match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || "2.20261222.00.00";
  const found = new Map();
  const collect = (source) => {
    for (const item of collectYouTubeLockups(source)) {
      const parsed = parseYouTubeVideoItem(item, channel, tab);
      if (parsed && !found.has(parsed.id)) found.set(parsed.id, parsed);
    }
  };
  collect(root);
  let token = findYouTubeContinuation(root);
  for (let page = 0; token && page < 30; page += 1) {
    if (!apiKey) break;
    const tokenHash = createHash("sha256").update(token).digest("hex").slice(0, 16);
    let response;
    try {
      const result = await cachedFetch(`https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
        body: JSON.stringify({
          context: { client: { clientName: "WEB", clientVersion, hl: "en", gl: "US" } },
          continuation: token,
        }),
        cacheTtlMs: 12 * HOUR_MS,
        cacheKey: `youtube:videos-cont:${channel.id}:${tab}:${tokenHash}`,
        timeoutMs: 30_000,
      });
      response = result.data;
    } catch {
      break;
    }
    collect(response);
    const next = findYouTubeContinuation(response);
    if (!next || next === token) break;
    token = next;
  }
  return [...found.values()];
}

function parseYouTubeFeedPosts(handle, items) {
  const posts = [];
  for (const item of items || []) {
    const post = item?.post;
    if (!post?.uri) continue;
    const rkey = String(post.uri).split("/").pop();
    posts.push({
      id: post.uri,
      uri: post.uri,
      url: `https://bsky.app/profile/${handle}/post/${rkey}`,
      text: String(post.record?.text || "").trim(),
      createdAt: post.record?.createdAt || null,
      likeCount: Number(post.likeCount) || 0,
      replyCount: Number(post.replyCount) || 0,
      repostCount: Number(post.repostCount) || 0,
      quoteCount: Number(post.quoteCount) || 0,
    });
  }
  return posts;
}

async function fetchBlueskyPosts(handle) {
  const posts = [];
  let cursor = null;
  for (let page = 0; page < 10; page += 1) {
    const url = `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(handle)}&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const { data } = await cachedFetch(url, {
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: `social:bluesky:feed:${handle}:${cursor ? createHash("sha256").update(cursor).digest("hex").slice(0, 16) : "first"}`,
      timeoutMs: 25_000,
    });
    const feed = Array.isArray(data?.feed) ? data.feed : [];
    posts.push(...parseYouTubeFeedPosts(handle, feed));
    if (!data?.cursor || feed.length === 0) break;
    cursor = data.cursor;
  }
  return posts;
}

async function fetchInaturalistObservations(login) {
  const observations = [];
  let totalResults = 0;
  for (let page = 1; page <= 10; page += 1) {
    const { data } = await cachedFetch(
      `https://api.inaturalist.org/v1/observations?user_login=${encodeURIComponent(login)}&per_page=200&page=${page}`,
      {
        cacheTtlMs: 12 * HOUR_MS,
        cacheKey: `social:inaturalist:observations:${login}:${page}`,
        timeoutMs: 30_000,
      },
    );
    totalResults = Number(data?.total_results) || totalResults;
    const results = Array.isArray(data?.results) ? data.results : [];
    for (const observation of results) {
      observations.push({
        id: observation.id,
        observedOn: observation.observed_on || null,
        speciesGuess: observation.species_guess || null,
        taxonName: observation.taxon?.name || null,
        commonName: observation.taxon?.preferred_common_name || null,
        iconicTaxon: observation.taxon?.iconic_taxon_name || null,
        placeGuess: observation.place_guess || null,
        qualityGrade: observation.quality_grade || null,
        photos: Array.isArray(observation.photos) ? observation.photos.length : 0,
        faves: Number(observation.faves_count) || 0,
        comments: Number(observation.comments_count) || 0,
        url: observation.uri || `https://www.inaturalist.org/observations/${observation.id}`,
      });
    }
    if (results.length < 200 || observations.length >= totalResults) break;
  }
  return { observations, totalResults };
}

export async function syncSocial(now = new Date(), previous = null) {
  const previousSocial = previous?.social || null;
  const youtubeChannels = [];
  for (const channel of YOUTUBE_CHANNELS) {
    try {
      const { data: html } = await cachedText(channel.fetchUrl, {
        cacheTtlMs: 12 * HOUR_MS,
        cacheKey: `youtube:about:${channel.id}`,
        timeoutMs: 40_000,
      });
      youtubeChannels.push(parseYouTubeAbout(html, channel));
    } catch (error) {
      const oldChannel = previousSocial?.youtube?.channels?.find((entry) => entry.id === channel.id);
      if (oldChannel) youtubeChannels.push({ ...oldChannel, reusedPreviousSnapshot: true });
      else youtubeChannels.push({ id: channel.id, name: channel.name, url: channel.url, status: "unavailable", error: String(error?.message || error).slice(0, 180) });
    }
  }
  const availableYouTube = youtubeChannels.filter((channel) => channel.status === "available");
  const youtubeVideos = [];
  const seenYouTubeVideoIds = new Set();
  for (const channel of youtubeChannels) {
    if (channel.status !== "available") continue;
    const config = YOUTUBE_CHANNELS.find((entry) => entry.id === channel.id);
    if (!config) continue;
    for (const tab of ["videos", "shorts", "streams"]) {
      let tabVideos = [];
      try {
        tabVideos = await fetchYouTubeTabVideos({ ...config, ...channel }, tab);
      } catch (error) {
        console.warn(`  youtube ${tab} lookup failed for ${channel.id}: ${error?.message || error}`);
      }
      for (const video of tabVideos) {
        if (seenYouTubeVideoIds.has(video.id)) continue;
        seenYouTubeVideoIds.add(video.id);
        youtubeVideos.push(video);
      }
    }
  }
  youtubeVideos.sort((a, b) => String(a.publishedText || "").localeCompare(String(b.publishedText || "")) || (b.views || 0) - (a.views || 0) || a.title.localeCompare(b.title));
  const previousYoutubeChannels = new Map((previousSocial?.youtube?.channels || []).map((entry) => [entry.id, entry]));
  for (const channel of youtubeChannels) {
    const previousChannel = previousYoutubeChannels.get(channel.id);
    if (previousChannel?.studio) channel.studio = previousChannel.studio;
    for (const key of ["youtubeChannelId", "history", "subscriberSeries", "historyVideosSeries", "historyViewsSeries", "videosByYear", "viewsByYear", "historyNote"]) {
      if (previousChannel?.[key] != null) channel[key] = previousChannel[key];
    }
  }
  const previousYoutubeVideos = new Map((previousSocial?.youtube?.videos || []).map((entry) => [entry.id, entry]));
  for (const video of youtubeVideos) {
    const previousVideo = previousYoutubeVideos.get(video.id);
    if (!previousVideo) continue;
    for (const key of ["publishedAt", "durationSeconds", "category", "youtubeChannelId"]) {
      if (previousVideo[key] != null) video[key] = previousVideo[key];
    }
  }
  const youtube = {
    status: availableYouTube.length ? "available" : "unavailable",
    channels: youtubeChannels,
    totals: {
      channels: availableYouTube.length,
      subscribers: availableYouTube.reduce((sum, channel) => sum + (Number(channel.subscribers) || 0), 0),
      videos: availableYouTube.reduce((sum, channel) => sum + (Number(channel.videos) || 0), 0),
      views: availableYouTube.reduce((sum, channel) => sum + (Number(channel.views) || 0), 0),
    },
    videos: youtubeVideos,
    videosListed: youtubeVideos.length,
    ...(previousSocial?.youtube?.studios ? { studios: previousSocial.youtube.studios } : {}),
    note: "Subscribers, videos, total views, and join dates come from each public YouTube channel about page. The videos list comes from the public Videos, Shorts, and Streams tabs. Historical subscriber snapshots, exact video publish dates, durations, and views are preserved from archived public channel pages and public video metadata. Owner-signed-in YouTube Studio insights supply 28-day views, watch time, subscribers, monthly audience, top content, and traffic sources.",
  };

  let twitch;
  try {
    const { data } = await cachedFetch("https://gql.twitch.tv/gql", {
      method: "POST",
      headers: {
        "Client-ID": "kimne78kx3ncx6brgo4mv6wki5h1ko",
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        {
          operationName: "ImpactChannel",
          variables: { login: "balupton" },
          query: "query ImpactChannel($login: String!) { user(login: $login) { id login displayName description createdAt followers { totalCount } } }",
        },
      ]),
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: "social:twitch:balupton",
      timeoutMs: 20_000,
    });
    const user = Array.isArray(data) ? data[0]?.data?.user : data?.data?.user;
    if (!user) throw new Error("Twitch returned no user for balupton");
    twitch = {
      status: "available",
      id: user.id || null,
      login: user.login || "balupton",
      name: user.displayName || "balupton",
      description: user.description || "",
      url: "https://www.twitch.tv/balupton",
      followers: Number(user.followers?.totalCount) || 0,
      createdAt: user.createdAt || null,
      note: "Current follower count from Twitch's public channel GraphQL response. Twitch exposes no historical follower series publicly.",
    };
    const previousTwitch = previousSocial?.twitch || {};
    for (const key of ["videos", "clips", "byYear", "recordedViews", "vodViews", "clipViews", "vodCount", "clipCount", "vodDurationSeconds", "clipDurationSeconds", "historyNote"]) {
      if (previousTwitch[key] != null) twitch[key] = previousTwitch[key];
    }
  } catch (error) {
    twitch = previousSocial?.twitch
      ? { ...previousSocial.twitch, reusedPreviousSnapshot: true }
      : { status: "unavailable", url: "https://www.twitch.tv/balupton", followers: null, error: String(error?.message || error).slice(0, 180) };
  }

  let bluesky;
  try {
    const { data } = await cachedFetch(BLUESKY_PROFILE_API, {
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: "social:bluesky:balupton",
      timeoutMs: 20_000,
    });
    if (!data?.did || data.error) throw new Error("Bluesky returned no profile for balupton.bsky.social");
    let postsList = previousSocial?.bluesky?.postsList || [];
    try {
      postsList = await fetchBlueskyPosts(data.handle || "balupton.bsky.social");
    } catch (error) {
      console.warn(`  bluesky posts lookup failed: ${error?.message || error}`);
    }
    const bskyPosts = postsList.slice(0, Math.max(postsList.length, Math.max(0, Number(data.postsCount) || 0)));
    const bskyLikes = bskyPosts.reduce((sum, post) => sum + (Number(post.likeCount) || 0), 0);
    const bskyReplies = bskyPosts.reduce((sum, post) => sum + (Number(post.replyCount) || 0), 0);
    const bskyReposts = bskyPosts.reduce((sum, post) => sum + (Number(post.repostCount) || 0), 0);
    const bskyQuotes = bskyPosts.reduce((sum, post) => sum + (Number(post.quoteCount) || 0), 0);
    const bskyEngagementTotal = bskyLikes + bskyReplies + bskyReposts + bskyQuotes;
    bluesky = {
      status: "available",
      did: data.did,
      handle: data.handle || "balupton.bsky.social",
      name: data.displayName || "Benjamin Lupton",
      description: data.description || "",
      url: BLUESKY_PROFILE_URL,
      followers: Math.max(0, Number(data.followersCount) || 0),
      follows: Math.max(0, Number(data.followsCount) || 0),
      posts: Math.max(0, Number(data.postsCount) || 0),
      postsList: bskyPosts,
      engagement: {
        likes: bskyLikes,
        replies: bskyReplies,
        reposts: bskyReposts,
        quotes: bskyQuotes,
        total: bskyEngagementTotal,
        averagePerPost: bskyPosts.length ? Math.round((bskyEngagementTotal / bskyPosts.length) * 100) / 100 : 0,
      },
      createdAt: data.createdAt || null,
      note: "Current follower, following, and post counts from the public AT Protocol profile API, with all public posts from getAuthorFeed and engagement totals from those posts. Bluesky exposes no public historical series.",
    };
  } catch (error) {
    bluesky = previousSocial?.bluesky
      ? { ...previousSocial.bluesky, reusedPreviousSnapshot: true }
      : { status: "unavailable", url: BLUESKY_PROFILE_URL, followers: null, posts: null, error: String(error?.message || error).slice(0, 180) };
  }

  let inaturalist;
  try {
    const { data } = await cachedFetch(INATURALIST_USER_API, {
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: "social:inaturalist:balupton",
      timeoutMs: 20_000,
    });
    const user = Array.isArray(data?.results) ? data.results[0] : null;
    if (!user) throw new Error("iNaturalist returned no user for balupton");
    let observationsList = previousSocial?.inaturalist?.observationsList || [];
    let observationsTotal = Math.max(0, Number(user.observations_count) || 0);
    try {
      const fetched = await fetchInaturalistObservations(user.login || "balupton");
      observationsList = fetched.observations;
      observationsTotal = fetched.totalResults || observationsTotal;
    } catch (error) {
      console.warn(`  iNaturalist observations lookup failed: ${error?.message || error}`);
    }
    const iNatPhotos = observationsList.reduce((sum, observation) => sum + (Number(observation.photos) || 0), 0);
    const iNatFaves = observationsList.reduce((sum, observation) => sum + (Number(observation.faves) || 0), 0);
    const iNatComments = observationsList.reduce((sum, observation) => sum + (Number(observation.comments) || 0), 0);
    const iNatEngagementTotal = iNatFaves + iNatComments;
    const iNatYears = new Map();
    const iNatSpecies = new Set();
    for (const observation of observationsList) {
      const year = String(observation.observedOn || "").slice(0, 4);
      if (year) iNatYears.set(year, (iNatYears.get(year) || 0) + 1);
      if (observation.taxonName) iNatSpecies.add(observation.taxonName);
    }
    inaturalist = {
      status: "available",
      id: user.id || null,
      login: user.login || "balupton",
      name: user.name || "Benjamin Lupton",
      url: INATURALIST_PROFILE_URL,
      observationsList,
      observationsTotal,
      engagement: {
        photos: iNatPhotos,
        faves: iNatFaves,
        comments: iNatComments,
        total: iNatEngagementTotal,
        averageFavesPerObservation: observationsList.length ? Math.round((iNatFaves / observationsList.length) * 100) / 100 : 0,
        averageCommentsPerObservation: observationsList.length ? Math.round((iNatComments / observationsList.length) * 100) / 100 : 0,
      },
      speciesObservedListed: iNatSpecies.size,
      observationsByYear: [...iNatYears.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, count]) => ({ year, count })),
      observations: Math.max(0, Number(user.observations_count) || 0),
      identifications: Math.max(0, Number(user.identifications_count) || 0),
      species: Math.max(0, Number(user.species_count) || 0),
      activity: Math.max(0, Number(user.activity_count) || 0),
      journalPosts: Math.max(0, Number(user.journal_posts_count) || 0),
      createdAt: user.created_at || null,
      note: "Current observation, identification, species, and activity totals from the public iNaturalist users API. No historical series is exposed.",
    };
  } catch (error) {
    inaturalist = previousSocial?.inaturalist
      ? { ...previousSocial.inaturalist, reusedPreviousSnapshot: true }
      : { status: "unavailable", url: INATURALIST_PROFILE_URL, observations: null, species: null, error: String(error?.message || error).slice(0, 180) };
  }

  let medium;
  try {
    const { data: xml } = await cachedText(MEDIUM_FEED_URL, {
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: "social:medium:balupton:rss",
      timeoutMs: 30_000,
    });
    const items = [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => {
      const block = match[1];
      const pick = (tag) => {
        const found = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i"));
        return found ? found[1].trim() : null;
      };
      const pubDate = pick("pubDate");
      const published = pubDate ? Date.parse(pubDate) : NaN;
      return {
        title: pick("title"),
        url: pick("link"),
        publishedAt: Number.isFinite(published) ? new Date(published).toISOString() : null,
      };
    });
    const dates = items.map((item) => item.publishedAt).filter(Boolean).sort();
    const previousMedium = previousSocial?.medium || {};
    const previousMediumStats = previousMedium.articleStats
      ? {
          statsStatus: previousMedium.statsStatus || "owner-verified",
          statsObservedAt: previousMedium.statsObservedAt || null,
          statsSource: previousMedium.statsSource || null,
          followers: previousMedium.followers ?? null,
          followersDeltaLastMonth: previousMedium.followersDeltaLastMonth ?? null,
          emailSubscribers: previousMedium.emailSubscribers ?? null,
          emailSubscribersDeltaLastMonth: previousMedium.emailSubscribersDeltaLastMonth ?? null,
          audienceSince: previousMedium.audienceSince || null,
          articleStats: previousMedium.articleStats,
          statsSummary: previousMedium.statsSummary || null,
          exportSummary: previousMedium.exportSummary || null,
        }
      : {};
    medium = {
      status: "partial",
      label: "Medium",
      handle: "balupton",
      url: MEDIUM_PROFILE_URL,
      feedUrl: MEDIUM_FEED_URL,
      recentArticleCount: items.length,
      recentArticles: items,
      latestPublishedAt: dates.length ? dates[dates.length - 1] : null,
      followers: previousMediumStats.followers ?? null,
      ...previousMediumStats,
      note: previousMediumStats.articleStats
        ? "Owner-verified Medium creator Stats and Audience data plus the public RSS feed (latest 10 stories). Article views, reads, followers, and email subscribers come from the signed-in Medium stats pages; the Medium export provides export counts."
        : "Medium's public RSS feed exposes the latest 10 stories and publish dates. Follower, subscriber, article, view, and read totals need Medium creator stats access and are not estimated.",
    };
  } catch (error) {
    medium = previousSocial?.medium
      ? { ...previousSocial.medium, reusedPreviousSnapshot: true }
      : { status: "unavailable", label: "Medium", url: MEDIUM_PROFILE_URL, feedUrl: MEDIUM_FEED_URL, recentArticleCount: 0, recentArticles: [], latestPublishedAt: null, followers: null, error: String(error?.message || error).slice(0, 180) };
  }

  const profiles = [
    ...SOCIAL_PROFILES,
    ...youtubeChannels.map((channel) => ({
      id: `youtube-${channel.id}`,
      platform: "YouTube",
      label: channel.name,
      url: channel.url,
      metric: "subscribers",
    })),
  ];
  return {
    generatedAt: now.toISOString(),
    youtube,
    twitch,
    medium,
    bluesky,
    inaturalist,
    profiles,
  };
}

function buildGistsSection(apiGists, profileMeta, now, previous = null) {
  const previousById = new Map((previous?.gists?.gistsList || []).map((gist) => [gist.id, gist]));
  const gistsList = apiGists.map((gist) => {
    const files = Object.entries(gist.files || {}).map(([name, file]) => ({
      name,
      language: file.language || null,
      size: Number(file.size) || 0,
    }));
    const meta = profileMeta[gist.id] || previousById.get(gist.id) || { stars: 0, forks: 0 };
    return {
      id: gist.id,
      description: gist.description || Object.keys(gist.files || {})[0] || "Untitled gist",
      url: gist.html_url || `https://gist.github.com/balupton/${gist.id}`,
      createdAt: gist.created_at || null,
      updatedAt: gist.updated_at || null,
      public: gist.public !== false,
      filesCount: files.length,
      filesList: files,
      comments: Number(gist.comments) || 0,
      stars: Number(meta.stars) || 0,
      forks: Number(meta.forks) || 0,
    };
  });
  gistsList.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")) || a.id.localeCompare(b.id));
  const languages = new Set();
  for (const gist of gistsList) for (const file of gist.filesList) if (file.language) languages.add(file.language);
  const yearMap = new Map();
  for (const gist of gistsList) {
    const year = String(gist.createdAt || "").slice(0, 4);
    if (!year) continue;
    if (!yearMap.has(year)) yearMap.set(year, { year, gists: 0, files: 0, comments: 0, stars: 0, forks: 0 });
    const row = yearMap.get(year);
    row.gists += 1;
    row.files += gist.filesCount;
    row.comments += gist.comments;
    row.stars += gist.stars;
    row.forks += gist.forks;
  }
  let cumulativeGists = 0;
  let cumulativeFiles = 0;
  const byYear = [...yearMap.values()].sort((a, b) => a.year.localeCompare(b.year)).map((row) => {
    cumulativeGists += row.gists;
    cumulativeFiles += row.files;
    return { ...row, cumulativeGists, cumulativeFiles };
  });
  const createdDates = gistsList.map((gist) => gist.createdAt).filter(Boolean).sort();
  const updatedDates = gistsList.map((gist) => gist.updatedAt).filter(Boolean).sort();
  const talkTrainingPattern = /talk|train|workshop|presentation|presenting|speaker|conference|meetup|lesson|course/i;
  const talkTrainingGists = gistsList.filter((gist) => talkTrainingPattern.test(gist.description + " " + gist.filesList.map((file) => file.name).join(" ")) && !/lecture 4|adamiyyah|is_present|youtube timestamps/i.test(gist.description));
  const totalFiles = gistsList.reduce((sum, gist) => sum + gist.filesCount, 0);
  const totalComments = gistsList.reduce((sum, gist) => sum + gist.comments, 0);
  const totalStars = gistsList.reduce((sum, gist) => sum + gist.stars, 0);
  const totalForks = gistsList.reduce((sum, gist) => sum + gist.forks, 0);
  return {
    generatedAt: now.toISOString(),
    source: {
      profileUrl: "https://gist.github.com/balupton",
      apiUrl: "https://api.github.com/users/balupton/gists",
      note: "Public GitHub Gists API (all public gists, files, comments, creation/update dates) plus public gist pages for star/fork counts.",
    },
    metrics: {
      gists: gistsList.length,
      files: totalFiles,
      comments: totalComments,
      stars: totalStars,
      forks: totalForks,
      languages: languages.size,
      talkTrainingGists: talkTrainingGists.length,
      earliestCreatedAt: createdDates[0] || null,
      latestCreatedAt: createdDates.at(-1) || null,
      latestUpdatedAt: updatedDates.at(-1) || null,
      averageFilesPerGist: gistsList.length ? Math.round((totalFiles / gistsList.length) * 100) / 100 : 0,
      averageStarsPerGist: gistsList.length ? Math.round((totalStars / gistsList.length) * 100) / 100 : 0,
    },
    series: { byYear },
    gistsList,
    note: "All public gists for balupton. Star/fork totals are current public counts attributed to each gist's creation year, not historical snapshots. Some listed gists are talk/training notes and resources.",
  };
}

export async function syncGists(now = new Date(), previous = null) {
  try {
    const apiGists = [];
    let page = 1;
    while (page <= 10) {
      const { data } = await githubFetch(`/users/balupton/gists?per_page=100&page=${page}`, { cacheTtlMs: 6 * HOUR_MS });
      const batch = Array.isArray(data) ? data : [];
      if (!batch.length) break;
      apiGists.push(...batch);
      if (batch.length < 100) break;
      page += 1;
    }
    if (!apiGists.length) throw new Error("gist API returned no gists");
    const profileMeta = {};
    let profilePage = 1;
    let hasNext = true;
    while (hasNext && profilePage <= 50) {
      try {
        const { data: html } = await cachedText(`https://gist.github.com/balupton?page=${profilePage}`, {
          cacheTtlMs: 6 * HOUR_MS,
          cacheKey: `gists:profile:${profilePage}`,
          headers: { Accept: "text/html" },
        });
        const blocks = String(html || "").split('<div class="gist-snippet">').slice(1);
        for (const block of blocks) {
          const idMatch = block.match(/href="\/balupton\/([a-f0-9]+)(?:\/forks|\/stargazers|#comments|")/);
          if (!idMatch) continue;
          const id = idMatch[1];
          const forks = Number((block.match(/([0-9,]+)\s*forks?/) || [])[1]?.replaceAll(",", "")) || 0;
          const stars = Number((block.match(/([0-9,]+)\s*stars?/) || [])[1]?.replaceAll(",", "")) || 0;
          profileMeta[id] = { stars, forks };
        }
        hasNext = new RegExp(`href="https://gist.github.com/balupton\\?page=${profilePage + 1}"`).test(String(html || ""));
        profilePage += 1;
      } catch (error) {
        console.warn(`  gist profile page ${profilePage} failed: ${error?.message || error}`);
        break;
      }
    }
    return buildGistsSection(apiGists, profileMeta, now, previous);
  } catch (error) {
    console.warn(`  gists sync failed: ${error?.message || error}`);
    if (previous?.gists) return { ...previous.gists, reusedPreviousSnapshot: true };
    return null;
  }
}

export async function syncCrates(now = new Date(), previous = null) {
  try {
    const crates = [];
    let page = 1;
    let total = 0;
    do {
      const { data } = await cachedFetch(`${CRATES_API}/crates?user_id=${CRATES_USER_ID}&per_page=100&page=${page}`, {
        cacheTtlMs: 12 * HOUR_MS,
        cacheKey: `crates:user:${CRATES_USER_ID}:page:${page}`,
        timeoutMs: 30_000,
      });
      const batch = Array.isArray(data?.crates) ? data.crates : [];
      total = Number(data?.meta?.total) || batch.length;
      crates.push(...batch);
      if (!data?.meta?.next_page || batch.length === 0) break;
      page += 1;
    } while (page <= 10 && crates.length < total);

    const packages = [];
    const yearlyDownloads = new Map();
    let downloadsThrough = null;
    for (const crate of crates) {
      let history = [];
      try {
        const { data } = await cachedFetch(`${CRATES_API}/crates/${crate.id}/downloads`, {
          cacheTtlMs: 12 * HOUR_MS,
          cacheKey: `crates:downloads:${crate.id}`,
          timeoutMs: 30_000,
        });
        history = Array.isArray(data?.version_downloads) ? data.version_downloads : [];
        for (const point of history) {
          const date = String(point?.date || "");
          const year = date.slice(0, 4);
          const downloads = Math.max(0, Number(point?.downloads) || 0);
          if (!year || !downloads) continue;
          yearlyDownloads.set(year, (yearlyDownloads.get(year) || 0) + downloads);
          if (!downloadsThrough || date > downloadsThrough) downloadsThrough = date;
        }
      } catch {
        // Keep the crate totals from the list response even if per-day history is unavailable.
      }
      packages.push({
        id: crate.id,
        name: crate.name,
        description: crate.description || "",
        url: `https://crates.io/crates/${crate.name}`,
        repository: crate.repository || null,
        createdAt: crate.created_at || null,
        updatedAt: crate.updated_at || null,
        versions: Number(crate.num_versions) || 0,
        downloads: Math.max(0, Number(crate.downloads) || 0),
        recentDownloads: Math.max(0, Number(crate.recent_downloads) || 0),
      });
    }
    packages.sort((a, b) => b.downloads - a.downloads || a.name.localeCompare(b.name));
    const currentYear = now.getUTCFullYear();
    const packageYears = new Map();
    for (const pkg of packages) {
      const year = yearOf(pkg.createdAt);
      if (year) packageYears.set(year, (packageYears.get(year) || 0) + 1);
    }
    const allTimeDownloads = packages.reduce((sum, pkg) => sum + pkg.downloads, 0);
    const yearKeys = [...yearlyDownloads.keys()].map(Number).filter(Number.isFinite);
    const firstYear = Math.min(
      ...[[...packageYears.keys()].map(Number), ...yearKeys, currentYear].flat().filter(Number.isFinite),
    );
    const packageSeries = [];
    const downloadSeries = [];
    let packageCumulative = 0;
    let downloadCumulative = 0;
    let unallocatedDownloads = Math.max(0, allTimeDownloads - [...yearlyDownloads.values()].reduce((sum, value) => sum + value, 0));
    for (let year = firstYear; year <= currentYear; year += 1) {
      const key = String(year);
      const addedPackages = packageYears.get(key) || 0;
      packageCumulative += addedPackages;
      let addedDownloads = yearlyDownloads.get(key) || 0;
      if (year === currentYear) addedDownloads += unallocatedDownloads;
      downloadCumulative += addedDownloads;
      packageSeries.push({ year: key, count: packageCumulative, added: addedPackages });
      downloadSeries.push({ year: key, downloads: downloadCumulative, added: addedDownloads });
    }
    const result = {
      label: "Rust crates",
      title: "Bevry and Benjamin Lupton Rust crates",
      generatedAt: now.toISOString(),
      source: {
        url: `https://crates.io/users/${CRATES_USER_ID}`,
        apiUrl: `${CRATES_API}/crates?user_id=${CRATES_USER_ID}`,
        user: { id: CRATES_USER_ID, login: "balupton", name: "Benjamin Lupton" },
      },
      metrics: {
        crates: packages.length,
        allTimeDownloads,
        recentDownloads: packages.reduce((sum, pkg) => sum + pkg.recentDownloads, 0),
        recentDownloadsPeriod: "last 90 days",
        versions: packages.reduce((sum, pkg) => sum + pkg.versions, 0),
        downloadsThrough: downloadsThrough || now.toISOString().slice(0, 10),
      },
      series: {
        packages: packageSeries,
        allTimeDownloads: downloadSeries,
      },
      packages,
      methodology: {
        crates: "Crates owned by the crates.io user balupton (id 437022).",
        recentDownloads: "Sum of crates.io recent_downloads (rolling 90-day window).",
        allTimeDownloads: "Sum of crates.io crate downloads; yearly series aggregates crates.io version_downloads by date.",
        historicalSeries: "crates.io exposes download history only from crate publication (2026), so the series starts at the first crate year.",
      },
    };
    console.log(`  crates: crates=${result.metrics.crates} totalDownloads=${result.metrics.allTimeDownloads} recentDownloads=${result.metrics.recentDownloads}`);
    return result;
  } catch (error) {
    console.warn(`  crates sync failed: ${error?.message || error}`);
    if (previous?.crates) return { ...previous.crates, reusedPreviousSnapshot: true };
    return null;
  }
}

async function readWranglerOAuthToken() {
  try {
    const configPath = resolve(process.env.HOME || "", ".wrangler/config/default.toml");
    const text = await readFile(configPath, "utf8");
    const match = text.match(/oauth_token\s*=\s*"([^"]+)"/);
    return match?.[1] || null;
  } catch {
    return null;
  }
}

export async function syncCloudflare(now = new Date(), previous = null) {
  try {
    const token = process.env.CLOUDFLARE_API_TOKEN || (await readWranglerOAuthToken());
    if (!token) throw new Error("CLOUDFLARE_API_TOKEN is missing and no local wrangler OAuth token was found");
    const authHeaders = { Authorization: `Bearer ${token}` };
    const { data: zonesData } = await cachedFetch(`${CLOUDFLARE_API}/zones?per_page=100`, {
      headers: authHeaders,
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: "cloudflare:zones",
      timeoutMs: 30_000,
    });
    if (!zonesData?.success) throw new Error(`Cloudflare zones lookup failed: ${JSON.stringify(zonesData?.errors || []).slice(0, 180)}`);
    const zones = (zonesData.result || []).filter((zone) => zone.status === "active").map((zone) => ({ id: zone.id, name: zone.name, status: zone.status }));
    if (!zones.length) throw new Error("Cloudflare returned no active zones");

    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
    const start = new Date(end.getTime() - 27 * DAY_MS);
    const toDate = end.toISOString().slice(0, 10);
    const fromDate = start.toISOString().slice(0, 10);
    const days = 28;
    const dateMs = (value) => Date.parse(`${value}T00:00:00Z`);
    const graphql = async (cacheKey, query, variables) => {
      const { data } = await fetchJson(`${CLOUDFLARE_API}/graphql`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables }),
        timeoutMs: 30_000,
      });
      if (data?.errors?.length) throw new Error(`Cloudflare GraphQL error: ${String(data.errors[0]?.message || "unknown").slice(0, 180)}`);
      return data?.data?.viewer;
    };
    const zoneQuery = "query($zoneTag:String!,$from:Date!,$to:Date!){viewer{zones(filter:{zoneTag:$zoneTag}){httpRequests1dGroups(limit:1000,filter:{date_geq:$from,date_leq:$to}){dimensions{date} sum{requests pageViews bytes} uniq{uniques}}}}}";
    const fillSeriesGaps = (series) => {
      if (!series.length) return [];
      const byDate = new Map(series.map((day) => [day.date, day]));
      const out = [];
      const first = dateMs(series[0].date);
      const last = dateMs(series.at(-1).date);
      for (let time = first; time <= last; time += DAY_MS) {
        const date = new Date(time).toISOString().slice(0, 10);
        out.push(byDate.get(date) || { date, requests: 0, pageViews: 0, bytes: 0, uniqueVisitorDays: 0 });
      }
      return out;
    };
    const parseGroups = (groups) => {
      const byDate = new Map();
      for (const group of groups || []) {
        const date = group.dimensions?.date;
        if (!date) continue;
        byDate.set(date, {
          date,
          requests: Number(group.sum?.requests) || 0,
          pageViews: Number(group.sum?.pageViews) || 0,
          bytes: Number(group.sum?.bytes) || 0,
          uniqueVisitorDays: Number(group.uniq?.uniques) || 0,
        });
      }
      return fillSeriesGaps([...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)));
    };
    const fetchZoneHistory = async (zone) => {
      const candidates = [363, 360, 357, 350, 343, 336, 329];
      let lastError = null;
      for (const backDays of candidates) {
        const historyStart = new Date(end.getTime() - backDays * DAY_MS).toISOString().slice(0, 10);
        try {
          const viewer = await graphql(
            `zone:${zone.id}:history:${historyStart}:${toDate}`,
            zoneQuery,
            { zoneTag: zone.id, from: historyStart, to: toDate },
          );
          const series = parseGroups(viewer?.zones?.[0]?.httpRequests1dGroups || []);
          if (series.length) return { series, from: historyStart, to: toDate, requestedDays: backDays + 1 };
        } catch (error) {
          lastError = error;
        }
      }
      if (lastError) throw lastError;
      return { series: [], from: toDate, to: toDate, requestedDays: 1 };
    };

    const newZoneSeries = new Map();
    for (const zone of zones) {
      const fetched = await fetchZoneHistory(zone);
      newZoneSeries.set(zone.name, fetched.series);
    }

    // Merge previous stored history with freshly fetched days so days that roll out of
    // Cloudflare's free retention window remain preserved in the snapshot.
    const previousHistory = previous?.cloudflare?.history || null;
    const previousDaily = new Map((previousHistory?.series?.daily || []).map((day) => [day.date, day]));
    const previousZoneByName = new Map((previousHistory?.zones || []).map((zone) => [zone.name, zone]));
    const mergedZoneSeries = new Map();
    for (const zone of zones) {
      const byDate = new Map();
      for (const day of previousZoneByName.get(zone.name)?.series || []) if (day?.date) byDate.set(day.date, { ...day });
      for (const day of newZoneSeries.get(zone.name) || []) if (day?.date) byDate.set(day.date, { ...day });
      mergedZoneSeries.set(zone.name, fillSeriesGaps([...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))));
    }
    const allHistoryDates = new Set([...previousDaily.keys()]);
    for (const series of newZoneSeries.values()) for (const day of series) allHistoryDates.add(day.date);
    const historyDaily = [];
    for (const date of [...allHistoryDates].sort()) {
      if (newZoneSeries.size && [...newZoneSeries.values()].some((series) => series.some((day) => day.date === date))) {
        const day = { date, requests: 0, pageViews: 0, bytes: 0, uniqueVisitorDays: 0 };
        for (const zone of zones) {
          const match = (newZoneSeries.get(zone.name) || []).find((entry) => entry.date === date);
          if (match) {
            day.requests += match.requests;
            day.pageViews += match.pageViews;
            day.bytes += match.bytes;
            day.uniqueVisitorDays += match.uniqueVisitorDays;
          }
        }
        historyDaily.push(day);
      } else if (previousDaily.has(date)) {
        historyDaily.push(previousDaily.get(date));
      }
    }
    const historyFrom = historyDaily[0]?.date || fromDate;
    const historyTo = historyDaily.at(-1)?.date || toDate;
    const historyDays = Math.max(1, Math.round((dateMs(historyTo) - dateMs(historyFrom)) / DAY_MS) + 1);
    const historyTotals = {
      zones: zones.length,
      requests: historyDaily.reduce((sum, day) => sum + (Number(day.requests) || 0), 0),
      pageViews: historyDaily.reduce((sum, day) => sum + (Number(day.pageViews) || 0), 0),
      bytes: historyDaily.reduce((sum, day) => sum + (Number(day.bytes) || 0), 0),
      uniqueVisitorDays: historyDaily.reduce((sum, day) => sum + (Number(day.uniqueVisitorDays) || 0), 0),
    };
    const zoneHistory = zones.map((zone) => {
      const series = mergedZoneSeries.get(zone.name) || [];
      const totals = {
        requests: series.reduce((sum, day) => sum + (Number(day.requests) || 0), 0),
        pageViews: series.reduce((sum, day) => sum + (Number(day.pageViews) || 0), 0),
        bytes: series.reduce((sum, day) => sum + (Number(day.bytes) || 0), 0),
        uniqueVisitorDays: series.reduce((sum, day) => sum + (Number(day.uniqueVisitorDays) || 0), 0),
      };
      const peakDay = series.reduce((best, day) => (!best || (Number(day.requests) || 0) > (Number(best.requests) || 0) ? day : best), null);
      const zoneFrom = series[0]?.date || historyFrom;
      const zoneTo = series.at(-1)?.date || historyTo;
      const zoneDays = Math.max(1, Math.round((dateMs(zoneTo) - dateMs(zoneFrom)) / DAY_MS) + 1);
      return {
        name: zone.name,
        id: zone.id,
        from: zoneFrom,
        to: zoneTo,
        days: zoneDays,
        recordedDays: series.length,
        activeDays: series.filter((day) => (Number(day.requests) || 0) > 0).length,
        ...totals,
        averageDailyUniqueVisitors: Math.round(totals.uniqueVisitorDays / zoneDays),
        peakDay: peakDay ? { date: peakDay.date, requests: Number(peakDay.requests) || 0, pageViews: Number(peakDay.pageViews) || 0 } : null,
        series,
      };
    }).sort((a, b) => b.requests - a.requests);

    // Existing 28-day window metrics are derived from the same fetched series.
    const dailyMap = new Map();
    const zoneSummaries = [];
    for (const zone of zones) {
      const groups = (newZoneSeries.get(zone.name) || []).filter((day) => day.date >= fromDate && day.date <= toDate);
      const summary = { name: zone.name, requests: 0, pageViews: 0, bytes: 0, uniqueVisitorDays: 0 };
      for (const day of groups) {
        summary.requests += day.requests;
        summary.pageViews += day.pageViews;
        summary.bytes += day.bytes;
        summary.uniqueVisitorDays += day.uniqueVisitorDays;
        const aggregate = dailyMap.get(day.date) || { date: day.date, requests: 0, pageViews: 0, bytes: 0, uniqueVisitorDays: 0 };
        aggregate.requests += day.requests;
        aggregate.pageViews += day.pageViews;
        aggregate.bytes += day.bytes;
        aggregate.uniqueVisitorDays += day.uniqueVisitorDays;
        dailyMap.set(day.date, aggregate);
      }
      zoneSummaries.push(summary);
    }
    const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    const totals = {
      zones: zones.length,
      requests: daily.reduce((sum, day) => sum + day.requests, 0),
      pageViews: daily.reduce((sum, day) => sum + day.pageViews, 0),
      bytes: daily.reduce((sum, day) => sum + day.bytes, 0),
      uniqueVisitorDays: daily.reduce((sum, day) => sum + day.uniqueVisitorDays, 0),
    };

    let worker = null;
    try {
      const account = zonesData.result?.[0]?.account?.id;
      if (account) {
        const viewer = await graphql(
          `worker:impact:${fromDate}:${toDate}`,
          "query($account:String!,$from:Date!,$to:Date!){viewer{accounts(filter:{accountTag:$account}){workersInvocationsAdaptive(limit:1000,filter:{date_geq:$from,date_leq:$to}){dimensions{date scriptName} sum{requests errors subrequests}}}}}",
          { account, from: fromDate, to: toDate },
        );
        const rows = (viewer?.accounts?.[0]?.workersInvocationsAdaptive || []).filter((row) => row.dimensions?.scriptName === "impact");
        worker = {
          scriptName: "impact",
          requests: rows.reduce((sum, row) => sum + (Number(row.sum?.requests) || 0), 0),
          errors: rows.reduce((sum, row) => sum + (Number(row.sum?.errors) || 0), 0),
          subrequests: rows.reduce((sum, row) => sum + (Number(row.sum?.subrequests) || 0), 0),
        };
      }
    } catch {
      worker = previous?.cloudflare?.worker || null;
    }

    const result = {
      generatedAt: now.toISOString(),
      source: {
        url: "https://dash.cloudflare.com",
        apiUrl: "https://api.cloudflare.com/client/v4/graphql",
        accountId: zonesData.result?.[0]?.account?.id || null,
        zones: zones.map((zone) => ({ id: zone.id, name: zone.name })),
      },
      period: { from: fromDate, to: toDate, days },
      metrics: {
        ...totals,
        averageDailyUniqueVisitors: Math.round(totals.uniqueVisitorDays / days),
        workerRequests: worker?.requests ?? null,
        workerErrors: worker?.errors ?? null,
      },
      series: { daily },
      zones: zoneSummaries.sort((a, b) => b.requests - a.requests),
      worker,
      history: {
        period: { from: historyFrom, to: historyTo, days: historyDays },
        metrics: {
          ...historyTotals,
          averageDailyUniqueVisitors: Math.round(historyTotals.uniqueVisitorDays / historyDays),
        },
        series: { daily: historyDaily },
        zones: zoneHistory,
      },
      methodology: {
        requests: "Sum of Cloudflare zone HTTP requests across active zones for the 28-day window.",
        pageViews: "Sum of Cloudflare zone page views across active zones for the 28-day window.",
        uniques: "Cloudflare reports one uniq count per zone per day. uniqueVisitorDays sums those daily counts across zones; averageDailyUniqueVisitors divides by the 28 days.",
        history: "Cloudflare httpRequests1dGroups daily zone analytics over the maximum available retention window (up to 52 weeks), merged with previously stored days so older history persists as the retention window rolls forward.",
        worker: "Workers analytics for the impact script across the same 28-day window, when the token can read account analytics.",
      },
    };
    console.log(`  cloudflare: zones=${totals.zones} requests=${totals.requests} pageViews=${totals.pageViews} avgDailyUniques=${result.metrics.averageDailyUniqueVisitors} historyDays=${historyDays} historyRequests=${historyTotals.requests}`);
    return result;
  } catch (error) {
    console.warn(`  cloudflare sync failed: ${error?.message || error}`);
    if (previous?.cloudflare) return { ...previous.cloudflare, reusedPreviousSnapshot: true };
    return null;
  }
}function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function billingYear(issued) {
  const text = String(issued || "");
  const iso = text.match(/^(\d{4})/);
  if (iso) return iso[1];
  const parsed = Date.parse(text);
  if (Number.isFinite(parsed)) return String(new Date(parsed).getUTCFullYear());
  const any = text.match(/(\d{4})/);
  return any ? any[1] : "unknown";
}

export function summarizeBillingData({ entities, invoices, services }) {
  const rows = Object.values(invoices || {});
  // Group by project relation, not billing entity: some Bevry Pty Ltd invoices were non-Bevry
  // client consulting, and sole-trader invoices include plenty of non-Bevry work.
  // Bevry projects = recorded Sponsorship invoices for DocPad/Bevry; everything else is non-Bevry.
  const isBevryProjectInvoice = (invoice) => {
    if (String(invoice.provider || "") !== "bevry") return false;
    const labels = (invoice.services || []).map((key) => services?.[key] || String(key));
    return labels.includes("Sponsorship");
  };
  const allInvoiceYears = rows
    .map((invoice) => Number(billingYear(invoice.issued)))
    .filter((year) => Number.isFinite(year) && year > 0);
  const careerFirstYear = allInvoiceYears.length ? Math.min(...allInvoiceYears) : null;
  const careerLastYear = allInvoiceYears.length ? Math.max(...allInvoiceYears) : null;
  const careerYears = careerFirstYear != null && careerLastYear != null ? careerLastYear - careerFirstYear + 1 : 0;
  const groups = {
    bevry: {
      label: "Bevry",
      projectScope: "bevry",
      match: isBevryProjectInvoice,
    },
    consulting: {
      label: "Consulting",
      projectScope: "non-bevry",
      match: (invoice) => !isBevryProjectInvoice(invoice),
    },
    balupton: {
      label: "balupton",
      projectScope: "all",
      match: () => true,
    },
  };
  const providers = {};
  for (const [id, group] of Object.entries(groups)) {
    const list = rows.filter(group.match);
    const sourceProviderIds = [...new Set(list.map((invoice) => invoice.provider).filter(Boolean))].sort();
    const byCurrency = {};
    const byYear = new Map();
    const byService = {};
    const serviceByYear = new Map();
    const clients = new Set();
    const clientFirstYear = new Map();
    for (const invoice of list) {
      const currency = String(invoice.currency || "unknown");
      const amount = Number(invoice.amount) || 0;
      const paid = Boolean(invoice.paid);
      const currencyRow = byCurrency[currency] || { invoices: 0, total: 0, paidTotal: 0, unpaidTotal: 0, unpaidInvoices: 0 };
      currencyRow.invoices += 1;
      currencyRow.total += amount;
      if (paid) currencyRow.paidTotal += amount;
      else {
        currencyRow.unpaidTotal += amount;
        currencyRow.unpaidInvoices += 1;
      }
      byCurrency[currency] = currencyRow;
      const year = billingYear(invoice.issued);
      if (invoice.client) {
        clients.add(invoice.client);
        const previousFirst = clientFirstYear.get(invoice.client);
        if (!previousFirst || year < previousFirst) clientFirstYear.set(invoice.client, year);
      }
      const yearRow = byYear.get(year) || { year, invoices: 0, byCurrency: {} };
      yearRow.invoices += 1;
      yearRow.byCurrency[currency] = (yearRow.byCurrency[currency] || 0) + amount;
      byYear.set(year, yearRow);
      for (const serviceKey of invoice.services || []) {
        const label = services?.[serviceKey] || String(serviceKey);
        const serviceRow = byService[label] || { invoices: 0, byCurrency: {} };
        serviceRow.invoices += 1;
        serviceRow.byCurrency[currency] = (serviceRow.byCurrency[currency] || 0) + amount;
        byService[label] = serviceRow;
        if (!serviceByYear.has(label)) serviceByYear.set(label, new Map());
        const serviceYearMap = serviceByYear.get(label);
        const serviceYearRow = serviceYearMap.get(year) || { year, invoices: 0, byCurrency: {} };
        serviceYearRow.invoices += 1;
        serviceYearRow.byCurrency[currency] = (serviceYearRow.byCurrency[currency] || 0) + amount;
        serviceYearMap.set(year, serviceYearRow);
      }
    }
    const years = [...byYear.values()].sort((a, b) => a.year.localeCompare(b.year));
    const yearsWithInvoices = years.length;
    const firstInvoiceYearNumber = years.length ? Number(years[0].year) : null;
    const lastInvoiceYearNumber = years.length ? Number(years[years.length - 1].year) : null;
    // All billing career averages span every year since the first invoice across the entire career (2007),
    // including zero-income years. Every group (Bevry, Consulting, balupton) uses the same career span so the
    // three views are comparable: Bevry = related to Bevry projects, Consulting = non-Bevry projects,
    // balupton = all Bevry and non-Bevry projects together.
    const spanYears = careerYears;
    const activeYears = careerYears;
    const yearRange = [];
    if (careerFirstYear != null && careerLastYear != null) {
      for (let year = careerFirstYear; year <= careerLastYear; year += 1) {
        const key = String(year);
        const row = byYear.get(key) || { year: key, invoices: 0, byCurrency: {} };
        yearRange.push({
          year: key,
          invoices: row.invoices,
          byCurrency: Object.fromEntries(Object.entries(row.byCurrency).map(([currency, amount]) => [currency, roundMoney(amount)])),
        });
      }
    }
    const newClientsByYear = new Map();
    for (const year of clientFirstYear.values()) newClientsByYear.set(year, (newClientsByYear.get(year) || 0) + 1);
    let clientCumulative = 0;
    const clientsByYear = yearRange.map((row) => {
      const newClients = newClientsByYear.get(row.year) || 0;
      clientCumulative += newClients;
      return { year: row.year, newClients, count: clientCumulative };
    });
    const currencies = Object.fromEntries(
      Object.entries(byCurrency).map(([currency, row]) => [
        currency,
        {
          invoices: row.invoices,
          total: roundMoney(row.total),
          paidTotal: roundMoney(row.paidTotal),
          unpaidTotal: roundMoney(row.unpaidTotal),
          unpaidInvoices: row.unpaidInvoices,
          averagePerActiveYear: careerYears ? roundMoney(row.total / careerYears) : 0,
          averagePerSpanYear: careerYears ? roundMoney(row.total / careerYears) : 0,
          averagePerCareerYear: careerYears ? roundMoney(row.total / careerYears) : 0,
          averagePerInvoice: row.invoices ? roundMoney(row.total / row.invoices) : 0,
        },
      ]),
    );
    const primaryCurrency =
      Object.entries(currencies).sort((a, b) => b[1].invoices - a[1].invoices || b[1].total - a[1].total)[0]?.[0] || null;
    const serviceSeries = Object.fromEntries(
      Object.entries(byService)
        .sort((a, b) => b[1].invoices - a[1].invoices)
        .map(([label, row]) => [
          label,
          {
            invoices: row.invoices,
            byCurrency: Object.fromEntries(Object.entries(row.byCurrency).map(([currency, amount]) => [currency, roundMoney(amount)])),
            series: {
              invoicesByYear: yearRange.map((yearRow) => {
                const serviceYear = serviceByYear.get(label)?.get(yearRow.year);
                return {
                  year: yearRow.year,
                  invoices: serviceYear?.invoices || 0,
                  byCurrency: Object.fromEntries(Object.entries(serviceYear?.byCurrency || {}).map(([currency, amount]) => [currency, roundMoney(amount)])),
                };
              }),
            },
          },
        ]),
    );
    const yearSeries = yearRange;
    const primaryCurrencyByYear = yearSeries.map((row) => ({
      year: row.year,
      amount: primaryCurrency ? roundMoney(row.byCurrency[primaryCurrency] || 0) : 0,
    }));
    const unpaidInvoices = Object.values(byCurrency).reduce((sum, row) => sum + row.unpaidInvoices, 0);
    const averageInvoicesPerActiveYear = careerYears ? Math.round((list.length / careerYears) * 100) / 100 : 0;
    const averageInvoicesPerSpanYear = averageInvoicesPerActiveYear;
    const averageInvoicesPerCareerYear = averageInvoicesPerActiveYear;
    const averageNewClientsPerActiveYear = careerYears ? Math.round((clients.size / careerYears) * 100) / 100 : 0;
    const averageNewClientsPerSpanYear = averageNewClientsPerActiveYear;
    const averageNewClientsPerCareerYear = averageNewClientsPerActiveYear;
    const averagePrimaryCurrencyPerActiveYear = primaryCurrency && careerYears ? roundMoney(byCurrency[primaryCurrency].total / careerYears) : 0;
    const averagePrimaryCurrencyPerSpanYear = averagePrimaryCurrencyPerActiveYear;
    const averagePrimaryCurrencyPerCareerYear = averagePrimaryCurrencyPerActiveYear;
    providers[id] = {
      label: group.label,
      projectScope: group.projectScope,
      entityNames: [...new Set(sourceProviderIds.map((providerId) => entities?.[providerId]?.name).filter(Boolean))],
      providerIds: sourceProviderIds,
      metrics: {
        invoices: list.length,
        paidInvoices: list.length - unpaidInvoices,
        unpaidInvoices,
        clients: clients.size,
        currencies: Object.keys(currencies).length,
        services: Object.keys(serviceSeries).length,
        firstYear: careerFirstYear != null ? String(careerFirstYear) : null,
        lastYear: careerLastYear != null ? String(careerLastYear) : null,
        firstInvoiceYear: firstInvoiceYearNumber != null ? String(firstInvoiceYearNumber) : null,
        lastInvoiceYear: lastInvoiceYearNumber != null ? String(lastInvoiceYearNumber) : null,
        activeYears,
        spanYears,
        careerYears,
        yearsWithInvoices,
        primaryCurrency,
        averageInvoicesPerActiveYear,
        averageInvoicesPerSpanYear,
        averageInvoicesPerCareerYear,
        averageNewClientsPerActiveYear,
        averageNewClientsPerSpanYear,
        averageNewClientsPerCareerYear,
        averagePrimaryCurrencyPerActiveYear,
        averagePrimaryCurrencyPerSpanYear,
        averagePrimaryCurrencyPerCareerYear,
      },
      byCurrency: currencies,
      services: serviceSeries,
      series: {
        invoicesByYear: yearSeries,
        clientsByYear,
        primaryCurrencyByYear,
      },
      annualAverages: {
        activeYears,
        spanYears,
        careerYears,
        yearsWithInvoices,
        invoicesPerActiveYear: averageInvoicesPerActiveYear,
        invoicesPerSpanYear: averageInvoicesPerSpanYear,
        invoicesPerCareerYear: averageInvoicesPerCareerYear,
        newClientsPerActiveYear: averageNewClientsPerActiveYear,
        newClientsPerSpanYear: averageNewClientsPerSpanYear,
        newClientsPerCareerYear: averageNewClientsPerCareerYear,
        primaryCurrency,
        primaryCurrencyPerActiveYear: averagePrimaryCurrencyPerActiveYear,
        primaryCurrencyPerSpanYear: averagePrimaryCurrencyPerSpanYear,
        primaryCurrencyPerCareerYear: averagePrimaryCurrencyPerCareerYear,
        byCurrency: Object.fromEntries(
          Object.entries(currencies).map(([currency, row]) => [
            currency,
            {
              perActiveYear: row.averagePerActiveYear,
              perSpanYear: row.averagePerSpanYear,
              perCareerYear: row.averagePerCareerYear,
              perInvoice: row.averagePerInvoice,
            },
          ]),
        ),
      },
    };
  }
  return providers;
}

function buildBillingActivities(providers) {
  const serviceTotals = new Map();
  for (const provider of Object.values(providers || {})) {
    if (provider.projectScope === "all") continue;
    for (const [name, row] of Object.entries(provider.services || {})) {
      if (!serviceTotals.has(name)) serviceTotals.set(name, { invoices: 0, byCurrency: {} });
      const target = serviceTotals.get(name);
      target.invoices += Number(row.invoices) || 0;
      for (const [currency, amount] of Object.entries(row.byCurrency || {})) {
        target.byCurrency[currency] = (target.byCurrency[currency] || 0) + (Number(amount) || 0);
      }
    }
  }
  const definitions = [
    { id: "consulting", label: "Development, consulting & advisory", services: ["Development", "Consulting", "Advisory", "Security Analysis"] },
    { id: "education", label: "Education & workshops", services: ["Education"] },
    { id: "sponsorship", label: "Bevry project sponsorship", services: ["Sponsorship"] },
    { id: "coaching", label: "Dialect coaching", services: ["Dialect Coach"] },
    { id: "affiliate", label: "Affiliate", services: ["Affiliate"] },
    { id: "reimbursement", label: "Reimbursement", services: ["Reimbursement"] },
  ];
  return {
    note: "Anonymised aggregate by service category across both project-relation groups. An invoice that names multiple services contributes to each service category, so category invoice counts may overlap; no client, project, contact, or invoice IDs are included.",
    categories: definitions.map((definition) => {
      const byCurrency = {};
      let invoices = 0;
      for (const service of definition.services) {
        const row = serviceTotals.get(service);
        if (!row) continue;
        invoices += row.invoices;
        for (const [currency, amount] of Object.entries(row.byCurrency)) {
          byCurrency[currency] = roundMoney((byCurrency[currency] || 0) + amount);
        }
      }
      return { id: definition.id, label: definition.label, services: definition.services, invoices, byCurrency };
    }),
  };
}

export async function syncBilling(now = new Date(), previous = null) {
  try {
    const repoPath = resolve(process.env.BILLING_REPO_PATH || resolve(ROOT, "../billing"));
    const temp = await mkdtemp(join(tmpdir(), "impact-billing-"));
    try {
      await mkdir(join(temp, "lib"), { recursive: true });
      await mkdir(join(temp, "data"), { recursive: true });
      await writeFile(join(temp, "package.json"), JSON.stringify({ type: "module" }));
      await writeFile(join(temp, "lib", "email.ts"), 'export function normaliseEmail(email: string) { return String(email || "").trim().toLowerCase() }\n');
      await writeFile(join(temp, "lib", "util.ts"), "export function isInvalidDate() { return false }\n");
      for (const name of ["entities", "invoices", "services"]) {
        let source = await readFile(join(repoPath, "source", "data", `${name}.ts`), "utf8");
        source = source
          .replaceAll("'lib/email'", "'../lib/email.ts'")
          .replaceAll('"lib/email"', '"../lib/email.ts"')
          .replaceAll("'lib/util'", "'../lib/util.ts'")
          .replaceAll('"lib/util"', '"../lib/util.ts"')
          .replaceAll("'data/", "'./")
          .replaceAll('"data/', '"./');
        await writeFile(join(temp, "data", `${name}.ts`), source);
      }
      const entities = (await import(pathToFileURL(join(temp, "data", "entities.ts")).href)).default;
      const invoices = (await import(pathToFileURL(join(temp, "data", "invoices.ts")).href)).default;
      const services = (await import(pathToFileURL(join(temp, "data", "services.ts")).href)).default;
      const providers = summarizeBillingData({ entities, invoices, services });
      const result = {
        label: "Consulting and billing",
        title: "Consulting and billing impact",
        generatedAt: now.toISOString(),
        source: {
          repo: "https://github.com/bevry/billing",
          portal: "https://billing.bevry.me",
          note: "Strongbox-encrypted invoice records aggregated locally from the bevry/billing checkout.",
        },
        anonymisation:
          "Only aggregate counts and amounts by provider, currency, year, and service are published. Client names, contacts, project names, and invoice IDs are never exported.",
        providers,
        activities: buildBillingActivities(providers),
        methodology: {
          invoices: "Invoice records from the bevry/billing source data, grouped by project relation: Bevry projects vs non-Bevry projects.",
          providers:
            "Three comparable views across the entire career since 2007: 'bevry' is billing related to Bevry projects (recorded Sponsorship invoices for DocPad and Bevry); 'consulting' is billing related to non-Bevry projects (client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry client invoices issued under Bevry Pty Ltd); 'balupton' is all billing together (Bevry projects + non-Bevry projects).",
          classification:
            "Grouping is by project relation, not by legal entity. Consulting on non-Bevry projects belongs to the Consulting view even when invoiced under Bevry Pty Ltd. Sole-trader invoices are also not all Bevry work; they include non-Bevry client and personal projects. Bevry Pty Ltd shut down on 23 June 2015 (https://medium.com/@balupton/changes-to-bevry-d1e0bd218ccb); ongoing Bevry and Benjamin Lupton work continues under Benjamin Lupton's sole trader (provider ids balupton and balupton-my).",
          currencies:
            "Amounts stay in their recorded invoice currency and are never converted or summed across currencies.",
          clients: "Count of distinct client entity ids per provider; client identities are not published.",
          services: "An invoice can name more than one service, so service invoice counts may overlap.",
          unpaid: "Unpaid invoices are included in total invoice amounts and reported separately.",
          averages:
            "Yearly averages divide by every calendar year across the entire billing career since the first invoice (2007 through the latest invoice year), including years with zero income; every year in the career is active. All three views (Bevry, Consulting, balupton) use the same career years so they are comparable. yearsWithInvoices counts only years that had invoices in that view. Yearly averages are the meaningful income measure because all-time totals span many years. Per-currency averages stay in their recorded currency.",
          series:
            "Year series include every year from the first to last invoice year, with zero-filled gaps for chart timelines. primaryCurrency is the currency with the most invoices (tie-break by total).",
        },
      };
      console.log(`  billing: providers=${Object.keys(providers).join(",")} invoices=${Object.values(providers).reduce((sum, provider) => sum + provider.metrics.invoices, 0)}`);
      return result;
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  } catch (error) {
    console.warn(`  billing sync failed: ${error?.message || error}`);
    if (previous?.billing) return { ...previous.billing, reusedPreviousSnapshot: true };
    return null;
  }
}

export async function syncSponsorSourceRegistry(now = new Date(), sponsors = {}, previous = null) {
  const sources = {};
  sources.github = {
    ...SPONSOR_SOURCE_DEFAULTS.github,
    status: sponsors.github ? "available" : "unavailable",
    history: true,
    note: "GitHub Sponsors GraphQL sponsorships and activities.",
  };
  sources.opencollective = {
    ...SPONSOR_SOURCE_DEFAULTS.opencollective,
    dashboardUrl: "https://opencollective.com/dashboard/bevry",
    status: sponsors.opencollective ? "available" : "unavailable",
    history: true,
    note: "Open Collective public GraphQL orders and contributions for the bevry collective. The private dashboard is at opencollective.com/dashboard/bevry.",
  };
  try {
    const account = SPONSOR_SOURCE_DEFAULTS.thanksdev.account;
    const platform = SPONSOR_SOURCE_DEFAULTS.thanksdev.platform;
    const baseUrl = `https://api.thanks.dev/v1/vip/dependee/${platform}/${account}`;
    const fetchWindow = (ageDays, label) =>
      cachedFetch(ageDays ? `${baseUrl}?age=${ageDays}` : baseUrl, {
        cacheTtlMs: 6 * HOUR_MS,
        cacheKey: `thanksdev:${platform}:${account}:${label}`,
        retries: 2,
        timeoutMs: 20_000,
      });
    const [{ data: last30Data }, { data: last365Data }] = await Promise.all([
      fetchWindow(30, "30d"),
      fetchWindow(365, "365d"),
    ]);
    const last30Days = parseThanksDevDonors(last30Data);
    const last365Days = parseThanksDevDonors(last365Data);
    sources.thanksdev = {
      ...SPONSOR_SOURCE_DEFAULTS.thanksdev,
      status: "available",
      history: false,
      thresholdCents: 100,
      monthlySponsorshipCents: last30Days.totalCents,
      annualSponsorshipCents: last365Days.totalCents,
      windows: { last30Days, last365Days },
      note: "ThanksDev public dependee API for gh/bevry using the gh platform code from @bevry/github-api. age=30 is the last 30 days and age=365 the last year; the API exposes rolling windows only, not per-year history.",
    };
  } catch (error) {
    sources.thanksdev = {
      ...SPONSOR_SOURCE_DEFAULTS.thanksdev,
      status: "unavailable",
      history: false,
      error: String(error?.message || error).replace(/\s+/g, " ").trim().slice(0, 180),
      note: "ThanksDev API lookup failed for gh/bevry.",
    };
  }
  if (previous?.sponsorSources?.thanksdev?.ownerHistory) {
    sources.thanksdev.ownerHistory = previous.sponsorSources.thanksdev.ownerHistory;
    sources.thanksdev.history = true;
    sources.thanksdev.note = "ThanksDev public dependee API for gh/bevry provides rolling 30-day and 365-day windows; owner-authenticated thanks.dev dashboard history provides the complete gh/bevry ledger from 2022-12-26 (non-owned/withdrawable accounts excluded).";
  }
  try {
    const { data } = await cachedFetch("https://liberapay.com/bevry/public.json", {
      cacheTtlMs: 12 * HOUR_MS,
      cacheKey: "liberapay:bevry:public",
      retries: 2,
      timeoutMs: 20_000,
    });
    sources.liberapay = {
      ...SPONSOR_SOURCE_DEFAULTS.liberapay,
      status: "available",
      history: false,
      patrons: Number(data?.npatrons) || 0,
      receiving: data?.receiving || null,
      note: "Liberapay public.json reports patron count and current receiving total only; no historical ledger.",
    };
  } catch (error) {
    sources.liberapay = { ...SPONSOR_SOURCE_DEFAULTS.liberapay, status: "unavailable", history: false, error: String(error?.message || error).slice(0, 180) };
  }
  sources.patreon = { ...SPONSOR_SOURCE_DEFAULTS.patreon, status: "not-supported", history: false, note: "@bevry/github-api has a Patreon fetcher TODO and Patreon exposes no public revenue ledger." };
  sources.buymeacoffee = { ...SPONSOR_SOURCE_DEFAULTS.buymeacoffee, status: "not-supported", history: false, note: "Configured badge username only; github-backers has no Buy Me A Coffee fetcher and no public revenue history API." };
  sources.flattr = { ...SPONSOR_SOURCE_DEFAULTS.flattr, status: "not-supported", history: false, note: "Configured badge username only; github-backers has no Flattr fetcher." };
  sources.crypto = { ...SPONSOR_SOURCE_DEFAULTS.crypto, status: "not-supported", history: false, note: "Coinbase Commerce donation page linked from bevry.me/fund; no public ledger API." };
  sources.paypal = { ...SPONSOR_SOURCE_DEFAULTS.paypal, status: "not-supported", history: false, note: "Static donation URL; no public ledger API." };
  sources.wise = { ...SPONSOR_SOURCE_DEFAULTS.wise, status: "not-supported", history: false, note: "Recommended one-time donation link from bevry.me/fund; no public ledger API." };
  sources.venmo = { ...SPONSOR_SOURCE_DEFAULTS.venmo, status: "not-supported", history: false, note: "One-time donation link from bevry.me/fund; no public ledger API." };
  sources.kofi = { ...SPONSOR_SOURCE_DEFAULTS.kofi, status: "not-supported", history: false, note: "Ko-fi page linked from bevry.me/fund; no public revenue ledger." };
  sources.gitcoin = { ...SPONSOR_SOURCE_DEFAULTS.gitcoin, status: "not-supported", history: false, note: "Bounty service listed on bevry.me/fund; no public ledger connected." };
  return sources;
}

export async function syncDiscourse(now = new Date(), previous = null) {
  try {
    const { data: aboutData } = await cachedFetch(`${DISCOURSE_BASE}/about.json`, {
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: "discourse:about",
      timeoutMs: 30_000,
    });
    const about = aboutData?.about;
    if (!about?.stats) throw new Error("Discourse about response has no stats");
    const { data: categoriesData } = await cachedFetch(`${DISCOURSE_BASE}/categories.json`, {
      cacheTtlMs: 6 * HOUR_MS,
      cacheKey: "discourse:categories",
      timeoutMs: 30_000,
    });
    const publicCategories = (categoriesData?.category_list?.categories || [])
      .filter((category) => !category.read_restricted)
      .map((category) => ({ id: category.id, name: category.name, slug: category.slug || "", topicCount: Number(category.topic_count) || 0 }));
    const publicCategoryIds = new Set(publicCategories.map((category) => category.id));
    if (!publicCategoryIds.size) throw new Error("Discourse public category lookup returned no public categories");

    const topics = new Map();
    for (let page = 0; page < 80; page += 1) {
      const { data } = await cachedFetch(`${DISCOURSE_BASE}/latest.json?page=${page}`, {
        cacheTtlMs: 6 * HOUR_MS,
        cacheKey: `discourse:latest:${page}`,
        timeoutMs: 30_000,
      });
      const list = data?.topic_list?.topics || [];
      if (list.length === 0) break;
      let unseen = 0;
      for (const topic of list) {
        if (topics.has(topic.id)) continue;
        const categoryId = topic.category_id != null ? Number(topic.category_id) : null;
        if (categoryId != null && !publicCategoryIds.has(categoryId)) continue;
        unseen += 1;
        topics.set(topic.id, {
          id: topic.id,
          title: topic.title || topic.fancy_title || "",
          slug: topic.slug || "",
          url: `${DISCOURSE_BASE}/t/${topic.slug || "topic"}/${topic.id}`,
          createdAt: topic.created_at || null,
          lastPostedAt: topic.last_posted_at || null,
          createdYear: yearOf(String(topic.created_at || "")),
          postsCount: Number(topic.posts_count) || 0,
          viewsCount: Number(topic.views) || 0,
          likesCount: Number(topic.like_count) || 0,
          categoryId: topic.category_id ?? null,
          closed: Boolean(topic.closed),
          archived: Boolean(topic.archived),
          pinned: Boolean(topic.pinned),
          tags: Array.isArray(topic.tags)
            ? topic.tags.map((tag) => (typeof tag === "string" ? tag : tag?.name)).filter(Boolean)
            : [],
        });
      }
      if (!data?.topic_list?.more_topics_url) break;
      if (unseen === 0 && page > 0) break;
    }

    const topicYears = new Map();
    const postYears = new Map();
    const viewYears = new Map();
    const likeYears = new Map();
    for (const topic of topics.values()) {
      if (!topic.createdYear) continue;
      topicYears.set(topic.createdYear, (topicYears.get(topic.createdYear) || 0) + 1);
      postYears.set(topic.createdYear, (postYears.get(topic.createdYear) || 0) + topic.postsCount);
      viewYears.set(topic.createdYear, (viewYears.get(topic.createdYear) || 0) + topic.viewsCount);
      likeYears.set(topic.createdYear, (likeYears.get(topic.createdYear) || 0) + topic.likesCount);
    }
    const firstTopicYear = [...topicYears.keys()].map(Number).filter(Number.isFinite);
    const firstYear = firstTopicYear.length ? Math.min(...firstTopicYear) : Number(String(about.site_creation_date || "").slice(0, 4)) || now.getUTCFullYear();
    const currentYear = now.getUTCFullYear();
    const topicSeries = [];
    const postSeries = [];
    const viewSeries = [];
    const likeSeries = [];
    let topicCumulative = 0;
    let postCumulative = 0;
    let viewCumulative = 0;
    let likeCumulative = 0;
    for (let year = firstYear; year <= currentYear; year += 1) {
      const key = String(year);
      const topicAdded = topicYears.get(key) || 0;
      const postAdded = postYears.get(key) || 0;
      const viewAdded = viewYears.get(key) || 0;
      const likeAdded = likeYears.get(key) || 0;
      topicCumulative += topicAdded;
      postCumulative += postAdded;
      viewCumulative += viewAdded;
      likeCumulative += likeAdded;
      topicSeries.push({ year: key, count: topicCumulative, added: topicAdded });
      postSeries.push({ year: key, count: postCumulative, added: postAdded });
      viewSeries.push({ year: key, count: viewCumulative, added: viewAdded });
      likeSeries.push({ year: key, count: likeCumulative, added: likeAdded });
    }
    const posts = new Map();
    let before = null;
    for (let page = 0; page < 120; page += 1) {
      const url = `${DISCOURSE_BASE}/posts.json${before ? `?before=${before}` : ""}`;
      const { data } = await cachedFetch(url, {
        cacheTtlMs: 6 * HOUR_MS,
        cacheKey: `discourse:posts:${before || "latest"}`,
        timeoutMs: 30_000,
      });
      const list = data?.latest_posts || [];
      if (list.length === 0) break;
      let oldest = null;
      let unseen = 0;
      for (const post of list) {
        const id = Number(post.id);
        if (!Number.isFinite(id)) continue;
        if (oldest == null || id < oldest) oldest = id;
        if (posts.has(id)) continue;
        if (post.post_type != null && Number(post.post_type) !== 1) continue;
        if (post.hidden === true || post.deleted_at) continue;
        const categoryId = post.category_id != null ? Number(post.category_id) : (topics.get(post.topic_id)?.categoryId ?? null);
        if (categoryId == null ? !topics.has(post.topic_id) : !publicCategoryIds.has(categoryId)) continue;
        unseen += 1;
        posts.set(id, {
          id,
          topicId: post.topic_id ?? null,
          topicTitle: post.topic_title || post.topic_html_title || "",
          topicSlug: post.topic_slug || "",
          postNumber: post.post_number ?? null,
          createdAt: post.created_at || null,
          categoryId,
          username: post.username || post.display_username || null,
          excerpt: String(post.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 240),
          url: post.post_url ? `${DISCOURSE_BASE}${post.post_url}` : `${DISCOURSE_BASE}/t/${post.topic_slug || "topic"}/${post.topic_id}/${post.post_number}`,
          reads: post.reads != null ? Number(post.reads) || 0 : null,
          replyCount: Number(post.reply_count) || 0,
        });
      }
      if (oldest == null || String(oldest) === String(before) || unseen === 0) break;
      before = String(oldest);
    }
    const topicsList = [...topics.values()];
    const result = {
      label: "Discourse community",
      title: "Discourse community",
      generatedAt: now.toISOString(),
      source: {
        url: "https://discourse.bevry.me",
        title: about.title || "Bevry's Discourse",
        version: about.version || null,
        siteCreatedAt: about.site_creation_date || null,
      },
      metrics: {
        topics: topics.size,
        posts: topicsList.reduce((sum, topic) => sum + topic.postsCount, 0),
        views: topicsList.reduce((sum, topic) => sum + topic.viewsCount, 0),
        likes: topicsList.reduce((sum, topic) => sum + topic.likesCount, 0),
        users: Number(about.stats.users_count) || 0,
        activeUsers30Days: Number(about.stats.active_users_30_days) || 0,
        users30Days: Number(about.stats.users_30_days) || 0,
        topics30Days: Number(about.stats.topics_30_days) || 0,
        posts30Days: Number(about.stats.posts_30_days) || 0,
        aboutUsersCount: Number(about.stats.users_count) || 0,
        aboutTopicsCount: Number(about.stats.topics_count) || 0,
        aboutPostsCount: Number(about.stats.posts_count) || 0,
        aboutLikesCount: Number(about.stats.likes_count) || 0,
      },
      series: {
        topics: topicSeries,
        posts: postSeries,
        views: viewSeries,
        likes: likeSeries,
      },
      categories: publicCategories,
      topics: [...topics.values()].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
      posts: [...posts.values()].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")) || b.id - a.id),
    };
    console.log(`  discourse: topics=${result.metrics.topics} (${about.stats.topics_count} about) posts=${result.metrics.posts} (${about.stats.posts_count} about) listedPosts=${result.posts.length} views=${result.metrics.views} users=${result.metrics.users}`);
    return result;
  } catch (error) {
    console.warn(`  discourse sync failed: ${error?.message || error}`);
    if (previous?.discourse) return { ...previous.discourse, reusedPreviousSnapshot: true };
    return null;
  }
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
  const sponsors = { github: await syncGithubSponsors(now, options.previous) };
  sponsors.opencollective = await syncOpenCollectiveSponsors(now, options.previous);
  const sponsorSources = await syncSponsorSourceRegistry(now, sponsors, options.previous);
  const discourse = await syncDiscourse(now, options.previous);
  const crates = await syncCrates(now, options.previous);
  const social = await syncSocial(now, options.previous);
  const gists = await syncGists(now, options.previous);
  const cloudflare = await syncCloudflare(now, options.previous);
  const billing = await syncBilling(now, options.previous);
  const education = options.previous?.education || null;
  const stackexchange = options.previous?.stackexchange || null;
  const gitlab = options.previous?.gitlab || null;
  const researchgate = options.previous?.researchgate || null;
  const career = options.previous?.career || null;
  const coda = options.previous?.coda || null;
  const employeeIncome = options.previous?.employeeIncome || null;
  const previousTidelift = options.previous?.tidelift || null;
  const tidelift = previousTidelift
    ? {
        ...previousTidelift,
        status: "defunct",
        defunctSince: "2026-12",
        note: "TideLift announced that its lifter program is defunct as of December 2026; the owner-verified figures are retained as a historical snapshot.",
      }
    : null;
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
      {
        id: "opencollective.com",
        url: "https://opencollective.com/bevry",
        note: "Open Collective public GraphQL orders, contributions, and member totals",
      },
      {
        id: "thanks.dev",
        url: "https://api.thanks.dev/v1/vip/dependee/gh/bevry",
        note: "ThanksDev public dependee donors for gh/bevry using the default account and platform code from @bevry/github-api (rolling 30-day and 365-day windows), plus owner-authenticated dashboard history for gh/bevry only",
      },
      {
        id: "thanks.dev/dashboard",
        url: "https://thanks.dev/dashboard",
        note: "Owner-authenticated thanks.dev dashboard/API history for gh/bevry only (income transactions, payouts, current balance); non-owned accounts visible in the dashboard are excluded",
      },
      {
        id: "liberapay.com",
        url: "https://liberapay.com/bevry/public.json",
        note: "Liberapay public patron and receiving totals",
      },
      {
        id: "discourse.bevry.me",
        url: "https://discourse.bevry.me",
        note: "Discourse public about, directory, user, and latest topic JSON endpoints",
      },
      {
        id: "crates.io",
        url: "https://crates.io",
        note: "Rust crates owned by balupton and version download history from the crates.io API",
      },
      {
        id: "youtube.com",
        url: "https://www.youtube.com",
        note: "Public YouTube channel about pages for @balupton, Bevry Backstage, Bevry Study Group, and Bevry Readings",
      },
      {
        id: "twitch.tv",
        url: "https://www.twitch.tv/balupton",
        note: "Twitch public channel follower total for balupton",
      },
      {
        id: "medium.com",
        url: "https://medium.com/@balupton",
        note: "Medium public RSS feed exposing the latest 10 stories and publish dates",
      },
      {
        id: "bsky.app",
        url: BLUESKY_PROFILE_URL,
        note: "Public AT Protocol profile API for balupton.bsky.social followers, follows, posts, and account creation date",
      },
      {
        id: "inaturalist.org",
        url: INATURALIST_PROFILE_URL,
        note: "Public iNaturalist users API for balupton observations, identifications, species, and activity totals",
      },
      {
        id: "cloudflare.com",
        url: "https://www.cloudflare.com",
        note: "Cloudflare zone HTTP analytics across active Bevry domains and impact Worker invocations over the latest 28 days, plus up to 52 weeks of historical daily domain analytics merged across syncs",
      },
      {
        id: "bevry.me/fund",
        url: "https://bevry.me/fund",
        note: "Bevry funding services registry: recommended, alternative, indirect, crypto, support, and bounty funding options",
      },
      {
        id: "tidelift.com",
        url: TIDELIFT_TASKS_URL,
        receiptsUrl: TIDELIFT_RECEIPTS_URL,
        status: "defunct",
        defunctSince: "2026-12",
        note: "TideLift lifter program is defunct as of December 2026; owner-verified income and full Hyperwallet payment history ($13,200 USD across 50 payments) are retained as a historical snapshot.",
      },
      {
        id: "billing.bevry.me",
        url: "https://billing.bevry.me",
        repo: "https://github.com/bevry/billing",
        note: "Strongbox-decrypted invoice records aggregated and anonymised by project relation (Bevry projects vs non-Bevry projects) for consulting impact",
      },
      {
        id: "gist.github.com",
        url: "https://gist.github.com/balupton",
        note: "public gists, files, comments, stars, forks, creation/update dates",
      },
      {
        id: "tidelift.hyperwallet.com",
        url: "https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml",
        note: "full historical TideLift payments and transfers (From set to 2022; 50 payments totalling $13,200 USD)",
      },
      {
        id: "plug.org.au",
        url: "https://www.plug.org.au",
        note: "Perth Linux Users Group talk history (Dorothy 2022, Dorothy 2026)",
      },
      {
        id: "campjs.com",
        url: "https://campjs.com",
        note: "CampJS talks/workshops attendance and schedules (2013, 2014, 2023)",
      },
      {
        id: "docs/CV-CLAIMS.md",
        url: "https://github.com/bevry-vibes/impact/blob/main/docs/CV-CLAIMS.md",
        note: "CV experience evidence policy: verified entries published; unverified/legacy claims kept in repo docs; references/recommendations confidential and excluded",
      },
      {
        id: "coda.io/packs",
        url: "https://coda.io/@balupton/packs",
        note: "Coda Packs public listing pages (6 live pack pages), owner-verified aggregate sale notification emails (29 paid subscriptions, $304 gross MRR before Coda's 30% fee as of 2025-04-23; customer names withheld), and owner-exported Stripe Express balance history and payouts (2022-12-07 to 2026-12-26)",
      },
      {
        id: "stripe-express/coda-packs",
        url: null,
        note: "Owner-exported Stripe Express balance history and payouts for Coda Packs (2022-12-07 to 2026-12-26; AUD ledger, USD customer-facing amounts). Customer/payer identifiers, Stripe object IDs, bank details, and trace data excluded.",
      },
      {
        id: "employee-income",
        url: null,
        note: "Owner-verified employee/PAYG income records (Platform Interactive 2008–2009 payslips/bank credits/offer/super; News Corp via CXC 2017 PAYG payment summaries). Not invoices in billing; identifiers and private details excluded.",
      },
      {
        id: "slides.com/balupton",
        url: "https://slides.com/balupton",
        note: "Public Slides.com profile: 10 decks (5 delivered talks/workshops, 4 proposals/not given, 1 demo/resource), current views/kudos, dates, and descriptions.",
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
    sponsorSources,
    discourse,
    ...(crates ? { crates } : {}),
    ...(social ? { social } : {}),
    ...(gists ? { gists } : {}),
    ...(cloudflare ? { cloudflare } : {}),
    ...(billing ? { billing } : {}),
    ...(tidelift ? { tidelift } : {}),
    ...(education ? { education } : {}),
    ...(stackexchange ? { stackexchange } : {}),
    ...(gitlab ? { gitlab } : {}),
    ...(researchgate ? { researchgate } : {}),
    ...(career ? { career } : {}),
    ...(coda ? { coda } : {}),
    ...(employeeIncome ? { employeeIncome } : {}),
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
  for (const [id, sponsors] of Object.entries(snapshot.sponsors)) {
    console.log(`  sponsors/${id}: active=${sponsors.metrics.activeSponsors} monthlyCents=${sponsors.metrics.monthlySponsorshipCents} totalCents=${sponsors.metrics.totalSponsorshipCents} publicSponsors=${sponsors.sponsors.length}`);
  }
  console.log(`  discourse: users=${snapshot.discourse.metrics.users} topics=${snapshot.discourse.metrics.topics} posts=${snapshot.discourse.metrics.posts} views=${snapshot.discourse.metrics.views}`);
  if (snapshot.crates) console.log(`  crates: crates=${snapshot.crates.metrics.crates} allTimeDownloads=${snapshot.crates.metrics.allTimeDownloads} recentDownloads=${snapshot.crates.metrics.recentDownloads}`);
  if (snapshot.social) {
    console.log(`  social: youtubeChannels=${snapshot.social.youtube.totals.channels} youtubeSubscribers=${snapshot.social.youtube.totals.subscribers} youtubeViews=${snapshot.social.youtube.totals.views} twitchFollowers=${snapshot.social.twitch.followers} mediumRecentArticles=${snapshot.social.medium.recentArticleCount}`);
  }
  if (snapshot.cloudflare) console.log(`  cloudflare: zones=${snapshot.cloudflare.metrics.zones} requests=${snapshot.cloudflare.metrics.requests} pageViews=${snapshot.cloudflare.metrics.pageViews} avgDailyUniques=${snapshot.cloudflare.metrics.averageDailyUniqueVisitors}`);
  if (snapshot.billing) console.log(`  billing: ${Object.entries(snapshot.billing.providers).map(([id, provider]) => `${id}=${provider.metrics.invoices} invoices`).join(" ")}`);
  if (snapshot.tidelift) console.log(`  tidelift: monthlyCents=${snapshot.tidelift.metrics.estimatedMonthlyIncomeCents}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
