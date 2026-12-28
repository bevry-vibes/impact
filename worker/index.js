// Cloudflare Worker for impact.
// Routes /v1/* for SVG and JSON banners; serves the static landing page from ASSETS for other paths.

import bundledSnapshot from "../data/snapshot.json" with { type: "json" };
import ownerBilling from "../data/billing-owner.json" with { type: "json" };
import { buildBillingPayload, buildBillingProviderPayload, buildCareerPayload, buildCodaPayload, buildCloudflarePayload, buildCratesPayload, buildDirectoryPayload, buildDiscoursePayload, buildEducationPayload, buildEmployeeIncomePayload, buildFundingPayload, buildGistsPayload, buildGitlabPayload, buildIndexPayload, buildNpmPayload, buildReposPayload, buildResearchGatePayload, buildSocialPayload, buildSponsorsPayload, buildStackExchangePayload, buildTideliftPayload } from "../src/api.js";
import { BILLING_SCOPES, DEFAULT_DESIGN, DEFAULT_THEME, DISCOURSE_SCOPES, NPM_SCOPES, REPO_SCOPES, SPONSOR_SCOPES, THEMES, findDesign } from "../src/config.js";
import { buildBillingModel, buildDiscourseModel, buildNpmModel, buildReposModel, buildSponsorsModel } from "../src/model.js";
import { renderBanner } from "../src/render.js";
import {
  authErrorPage,
  authJson,
  getPreviewSession,
  handleAuthLogout,
  handleAuthRequest,
  handleAuthSession,
  handleAuthVerifyGet,
  handleAuthVerifyPost,
  loginPage,
} from "./auth.js";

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
      headers: { "User-Agent": "impact-worker/0.1 (+https://github.com/bevry-vibes/impact)" },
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
  return jsonResponse({ error: message, status }, status, { "Cache-Control": "no-store", ...extraHeaders });
}

