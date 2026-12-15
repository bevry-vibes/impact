// Cloudflare Worker for ecosystems-banner.
// Routes /v1/* for SVG and JSON banners; serves the static landing page from ASSETS for other paths.

import bundledSnapshot from "../data/snapshot.json" with { type: "json" };
import { buildIndexPayload, buildNpmPayload, buildReposPayload, buildSponsorsPayload } from "../src/api.js";
import { DEFAULT_DESIGN, DEFAULT_THEME, NPM_SCOPES, REPO_SCOPES, THEMES, findDesign } from "../src/config.js";
import { buildNpmModel, buildReposModel, buildSponsorsModel } from "../src/model.js";
import { renderBanner } from "../src/render.js";

const SNAPSHOT_CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_CONTROL = "public, max-age=300, s-maxage=300, stale-while-revalidate=86400";
let snapshotMemory = null;

async function loadSnapshot(env) {
  const url = String(env?.SNAPSHOT_URL || "").trim();
  if (!url || url === "local" || url === "bundled") return bundledSnapshot;
  const now = Date.now();
  if (snapshotMemory && snapshotMemory.url === url && now - snapshotMemory.fetchedAt < SNAPSHOT_CACHE_TTL_MS) {
    return snapshotMemory.snapshot;
  }
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "ecosystems-banner-worker/0.1 (+https://github.com/bevry-vibes/ecosystems-banner)" },
      cf: { cacheTtl: 600, cacheEverything: true },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const snapshot = await response.json();
    if (!snapshot || snapshot.schemaVersion !== 1 || !snapshot.npm || !snapshot.repos) {
      throw new Error("invalid snapshot");
    }
    // Raw GitHub caches for a few minutes after a commit. Keep the newer snapshot so a fresh deploy never serves stale data.
    const chosen = Date.parse(snapshot.generatedAt) >= Date.parse(bundledSnapshot.generatedAt) ? snapshot : bundledSnapshot;
    snapshotMemory = { snapshot: chosen, fetchedAt: now, url };
    return chosen;
  } catch (error) {
    console.warn(`snapshot refresh failed: ${error?.message || error}`);
    if (snapshotMemory?.snapshot) return snapshotMemory.snapshot;
    return bundledSnapshot;
  }
}

function baseHeaders(contentType, extra = {}) {
  return {
    "Content-Type": contentType,
    "Cache-Control": CACHE_CONTROL,
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  };
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2) + "\n", {
    status,
    headers: baseHeaders("application/json; charset=utf-8", extraHeaders),
  });
}

function errorResponse(status, message, extraHeaders = {}) {
  return jsonResponse({ error: message, status }, status, extraHeaders);
}

function parseScope(pathname) {
  let match = pathname.match(/^\/v1\/npm\/([a-z0-9-]+)\.(svg|json)$/);
  if (match) {
    return { type: "npm", id: match[1], format: match[2] };
  }
  match = pathname.match(/^\/v1\/repos\/(owned|bevry-creations|balupton-contributions)\.(svg|json)$/);
  if (match) {
    return { type: "repos", id: match[1], format: match[2] };
  }
  match = pathname.match(/^\/v1\/repos\.(svg|json)$/);
  if (match) {
    return { type: "repos", id: "owned", format: match[1] };
  }
  match = pathname.match(/^\/v1\/sponsors\.(svg|json)$/);
  if (match) {
    return { type: "sponsors", id: "github", format: match[1] };
  }
  return null;
}

function queryOptions(url) {
  const design = url.searchParams.get("design") || DEFAULT_DESIGN;
  const theme = url.searchParams.get("theme") || DEFAULT_THEME;
  if (!findDesign(design)) return { error: `Unknown design "${design}". Use one of: aurora, ledger, compact.` };
  if (!THEMES.includes(theme)) return { error: `Unknown theme "${theme}". Use one of: auto, light, dark.` };
  return { design, theme };
}

