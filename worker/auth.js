// Stateless magic-link auth adapted from bevry-vibes/bevry-auth.
// Upstream primitives and strategy:
// https://github.com/bevry-vibes/bevry-auth/blob/main/src/mod.ts
// https://github.com/bevry-vibes/bevry-auth/blob/main/auth.md
//
// Application-specific storage, owner account, email copy, and UI live here.
// One AES-GCM encrypted __Host-impact-session cookie carries either the
// browser-bound pending magic-link state or the signed-in owner session.

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const keys = new Map();

export const SESSION_COOKIE_NAME = "__Host-impact-session";
const SESSION_CONTEXT = "impact:session";
const SESSION_IDLE_MS = 3 * 24 * 60 * 60 * 1000;
const PENDING_TTL_MS = 60 * 60 * 1000;
const DEFAULT_OWNER_EMAILS = "b@lupton.cc,b@bevry.me";

export function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(value) {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function randomToken(bytes = 32) {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function hashToken(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return base64UrlEncode(new Uint8Array(digest));
}

function getKey(secret) {
  let key = keys.get(secret);
  if (!key) {
    const raw = base64UrlDecode(secret);
    if (raw.length !== 32) throw new Error("SESSION_ENCRYPTION_KEY must be 32 bytes in base64url");
    key = crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    keys.set(secret, key);
  }
  return key;
}

export async function encryptJson(secret, value, context = SESSION_CONTEXT) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: encoder.encode(context),
      tagLength: 128,
    },
    await getKey(secret),
    encoder.encode(JSON.stringify(value)),
  );
  return `v1.${base64UrlEncode(iv)}.${base64UrlEncode(new Uint8Array(ciphertext))}`;
}

export async function decryptJson(secret, token, context = SESSION_CONTEXT) {
  const [version, iv, ciphertext] = String(token || "").split(".");
  if (version !== "v1" || !iv || !ciphertext) return null;
  try {
    const plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64UrlDecode(iv),
        additionalData: encoder.encode(context),
        tagLength: 128,
      },
      await getKey(secret),
      base64UrlDecode(ciphertext),
    );
    return JSON.parse(decoder.decode(plaintext));
  } catch {
    return null;
  }
}

export function constantTimeEqual(left, right) {
  const a = encoder.encode(String(left));
  const b = encoder.encode(String(right));
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0;
}

export function readCookie(request, name) {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

export function isExpired(expiresAt, now = Date.now()) {
  return !(typeof expiresAt === "number" && Number.isFinite(expiresAt)) || expiresAt <= now;
}

export function createSessionCookie(name, value, maxAgeSeconds) {
  return `${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookie(name) {
  return `${name}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function isSameOriginRequest(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  if (site === "same-origin" || site === "none") return true;
  return origin === new URL(request.url).origin;
}

function parseHttpOrigin(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
  } catch {
    // not a URL
  }
  return null;
}

export function getRequestOrigin(request, publicOrigin) {
  const configured = parseHttpOrigin(publicOrigin);
  if (configured) return configured;
  const browserOrigin = parseHttpOrigin(request.headers.get("origin")) || parseHttpOrigin(request.headers.get("referer"));
  if (browserOrigin) return browserOrigin;
  return new URL(request.url).origin;
}

export function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return request.headers.get("cf-connecting-ip") || forwarded?.split(",")[0]?.trim() || "local";
}