function parseScope(pathname) {
  let match = pathname.match(/^\/v1\/npm\/([a-z0-9-]+)\.(svg|json)$/);
  if (match) return { type: "npm", id: match[1], format: match[2] };
  match = pathname.match(/^\/v1\/repos\/(owned|bevry-creations|balupton-contributions)\.(svg|json)$/);
  if (match) return { type: "repos", id: match[1], format: match[2] };
  match = pathname.match(/^\/v1\/repos\.(svg|json)$/);
  if (match) return { type: "repos", id: "owned", format: match[1] };
  match = pathname.match(/^\/v1\/sponsors\/(github|opencollective)\.(svg|json)$/);
  if (match) return { type: "sponsors", id: match[1], format: match[2] };
  match = pathname.match(/^\/v1\/sponsors\.(svg|json)$/);
  if (match) return { type: "sponsors", id: "github", format: match[1] };
  match = pathname.match(/^\/v1\/billing\/([a-z0-9-]+)\.(svg|json)$/);
  if (match) return { type: "billing", id: match[1], format: match[2] };
  match = pathname.match(/^\/v1\/discourse\.(svg|json)$/);
  if (match) return { type: "discourse", id: "community", format: match[1] };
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

function methodNotAllowed(allow) {
  return new Response(JSON.stringify({ error: "Method not allowed" }) + "\n", {
    status: 405,
    headers: baseHeaders("application/json; charset=utf-8", { Allow: allow }),
  });
}

export async function handleRequest(request, env = {}, ctx = {}) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const isHead = request.method === "HEAD";
  const host = url.hostname.toLowerCase();

  if (host === "balupton.com" || host === "www.balupton.com") {
    const target = new URL(`https://impact.balupton.com${pathname}${url.search}`);
    return new Response(null, {
      status: 302,
      headers: { Location: target.toString(), "Cache-Control": "no-store" },
    });
  }

  if (pathname.startsWith("/api/auth/")) {
    if (pathname === "/api/auth/request") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return handleAuthRequest(request, env, ctx);
    }
    if (pathname === "/api/auth/verify") {
      if (request.method === "GET" || request.method === "HEAD") {
        const response = await handleAuthVerifyGet(request, env);
        return isHead ? new Response(null, { status: response.status, headers: response.headers }) : response;
      }
      if (request.method === "POST") return handleAuthVerifyPost(request, env);
      return methodNotAllowed("GET, HEAD, POST");
    }
    if (pathname === "/api/auth/session") {
      if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed("GET, HEAD");
      const response = await handleAuthSession(request, env);
      return isHead ? new Response(null, { status: response.status, headers: response.headers }) : response;
    }
    if (pathname === "/api/auth/logout") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      return handleAuthLogout(request, env);
    }
    return authErrorPage(404, "Not found", "Unknown auth endpoint.");
  }

  if (pathname === "/api/owner/billing") {
    if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed("GET, HEAD");
    const session = await getPreviewSession(request, env);
    if (!session) {
      const response = authJson({ error: "Owner sign-in required" }, 401, { "Cache-Control": "private, no-store" });
      return isHead ? new Response(null, { status: response.status, headers: response.headers }) : response;
    }
    const response = authJson(ownerBilling, 200, { "Cache-Control": "private, no-store", "Set-Cookie": session.cookie });
    return isHead ? new Response(null, { status: response.status, headers: response.headers }) : response;
  }

  if (pathname === "/preview" || pathname === "/preview.html") {
    if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed("GET, HEAD");
    const session = await getPreviewSession(request, env);
    if (!session) {
      if (pathname === "/preview.html") {
        return new Response(null, { status: 302, headers: { Location: "/preview", "Cache-Control": "no-store" } });
      }
      const response = loginPage(env);
      return isHead ? new Response(null, { status: response.status, headers: response.headers }) : response;
    }
    if (!env?.ASSETS?.fetch) return authErrorPage(503, "Preview unavailable", "The preview page asset is not available.");
    const assetResponse = await env.ASSETS.fetch(new Request(new URL("/preview.html", url).toString(), { method: "GET", headers: request.headers }));
    if (!assetResponse.ok) return authErrorPage(503, "Preview unavailable", "The preview page asset could not be loaded.");
    const headers = new Headers(assetResponse.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("Referrer-Policy", "no-referrer");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Set-Cookie", session.cookie);
    const response = new Response(isHead ? null : await assetResponse.arrayBuffer(), { status: 200, headers });
    return response;
  }

  if (!methodAllowed(request.method)) {
    return methodNotAllowed("GET, HEAD");
  }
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

  if (pathname === "/v1/directory.json") {
    const snapshot = await loadSnapshot(env);
    return finish(jsonResponse(buildDirectoryPayload(snapshot)));
  }

  if (pathname === "/v1/crates.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildCratesPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no data for Rust crates"));
  }

  if (pathname === "/v1/social.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildSocialPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no social data"));
  }

  if (pathname === "/v1/cloudflare.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildCloudflarePayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no Cloudflare analytics"));
  }

  if (pathname === "/v1/gists.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildGistsPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no gists data"));
  }

  if (pathname === "/v1/education.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildEducationPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no education data"));
  }

  if (pathname === "/v1/stackexchange.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildStackExchangePayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no Stack Exchange data"));
  }

  if (pathname === "/v1/gitlab.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildGitlabPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no GitLab data"));
  }

  if (pathname === "/v1/researchgate.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildResearchGatePayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no ResearchGate data"));
  }

  if (pathname === "/v1/career.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildCareerPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no career data"));
  }

  if (pathname === "/v1/coda.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildCodaPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no Coda Packs data"));
  }

  if (pathname === "/v1/employee-income.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildEmployeeIncomePayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no employee income data"));
  }

  if (pathname === "/v1/funding.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildFundingPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no funding sources"));
  }

  if (pathname === "/v1/billing.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildBillingPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no billing data"));
  }

  if (pathname === "/v1/tidelift.json") {
    const snapshot = await loadSnapshot(env);
    const payload = buildTideliftPayload(snapshot);
    return finish(payload ? jsonResponse(payload) : errorResponse(404, "Snapshot has no TideLift data"));
  }

  if (pathname.startsWith("/v1/")) {
    const scope = parseScope(pathname);
    if (!scope) return finish(errorResponse(404, "Not found"));
    const options = queryOptions(url);
    if (options.error) return finish(errorResponse(400, options.error));
    const snapshot = await loadSnapshot(env);

    let payload = null;
    let model = null;
    let known = true;
    if (scope.type === "npm") {
      known = NPM_SCOPES.includes(scope.id);
      if (scope.format === "json") payload = known ? buildNpmPayload(snapshot, scope.id) : null;
      else model = known ? buildNpmModel(snapshot, scope.id) : null;
    } else if (scope.type === "repos") {
      known = REPO_SCOPES.includes(scope.id);
      if (scope.format === "json") payload = known ? buildReposPayload(snapshot, scope.id) : null;
      else model = known ? buildReposModel(snapshot, scope.id) : null;
    } else if (scope.type === "sponsors") {
      known = SPONSOR_SCOPES.includes(scope.id);
      if (scope.format === "json") payload = known ? buildSponsorsPayload(snapshot, scope.id) : null;
      else model = known ? buildSponsorsModel(snapshot, scope.id) : null;
    } else if (scope.type === "billing") {
      known = BILLING_SCOPES.includes(scope.id);
      if (scope.format === "json") payload = known ? buildBillingProviderPayload(snapshot, scope.id) : null;
      else model = known ? buildBillingModel(snapshot, scope.id) : null;
    } else if (scope.type === "discourse") {
      known = DISCOURSE_SCOPES.includes(scope.id);
      if (scope.format === "json") payload = known ? buildDiscoursePayload(snapshot) : null;
      else model = known ? buildDiscourseModel(snapshot) : null;
    }

    if (!known) return finish(errorResponse(404, `Unknown ${scope.type} scope "${scope.id}"`));
    if (scope.format === "json") {
      if (!payload) return finish(errorResponse(404, "Snapshot has no data for this scope"));
      return finish(jsonResponse(payload));
    }
    if (!model) return finish(errorResponse(404, "Snapshot has no data for this scope"));
    const etag = `W/"${snapshot.generatedAt}-${scope.type}-${scope.id}-${options.design}-${options.theme}"`;
    const headers = baseHeaders("image/svg+xml; charset=utf-8", { ETag: etag });
    if (request.headers.get("if-none-match") === etag) return finish(new Response(null, { status: 304, headers }));
    return finish(new Response(renderBanner(model, options), { status: 200, headers }));
  }

  if (pathname === "/record") {
    if (!env?.ASSETS?.fetch) return finish(new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
    const recordAsset = await env.ASSETS.fetch(new Request(new URL("/record.html", url).toString(), { method: request.method, headers: request.headers }));
    if (!recordAsset.ok) return finish(new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
    const headers = new Headers(recordAsset.headers);
    headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    return finish(new Response(recordAsset.body, { status: 200, headers }));
  }

  if (pathname === "/balupton.html" && host !== "impact.balupton.com") {
    return new Response(null, { status: 301, headers: { Location: "https://impact.balupton.com/" } });
  }

  if (env?.ASSETS?.fetch) {
    let assetResponse;
    if (host === "impact.balupton.com" && (pathname === "/" || pathname === "/index.html")) {
      const assetRequest = new Request(new URL("/balupton.html", url).toString(), {
        method: request.method,
        headers: request.headers,
      });
      assetResponse = await env.ASSETS.fetch(assetRequest);
    } else {
      assetResponse = await env.ASSETS.fetch(request);
    }
    const contentType = assetResponse.headers.get("content-type") || "";
    if (contentType.includes("text/html")) {
      const headers = new Headers(assetResponse.headers);
      headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
      return new Response(assetResponse.body, { status: assetResponse.status, headers });
    }
    return assetResponse;
  }
  return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
