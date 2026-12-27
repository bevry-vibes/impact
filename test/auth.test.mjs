import assert from "node:assert/strict";
import test from "node:test";

import { handleRequest } from "../worker/index.js";
import {
  base64UrlEncode,
  clearSessionCookie,
  constantTimeEqual,
  createSessionCookie,
  decryptJson,
  encryptJson,
  getRequestOrigin,
  hashToken,
  isExpired,
  isSameOriginRequest,
  readCookie,
  sanitizeReturnTo,
  SESSION_COOKIE_NAME,
} from "../worker/auth.js";

const SECRET = base64UrlEncode(new Uint8Array(32).fill(7));
const ORIGIN = "https://impact.bevry.me";

function makeEnv(overrides = {}) {
  return {
    SNAPSHOT_URL: "local",
    SESSION_ENCRYPTION_KEY: SECRET,
    AUTH_DEV_LINK: "true",
    PUBLIC_ORIGIN: ORIGIN,
    OWNER_EMAILS: "b@lupton.cc",
    ...overrides,
    ASSETS: {
      async fetch(request) {
        const path = new URL(request.url).pathname;
        if (path === "/") return new Response("<!doctype html><title>landing</title>", { headers: { "Content-Type": "text/html" } });
        if (path === "/preview.html") return new Response("<!doctype html><title>preview</title><main>OWNER GALLERY</main>", { headers: { "Content-Type": "text/html" } });
        return new Response("Not found\n", { status: 404 });
      },
    },
  };
}

function cookieFromResponse(response) {
  const header = response.headers.get("set-cookie") || "";
  const pair = header.split(";")[0];
  return pair.includes("=") ? pair : null;
}

function sameOriginHeaders(extra = {}) {
  return { Origin: ORIGIN, "Sec-Fetch-Site": "same-origin", ...extra };
}

test("bevry-auth primitives encrypt, decrypt, reject tampering, and expire", async () => {
  const state = { state: "signed-in", accountId: "b@lupton.cc" };
  const token = await encryptJson(SECRET, state, "impact:session");
  assert.deepEqual(await decryptJson(SECRET, token, "impact:session"), state);
  assert.equal(await decryptJson(SECRET, token, "other:context"), null);
  const tampered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
  assert.equal(await decryptJson(SECRET, tampered, "impact:session"), null);
  assert.equal(await decryptJson(SECRET, "not-a-token", "impact:session"), null);
  assert.equal(isExpired(Date.now() - 1), true);
  assert.equal(isExpired(Date.now() + 60_000), false);
  assert.equal(isExpired(undefined), true);
  assert.equal(constantTimeEqual("abc", "abc"), true);
  assert.equal(constantTimeEqual("abc", "abd"), false);
  assert.equal(constantTimeEqual("abc", "abcd"), false);
  const cookie = createSessionCookie(SESSION_COOKIE_NAME, "v1.x.y", 3600);
  assert.match(cookie, /^__Host-impact-session=v1\.x\.y; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=3600$/);
  assert.match(clearSessionCookie(SESSION_COOKIE_NAME), /Max-Age=0$/);
  const request = new Request(`${ORIGIN}/preview`, { headers: { Cookie: "a=1; __Host-impact-session=v1.x.y; b=2" } });
  assert.equal(readCookie(request, SESSION_COOKIE_NAME), "v1.x.y");
  assert.equal(readCookie(request, "missing"), null);
  assert.equal(await hashToken("abc"), await hashToken("abc"));
  assert.notEqual(await hashToken("abc"), await hashToken("abcd"));
});

test("origin and same-origin checks follow the bevry-auth rules", () => {
  const request = new Request("https://impact.bevry.me/api/auth/request", { method: "POST", headers: { Origin: "https://impact.bevry.me", "Sec-Fetch-Site": "same-origin" } });
  assert.equal(isSameOriginRequest(request), true);
  assert.equal(getRequestOrigin(request, "https://configured.example"), "https://configured.example");
  assert.equal(getRequestOrigin(request), "https://impact.bevry.me");
  const crossSite = new Request("https://impact.bevry.me/api/auth/request", { method: "POST", headers: { Origin: "https://impact.bevry.me", "Sec-Fetch-Site": "cross-site" } });
  assert.equal(isSameOriginRequest(crossSite), false);
  const otherOrigin = new Request("https://impact.bevry.me/api/auth/request", { method: "POST", headers: { Origin: "https://evil.example" } });
  assert.equal(isSameOriginRequest(otherOrigin), false);
  const referer = new Request("https://dev.localhost/api/auth/request", { method: "POST", headers: { Referer: "https://impact.bevry.me/preview" } });
  assert.equal(getRequestOrigin(referer), "https://impact.bevry.me");
});