const memoryLimits = new Map();
export async function isRateLimited(binding, key, { limit = 20, periodMs = 60_000 } = {}) {
  if (binding?.limit) {
    const { success } = await binding.limit({ key });
    return !success;
  }
  const now = Date.now();
  const entry = memoryLimits.get(key);
  if (!entry || now - entry.startedAt > periodMs) {
    memoryLimits.set(key, { startedAt: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export function getOwnerEmails(env = {}) {
  return String(env.OWNER_EMAILS || DEFAULT_OWNER_EMAILS)
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function getOwnerName(env = {}) {
  return String(env.OWNER_NAME || "Benjamin Lupton");
}

function getSecret(env) {
  const secret = env.SESSION_ENCRYPTION_KEY;
  if (!secret) throw new Error("SESSION_ENCRYPTION_KEY is missing");
  return secret;
}

export function sanitizeReturnTo(value, fallback = "/") {
  const raw = String(value || "").trim();
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\r\n\t]/.test(raw)) return fallback;
  try {
    const checked = new URL(raw, "https://impact.invalid");
    if (checked.origin !== "https://impact.invalid") return fallback;
    return checked.pathname + checked.search + checked.hash;
  } catch {
    return fallback;
  }
}

export async function readSignedInSession(request, env) {
  try {
    const secret = getSecret(env);
    const token = readCookie(request, SESSION_COOKIE_NAME);
    if (!token) return null;
    const state = await decryptJson(secret, token, SESSION_CONTEXT);
    if (!state || state.state !== "signed-in" || state.accountKind !== "owner") return null;
    if (!getOwnerEmails(env).includes(String(state.accountId || "").toLowerCase())) return null;
    if (isExpired(state.expiresAt)) return null;
    return state;
  } catch {
    return null;
  }
}

export async function issueSessionCookie(env, state, maxAgeSeconds) {
  const token = await encryptJson(getSecret(env), state, SESSION_CONTEXT);
  return createSessionCookie(SESSION_COOKIE_NAME, token, maxAgeSeconds);
}

export function refreshSignedInState(state, now = Date.now()) {
  return { ...state, expiresAt: now + SESSION_IDLE_MS };
}

function baseAuthHeaders(contentType, extra = {}) {
  return {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  };
}

export function authJson(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data) + "\n", {
    status,
    headers: baseAuthHeaders("application/json; charset=utf-8", extraHeaders),
  });
}

export function authErrorPage(status, title, message, extraHeaders = {}) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · impact</title>
  <link rel="stylesheet" href="/styles.css?v=20261228t">
</head>
<body class="auth-body">
  <main class="auth-card">
    <p class="eyebrow">impact · owner access</p>
    <h1>${title}</h1>
    <p>${message}</p>
    <p><a class="button secondary" href="/">Back to impact.bevry.me</a></p>
  </main>
</body>
</html>`;
  return new Response(html, { status, headers: baseAuthHeaders("text/html; charset=utf-8", extraHeaders) });
}

export function loginPage(env = {}) {
  const email = getOwnerEmails(env)[0] || "";
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Owner sign in · impact</title>
  <meta name="robots" content="noindex, nofollow">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css?v=20261228t">
</head>
<body class="auth-body">
  <main class="auth-card">
    <p class="eyebrow">impact · owner access</p>
    <h1>Owner sign in</h1>
    <p class="muted">Sign in as the owner to unlock billing-card detail and preview designs, themes, and embed snippets.</p>
    <form id="auth-request-form" class="auth-form" autocomplete="on">
      <label for="auth-email">Owner email</label>
      <input id="auth-email" name="email" type="email" required autocomplete="email" placeholder="${email}" value="${email}">
      <button type="submit" class="button primary">Email me a sign-in link</button>
    </form>
    <p id="auth-status" class="auth-status" role="status" aria-live="polite"></p>
    <p class="small"><a href="/">Back to impact.bevry.me</a></p>
  </main>
  <script src="/auth-page.js?v=20261228t" defer></script>
</body>
</html>`;
  return new Response(html, { status: 200, headers: baseAuthHeaders("text/html; charset=utf-8") });
}

export function verifyPage(token) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Confirm owner sign in · impact</title>
  <meta name="robots" content="noindex, nofollow">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css?v=20261228t">
</head>
<body class="auth-body">
  <main class="auth-card">
    <p class="eyebrow">impact · owner access</p>
    <h1>Confirm sign in</h1>
    <p class="muted">This link is valid for this browser for one hour. Confirm to complete owner sign-in.</p>
    <form method="POST" action="/api/auth/verify" class="auth-form">
      <input type="hidden" name="token" value="${String(token).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]))}">
      <button type="submit" class="button primary">Complete sign in</button>
    </form>
    <p class="small"><a href="/">Cancel and return home</a></p>
  </main>
