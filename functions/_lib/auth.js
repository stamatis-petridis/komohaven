// Admin authentication: passkeys (WebAuthn) + server-side sessions in PAYMENTS_KV.
// No passwords. Keys used (all prefixed auth:):
//   auth:cred:{credentialId}  -> { user, publicKey (b64url), counter, transports, createdAt }
//   auth:creds                -> [credentialId, ...] (index for listing/revoking)
//   auth:invite:{token}       -> { user, exp (ms) }   one-time enrollment link, deleted on use
//   auth:chal:{id}            -> { challenge, kind, user?, invite?, exp }
//   auth:session:{id}         -> { user, credId, exp }
//   auth:rl:{ip}:{window}     -> attempt counter

export const CANONICAL_HOST = "komohaven.pages.dev";
export const SESSION_COOKIE = "__Host-kh_session";
export const CHALLENGE_COOKIE = "__Host-kh_chal";
export const SESSION_TTL_SEC = 12 * 60 * 60;
export const CHALLENGE_TTL_SEC = 5 * 60;
const RL_WINDOW_SEC = 15 * 60;
const RL_MAX = 20;

export function rp(env) {
  const rpID = env.AUTH_RP_ID || CANONICAL_HOST;
  return { rpID, origin: env.AUTH_ORIGIN || `https://${rpID}`, rpName: "KomoHaven Admin" };
}

export function isCanonicalHost(url, env) {
  return url.host === new URL(rp(env).origin).host;
}

export function kv(env) {
  const store = env.PAYMENTS_KV;
  if (!store || typeof store.get !== "function") throw new Error("PAYMENTS_KV not bound");
  return store;
}

export function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(str) {
  const s = str.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function randomToken(bytes = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function getCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function cookie(name, value, maxAgeSec) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}`;
}

async function getJSON(store, key) {
  const raw = await store.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_e) {
    return null;
  }
}

// ---- sessions ----
export async function createSession(env, user, credId) {
  const id = randomToken(32);
  const exp = Date.now() + SESSION_TTL_SEC * 1000;
  await kv(env).put(`auth:session:${id}`, JSON.stringify({ user, credId, exp }), {
    expirationTtl: SESSION_TTL_SEC,
  });
  return { id, cookie: cookie(SESSION_COOKIE, id, SESSION_TTL_SEC) };
}

export async function getSession(request, env) {
  const id = getCookie(request, SESSION_COOKIE);
  if (!id || !/^[A-Za-z0-9_-]{20,100}$/.test(id)) return null;
  const s = await getJSON(kv(env), `auth:session:${id}`);
  if (!s || !s.exp || s.exp < Date.now()) return null;
  // Session is only valid while its passkey is still registered (revocation).
  if (s.credId && !(await kv(env).get(`auth:cred:${s.credId}`))) return null;
  return { id, ...s };
}

export async function destroySession(request, env) {
  const id = getCookie(request, SESSION_COOKIE);
  if (id && /^[A-Za-z0-9_-]{20,100}$/.test(id)) await kv(env).delete(`auth:session:${id}`);
  return cookie(SESSION_COOKIE, "", 0);
}

// ---- challenges ----
export async function storeChallenge(env, data) {
  const id = randomToken(24);
  await kv(env).put(
    `auth:chal:${id}`,
    JSON.stringify({ ...data, exp: Date.now() + CHALLENGE_TTL_SEC * 1000 }),
    { expirationTtl: Math.max(60, CHALLENGE_TTL_SEC) }
  );
  return cookie(CHALLENGE_COOKIE, id, CHALLENGE_TTL_SEC);
}

// Reads and deletes the challenge (single use).
export async function takeChallenge(request, env, kind) {
  const id = getCookie(request, CHALLENGE_COOKIE);
  if (!id || !/^[A-Za-z0-9_-]{20,100}$/.test(id)) return null;
  const key = `auth:chal:${id}`;
  const c = await getJSON(kv(env), key);
  await kv(env).delete(key);
  if (!c || c.kind !== kind || !c.exp || c.exp < Date.now()) return null;
  return c;
}

// ---- invites ----
export async function readInvite(env, token) {
  if (!token || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const inv = await getJSON(kv(env), `auth:invite:${token}`);
  if (!inv || !inv.user || !inv.exp || inv.exp < Date.now()) return null;
  return inv;
}

export async function createInvite(env, user, ttlSec = 15 * 60) {
  const token = randomToken(32);
  await kv(env).put(
    `auth:invite:${token}`,
    JSON.stringify({ user, exp: Date.now() + ttlSec * 1000 }),
    { expirationTtl: Math.max(60, ttlSec) }
  );
  return token;
}

// ---- credentials ----
export async function getCredential(env, credId) {
  if (!credId || !/^[A-Za-z0-9_-]{10,1400}$/.test(credId)) return null;
  return getJSON(kv(env), `auth:cred:${credId}`);
}

export async function saveCredential(env, credId, data) {
  const store = kv(env);
  await store.put(`auth:cred:${credId}`, JSON.stringify(data));
  const index = (await getJSON(store, "auth:creds")) || [];
  if (!index.includes(credId)) {
    index.push(credId);
    await store.put("auth:creds", JSON.stringify(index));
  }
}

export async function listCredentials(env) {
  const index = (await getJSON(kv(env), "auth:creds")) || [];
  const out = [];
  for (const id of index) {
    const c = await getJSON(kv(env), `auth:cred:${id}`);
    if (c) out.push({ id, user: c.user, device: c.device || "", createdAt: c.createdAt, lastUsedAt: c.lastUsedAt || null });
  }
  return out;
}

// ---- rate limiting (approximate; KV is eventually consistent) ----
export async function rateLimited(request, env, bucket) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const win = Math.floor(Date.now() / 1000 / RL_WINDOW_SEC);
  const key = `auth:rl:${bucket}:${ip}:${win}`;
  const n = Number((await kv(env).get(key)) || 0) + 1;
  await kv(env).put(key, String(n), { expirationTtl: RL_WINDOW_SEC * 2 });
  return n > RL_MAX;
}

// ---- request guards ----
export function sameOrigin(request, env) {
  const origin = request.headers.get("origin");
  return origin === rp(env).origin;
}

export function json(body, status = 200, headers = {}) {
  const h = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" });
  for (const [k, v] of Object.entries(headers)) {
    if (Array.isArray(v)) v.forEach((x) => h.append(k, x));
    else h.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers: h });
}

export async function notifyTelegram(env, text) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    });
    return res.ok;
  } catch (_e) {
    return false;
  }
}