test("magic-link request is owner-only and dev mode returns a browser-bound link", async () => {
  const env = makeEnv();
  const url = `${ORIGIN}/api/auth/request`;
  const response = await handleRequest(
    new Request(url, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.1" }),
      body: JSON.stringify({ email: "b@lupton.cc" }),
    }),
    env,
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  const data = await response.json();
  assert.equal(data.ok, true);
  assert.ok(data.devLink.startsWith(`${ORIGIN}/api/auth/verify?token=`));
  assert.ok(cookieFromResponse(response));

  const unknown = await handleRequest(
    new Request(url, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.2" }),
      body: JSON.stringify({ email: "stranger@example.com" }),
    }),
    env,
  );
  assert.equal(unknown.status, 200);
  assert.equal(unknown.headers.get("set-cookie"), null);
  const unknownData = await unknown.json();
  assert.equal(unknownData.message, data.message);
  assert.equal(unknownData.devLink, undefined);
});

test("magic-link verify sets a signed-in cookie, preview is server-gated, and logout clears it", async () => {
  const env = makeEnv();
  const requestResponse = await handleRequest(
    new Request(`${ORIGIN}/api/auth/request`, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.3" }),
      body: JSON.stringify({ email: "b@lupton.cc", returnTo: "/preview" }),
    }),
    env,
  );
  const pendingCookie = cookieFromResponse(requestResponse);
  const { devLink } = await requestResponse.json();
  const token = new URL(devLink).searchParams.get("token");

  const unauthPreview = await handleRequest(new Request(`${ORIGIN}/preview`, { headers: { "cf-connecting-ip": "198.51.100.3" } }), env);
  assert.equal(unauthPreview.status, 200);
  const unauthBody = await unauthPreview.text();
  assert.ok(unauthBody.includes("Owner sign in"));
  assert.ok(!unauthBody.includes("OWNER GALLERY"));
  const directAsset = await handleRequest(new Request(`${ORIGIN}/preview.html`, { headers: { "cf-connecting-ip": "198.51.100.3" } }), env);
  assert.equal(directAsset.status, 302);
  assert.equal(directAsset.headers.get("location"), "/preview");

  const verifyGet = await handleRequest(new Request(devLink, { headers: { Cookie: pendingCookie, "cf-connecting-ip": "198.51.100.3" } }), env);
  assert.equal(verifyGet.status, 200);
  const verifyBody = await verifyGet.text();
  assert.ok(verifyBody.includes("Confirm sign in"));
  assert.ok(verifyBody.includes(token));
  assert.equal(verifyGet.headers.get("referrer-policy"), "no-referrer");

  const form = new URLSearchParams({ token });
  const verifyPost = await handleRequest(
    new Request(`${ORIGIN}/api/auth/verify`, {
      method: "POST",
      headers: sameOriginHeaders({ Cookie: pendingCookie, "Content-Type": "application/x-www-form-urlencoded", "cf-connecting-ip": "198.51.100.3" }),
      body: form.toString(),
    }),
    env,
  );
  assert.equal(verifyPost.status, 303);
  assert.equal(verifyPost.headers.get("location"), "/preview");
  const sessionCookie = cookieFromResponse(verifyPost);
  assert.ok(sessionCookie);

  const preview = await handleRequest(new Request(`${ORIGIN}/preview`, { headers: { Cookie: sessionCookie, "cf-connecting-ip": "198.51.100.3" } }), env);
  assert.equal(preview.status, 200);
  assert.ok((await preview.text()).includes("OWNER GALLERY"));
  assert.ok(preview.headers.get("set-cookie"));
  assert.match(preview.headers.get("cache-control"), /no-store/);

  const sessionResponse = await handleRequest(new Request(`${ORIGIN}/api/auth/session`, { headers: { Cookie: sessionCookie } }), env);
  const session = await sessionResponse.json();
  assert.equal(session.authenticated, true);
  assert.equal(session.account.email, "b@lupton.cc");
  assert.ok(session.logoutFormToken);
  assert.ok(sessionResponse.headers.get("set-cookie"));

  const logout = await handleRequest(
    new Request(`${ORIGIN}/api/auth/logout`, {
      method: "POST",
      headers: sameOriginHeaders({ Cookie: sessionCookie, "Content-Type": "application/json" }),
      body: JSON.stringify({ token: session.logoutFormToken }),
    }),
    env,
  );
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie") || "", /Max-Age=0/);
});