</body>
</html>`;
  return new Response(html, { status: 200, headers: baseAuthHeaders("text/html; charset=utf-8") });
}

async function readRequestBody(request) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    try {
      return await request.json();
    } catch {
      return {};
    }
  }
  if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    try {
      const form = await request.formData();
      return Object.fromEntries(form.entries());
    } catch {
      return {};
    }
  }
  return {};
}

async function sendMagicLink(env, to, link) {
  const base = String(env.RELOOP_BASE_URL || "https://reloop.sh").replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${base}/api/mail/v1/send`, {
      method: "POST",
      headers: {
        "x-api-key": env.RELOOP_API_KEY,
        "Content-Type": "application/json",
        "User-Agent": "impact-worker/0.1 (+https://impact.bevry.me)",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to,
        subject: "Sign in to impact.bevry.me",
        text: `Use this link to sign in as the owner on impact.bevry.me:\n\n${link}\n\nThis link expires in one hour and only works in this browser.\n`,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`Reloop HTTP ${response.status}: ${body.slice(0, 180)}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

function authReady(env) {
  return Boolean(env.SESSION_ENCRYPTION_KEY);
}

function emailReady(env) {
  return Boolean(env.RELOOP_API_KEY && env.EMAIL_FROM) || env.AUTH_DEV_LINK === "true";
}

export async function handleAuthRequest(request, env, ctx) {
  if (!isSameOriginRequest(request)) return authErrorPage(403, "Request blocked", "This request did not come from impact.bevry.me.");
  const ipHash = await hashToken(clientIp(request));
  if (await isRateLimited(env.AUTH_RATE_LIMIT, `auth-request:${ipHash}`)) {
    return authErrorPage(429, "Too many attempts", "Please wait a minute before requesting another sign-in link.");
  }
  if (!authReady(env) || !emailReady(env)) {
    console.error("auth request failed closed: missing SESSION_ENCRYPTION_KEY or email delivery configuration");
    return authErrorPage(503, "Sign-in is not configured", "The owner sign-in service is not configured yet. Please contact the site owner.");
  }
  const body = await readRequestBody(request);
  const email = String(body.email || "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return authErrorPage(400, "Check the email address", "Enter a valid email address to request a sign-in link.");
  }
  const emailHash = await hashToken(email);
  if (await isRateLimited(env.AUTH_RATE_LIMIT, `auth-request-email:${emailHash}`, { limit: 5, periodMs: 60_000 })) {
    return authErrorPage(429, "Too many attempts", "Please wait a minute before requesting another sign-in link.");
  }
  const owners = getOwnerEmails(env);
  if (!owners.includes(email)) {
    return authJson({ ok: true, message: "If that address is the owner, a sign-in link has been sent." });
  }
  const now = Date.now();
  const token = randomToken(32);
  const tokenHash = await hashToken(token);
  const origin = getRequestOrigin(request, env.PUBLIC_ORIGIN);
  let defaultReturnTo = "/";
  try {
    const referer = request.headers.get("referer");
    if (referer) {
      const refUrl = new URL(referer);
      if (refUrl.origin === origin) defaultReturnTo = refUrl.pathname + refUrl.search;
    }
  } catch {}
  const returnTo = sanitizeReturnTo(body.returnTo, defaultReturnTo);
  const state = {
    version: 1,
    state: "awaiting-email-link",
    accountId: email,
    accountKind: "owner",
    magicLinkTokenHash: tokenHash,
    returnTo,
    createdAt: now,
    expiresAt: now + PENDING_TTL_MS,
  };
  const cookie = await issueSessionCookie(env, state, Math.floor(PENDING_TTL_MS / 1000));
  const link = `${origin}/api/auth/verify?token=${encodeURIComponent(token)}`;
  if (env.RELOOP_API_KEY && env.EMAIL_FROM) {
    try {
      await sendMagicLink(env, email, link);
    } catch (error) {
      console.error(`auth email delivery failed: ${error?.message || error}`);
      return authErrorPage(503, "Email delivery failed", "Could not send the sign-in link. Please try again shortly.");
    }
  } else if (env.AUTH_DEV_LINK === "true") {
    console.log(`[auth dev link] ${email}: ${link}`);
  }
  return authJson(
    {
      ok: true,
      message: "If that address is the owner, a sign-in link has been sent.",
      ...(env.AUTH_DEV_LINK === "true" ? { devLink: link } : {}),
    },
    200,
    { "Set-Cookie": cookie },
  );
}

async function validatePending(request, env, token) {
  const secret = env.SESSION_ENCRYPTION_KEY;
  if (!secret) return { error: "config" };
  const cookie = readCookie(request, SESSION_COOKIE_NAME);
  if (!cookie) return { error: "mismatch" };
  const state = await decryptJson(secret, cookie, SESSION_CONTEXT);
  if (!state || state.state !== "awaiting-email-link" || state.accountKind !== "owner") return { error: "mismatch" };
  if (!getOwnerEmails(env).includes(String(state.accountId || "").toLowerCase())) return { error: "mismatch" };
  if (isExpired(state.expiresAt)) return { error: "expired" };
  if (!token || !state.magicLinkTokenHash) return { error: "mismatch" };
  const tokenHash = await hashToken(token);
  if (!constantTimeEqual(tokenHash, state.magicLinkTokenHash)) return { error: "mismatch" };
  return { state };
}

export async function handleAuthVerifyGet(request, env) {
  const ipHash = await hashToken(clientIp(request));
  if (await isRateLimited(env.AUTH_RATE_LIMIT, `auth-verify:${ipHash}`)) {
    return authErrorPage(429, "Too many attempts", "Please wait a minute before trying the sign-in link again.");
  }
  if (!authReady(env)) return authErrorPage(503, "Sign-in is not configured", "The owner sign-in service is not configured yet.");
  const url = new URL(request.url);
  const token = url.searchParams.get("token") || "";
  const result = await validatePending(request, env, token);
  if (result.error === "expired") return authErrorPage(410, "Sign-in link expired", "Request a new sign-in link from the owner preview page.");
  if (result.error === "config") return authErrorPage(503, "Sign-in is not configured", "The owner sign-in service is not configured yet.");
  if (result.error === "mismatch") return authErrorPage(400, "Browser mismatch", "Open the sign-in link in the same browser that requested it, or request a new link.");
  return verifyPage(token);
}

export async function handleAuthVerifyPost(request, env) {
  if (!isSameOriginRequest(request)) return authErrorPage(403, "Request blocked", "This request did not come from impact.bevry.me.");
  const ipHash = await hashToken(clientIp(request));
  if (await isRateLimited(env.AUTH_RATE_LIMIT, `auth-verify:${ipHash}`)) {
    return authErrorPage(429, "Too many attempts", "Please wait a minute before trying the sign-in link again.");
  }
  if (!authReady(env)) return authErrorPage(503, "Sign-in is not configured", "The owner sign-in service is not configured yet.");
  const body = await readRequestBody(request);
  const token = String(body.token || "");
  const result = await validatePending(request, env, token);
  if (result.error === "expired") return authErrorPage(410, "Sign-in link expired", "Request a new sign-in link from the owner preview page.");
  if (result.error === "config") return authErrorPage(503, "Sign-in is not configured", "The owner sign-in service is not configured yet.");
  if (result.error === "mismatch") return authErrorPage(400, "Browser mismatch", "Open the sign-in link in the same browser that requested it, or request a new link.");
  const now = Date.now();
  const signedIn = {
    version: 1,
    state: "signed-in",
    accountId: result.state.accountId,
    accountKind: "owner",
    name: getOwnerName(env),
    role: "owner",
    signedInAt: now,
    expiresAt: now + SESSION_IDLE_MS,
    logoutFormToken: randomToken(24),
  };
  const cookie = await issueSessionCookie(env, signedIn, Math.floor(SESSION_IDLE_MS / 1000));
  return new Response(null, {
    status: 303,
    headers: baseAuthHeaders("text/plain; charset=utf-8", {
      Location: sanitizeReturnTo(result.state.returnTo, "/"),
      "Set-Cookie": cookie,
    }),
  });
}

export async function handleAuthSession(request, env) {
  const state = await readSignedInSession(request, env);
  if (!state) return authJson({ authenticated: false });
  const refreshed = refreshSignedInState(state);
  const cookie = await issueSessionCookie(env, refreshed, Math.floor(SESSION_IDLE_MS / 1000));
  return authJson(
    {
      authenticated: true,
      account: { name: refreshed.name || getOwnerName(env), email: refreshed.accountId, role: refreshed.role || "owner" },
      logoutFormToken: refreshed.logoutFormToken,
    },
    200,
    { "Set-Cookie": cookie },
  );
}

export async function handleAuthLogout(request, env) {
  if (!isSameOriginRequest(request)) return authErrorPage(403, "Request blocked", "This request did not come from impact.bevry.me.");
  const state = await readSignedInSession(request, env);
  const body = await readRequestBody(request);
  const token = String(body.token || "");
  if (state && !constantTimeEqual(token, state.logoutFormToken || "")) {
    return authErrorPage(403, "Logout blocked", "The logout token did not match this session.");
  }
  return authJson({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(SESSION_COOKIE_NAME) });
}

export async function getPreviewSession(request, env) {
  const state = await readSignedInSession(request, env);
  if (!state) return null;
  const refreshed = refreshSignedInState(state);
  const cookie = await issueSessionCookie(env, refreshed, Math.floor(SESSION_IDLE_MS / 1000));
  return { state: refreshed, cookie };
}