function methodAllowed(method) {
  return method === "GET" || method === "HEAD";
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  if (!methodAllowed(request.method)) {
    return new Response(JSON.stringify({ error: "Method not allowed" }) + "\n", {
      status: 405,
      headers: baseHeaders("application/json; charset=utf-8", { Allow: "GET, HEAD" }),
    });
  }
  const isHead = request.method === "HEAD";
  const finish = (response) => (isHead ? new Response(null, { status: response.status, headers: response.headers }) : response);

  if (pathname === "/healthz") {
    const snapshot = await loadSnapshot(env);
    return finish(jsonResponse({ ok: true, generatedAt: snapshot.generatedAt }));
  }

  if (pathname === "/v1/index.json") {
    const snapshot = await loadSnapshot(env);
    return finish(jsonResponse(buildIndexPayload(snapshot)));
  }

  if (pathname === "/v1/snapshot.json") {
    const snapshot = await loadSnapshot(env);
    return finish(jsonResponse(snapshot));
  }

  if (pathname.startsWith("/v1/")) {
    const scope = parseScope(pathname);
    if (!scope) return finish(errorResponse(404, "Not found"));
    const options = queryOptions(url);
    if (options.error) return finish(errorResponse(400, options.error));
    const snapshot = await loadSnapshot(env);
    if (scope.type === "npm") {
      if (!NPM_SCOPES.includes(scope.id)) return finish(errorResponse(404, `Unknown npm maintainer "${scope.id}"`));
      if (scope.format === "json") {
        const payload = buildNpmPayload(snapshot, scope.id);
        if (!payload) return finish(errorResponse(404, "Snapshot has no data for this scope"));
        return finish(jsonResponse(payload));
      }
      const model = buildNpmModel(snapshot, scope.id);
      if (!model) return finish(errorResponse(404, "Snapshot has no data for this scope"));
      const etag = `W/"${snapshot.generatedAt}-${scope.type}-${scope.id}-${options.design}-${options.theme}"`;
      const headers = baseHeaders("image/svg+xml; charset=utf-8", { ETag: etag });
      if (request.headers.get("if-none-match") === etag) {
        return finish(new Response(null, { status: 304, headers }));
      }
      return finish(new Response(renderBanner(model, options), { status: 200, headers }));
    }
    if (scope.type === "sponsors") {
      if (scope.format === "json") {
        const payload = buildSponsorsPayload(snapshot);
        if (!payload) return finish(errorResponse(404, "Snapshot has no data for this scope"));
        return finish(jsonResponse(payload));
      }
      const model = buildSponsorsModel(snapshot);
      if (!model) return finish(errorResponse(404, "Snapshot has no data for this scope"));
      const etag = `W/"${snapshot.generatedAt}-${scope.type}-${scope.id}-${options.design}-${options.theme}"`;
      const headers = baseHeaders("image/svg+xml; charset=utf-8", { ETag: etag });
      if (request.headers.get("if-none-match") === etag) return finish(new Response(null, { status: 304, headers }));
      return finish(new Response(renderBanner(model, options), { status: 200, headers }));
    }
    if (!REPO_SCOPES.includes(scope.id)) return finish(errorResponse(404, `Unknown repository scope "${scope.id}"`));
    if (scope.format === "json") {
      const payload = buildReposPayload(snapshot, scope.id);
      if (!payload) return finish(errorResponse(404, "Snapshot has no data for this scope"));
      return finish(jsonResponse(payload));
    }
    const model = buildReposModel(snapshot, scope.id);
    if (!model) return finish(errorResponse(404, "Snapshot has no data for this scope"));
    const etag = `W/"${snapshot.generatedAt}-${scope.type}-${scope.id}-${options.design}-${options.theme}"`;
    const headers = baseHeaders("image/svg+xml; charset=utf-8", { ETag: etag });
    if (request.headers.get("if-none-match") === etag) {
      return finish(new Response(null, { status: 304, headers }));
    }
    return finish(new Response(renderBanner(model, options), { status: 200, headers }));
  }

  if (env?.ASSETS?.fetch) {
    return env.ASSETS.fetch(request);
  }
  return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