test("verify rejects browser mismatches, tampered links, expired pending state, and cross-site requests", async () => {
  const env = makeEnv();
  const requestResponse = await handleRequest(
    new Request(`${ORIGIN}/api/auth/request`, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.4" }),
      body: JSON.stringify({ email: "b@lupton.cc" }),
    }),
    env,
  );
  const pendingCookie = cookieFromResponse(requestResponse);
  const { devLink } = await requestResponse.json();
  const token = new URL(devLink).searchParams.get("token");

  const crossSite = await handleRequest(
    new Request(`${ORIGIN}/api/auth/request`, {
      method: "POST",
      headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "b@lupton.cc" }),
    }),
    env,
  );
  assert.equal(crossSite.status, 403);

  const noCookie = await handleRequest(new Request(devLink, { headers: { "cf-connecting-ip": "198.51.100.4" } }), env);
  assert.equal(noCookie.status, 400);
  const badToken = await handleRequest(
    new Request(devLink.replace(token, "wrong-token"), { headers: { Cookie: pendingCookie, "cf-connecting-ip": "198.51.100.4" } }),
    env,
  );
  assert.equal(badToken.status, 400);

  const expiredState = {
    version: 1,
    state: "awaiting-email-link",
    accountId: "b@lupton.cc",
    accountKind: "owner",
    magicLinkTokenHash: await hashToken("expired-token"),
    createdAt: Date.now() - 7_200_000,
    expiresAt: Date.now() - 3_600_000,
  };
  const expiredToken = await encryptJson(SECRET, expiredState, "impact:session");
  const expiredCookie = `${SESSION_COOKIE_NAME}=${expiredToken}`;
  const expired = await handleRequest(new Request(`${ORIGIN}/api/auth/verify?token=expired-token`, { headers: { Cookie: expiredCookie, "cf-connecting-ip": "198.51.100.4" } }), env);
  assert.equal(expired.status, 410);

  const tamperedCookie = `${SESSION_COOKIE_NAME}=${expiredToken.slice(0, -1)}x`;
  const previewTampered = await handleRequest(new Request(`${ORIGIN}/preview`, { headers: { Cookie: tamperedCookie } }), env);
  assert.ok((await previewTampered.text()).includes("Owner sign in"));
});

test("missing email provider fails closed without leaking a magic link", async () => {
  const env = makeEnv({ AUTH_DEV_LINK: "false", RELOOP_API_KEY: "", EMAIL_FROM: "" });
  const response = await handleRequest(
    new Request(`${ORIGIN}/api/auth/request`, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.5" }),
      body: JSON.stringify({ email: "b@lupton.cc" }),
    }),
    env,
  );
  assert.equal(response.status, 503);
  const body = await response.text();
  assert.ok(!body.includes("/api/auth/verify?token="));
  assert.equal(response.headers.get("set-cookie"), null);
});

test("owner sign-in returns to safe same-origin paths only", async () => {
  assert.equal(sanitizeReturnTo("/"), "/");
  assert.equal(sanitizeReturnTo("/balupton.html?x=1#income"), "/balupton.html?x=1#income");
  assert.equal(sanitizeReturnTo("/record.html?kind=income&id=billing-bevry"), "/record.html?kind=income&id=billing-bevry");
  assert.equal(sanitizeReturnTo("https://evil.example/"), "/");
  assert.equal(sanitizeReturnTo("//evil.example/"), "/");
  assert.equal(sanitizeReturnTo("/\\evil.example/"), "/");
  assert.equal(sanitizeReturnTo("javascript:alert(1)"), "/");
  assert.equal(sanitizeReturnTo("/ok", "/fallback"), "/ok");

  const env = makeEnv();
  const email = "b@lupton.cc";
  const requestResponse = await handleRequest(
    new Request(`${ORIGIN}/api/auth/request`, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.9" }),
      body: JSON.stringify({ email, returnTo: "/record.html?kind=income&id=billing-bevry" }),
    }),
    env,
  );
  const pendingCookie = cookieFromResponse(requestResponse);
  const { devLink } = await requestResponse.json();
  const token = new URL(devLink).searchParams.get("token");
  const verifyGet = await handleRequest(new Request(devLink, { headers: { Cookie: pendingCookie, "cf-connecting-ip": "198.51.100.9" } }), env);
  assert.equal(verifyGet.status, 200);
  const verifyPost = await handleRequest(
    new Request(`${ORIGIN}/api/auth/verify`, {
      method: "POST",
      headers: sameOriginHeaders({ Cookie: pendingCookie, "Content-Type": "application/x-www-form-urlencoded", "cf-connecting-ip": "198.51.100.9" }),
      body: new URLSearchParams({ token }).toString(),
    }),
    env,
  );
  assert.equal(verifyPost.status, 303);
  assert.equal(verifyPost.headers.get("location"), "/record.html?kind=income&id=billing-bevry");
});

test("owner billing endpoint is gated and returns client aggregates when signed in", async () => {
  const env = makeEnv();
  const unauth = await handleRequest(new Request(`${ORIGIN}/api/owner/billing`), env);
  assert.equal(unauth.status, 401);
  assert.equal((await unauth.json()).error, "Owner sign-in required");
  assert.match(unauth.headers.get("cache-control"), /no-store/);

  const now = Date.now();
  const signedIn = {
    version: 1,
    state: "signed-in",
    accountId: "b@lupton.cc",
    accountKind: "owner",
    name: "Benjamin Lupton",
    role: "owner",
    signedInAt: now,
    expiresAt: now + 3_600_000,
    logoutFormToken: "token",
  };
  const cookie = `${SESSION_COOKIE_NAME}=${await encryptJson(SECRET, signedIn, "impact:session")}`;
  const response = await handleRequest(new Request(`${ORIGIN}/api/owner/billing`, { headers: { Cookie: cookie } }), env);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.ok(response.headers.get("set-cookie"));
  const data = await response.json();
  assert.ok(data.providers.consulting.clients.length > 0);
  assert.ok(data.providers.consulting.clients.every((client) => client.name && client.invoices > 0));
  assert.ok(data.providers.bevry.clients.length > 0);
  assert.ok(data.providers.balupton.clients.length > 0);
});

test("both owner emails are accepted identically by default", async () => {
  const env = makeEnv({ OWNER_EMAILS: undefined });
  for (const email of ["b@lupton.cc", "b@bevry.me"]) {
    const response = await handleRequest(
      new Request(`${ORIGIN}/api/auth/request`, {
        method: "POST",
        headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": `198.51.100.${email === "b@lupton.cc" ? 7 : 8}` }),
        body: JSON.stringify({ email }),
      }),
      env,
    );
    assert.equal(response.status, 200, email);
    const data = await response.json();
    assert.equal(data.ok, true, email);
    assert.ok(data.devLink.startsWith(`${ORIGIN}/api/auth/verify?token=`), email);
    const pendingCookie = cookieFromResponse(response);
    assert.ok(pendingCookie, email);
  }
});

test("rate limiting returns 429 when the binding denies the request", async () => {
  const env = makeEnv({
    AUTH_RATE_LIMIT: {
      async limit() {
        return { success: false };
      },
    },
  });
  const response = await handleRequest(
    new Request(`${ORIGIN}/api/auth/request`, {
      method: "POST",
      headers: sameOriginHeaders({ "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.6" }),
      body: JSON.stringify({ email: "b@lupton.cc" }),
    }),
    env,
  );
  assert.equal(response.status, 429);
});
