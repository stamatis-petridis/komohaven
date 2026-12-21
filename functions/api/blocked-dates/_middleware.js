// Block/unblock/status need either a passkey session (dashboard) or the bot's bearer token.
import { getSession, isCanonicalHost, sameOrigin, timingSafeEqual, json } from "../../_lib/auth.js";

async function botToken(request) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  // Legacy: token in JSON body (Telegram bot). Read from a clone so the handler can still parse it.
  if (request.method === "POST") {
    try {
      const body = await request.clone().json();
      if (body && typeof body.token === "string") return body.token;
    } catch (_e) {}
  }
  return null;
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const expected = env.KOMOHAVEN_AUTH_TOKEN;
  const token = await botToken(request);

  if (token !== null) {
    if (!expected || expected.length < 24 || !timingSafeEqual(token, expected)) {
      return json({ ok: false, error: "unauthorized" }, 401);
    }
    ctx.data.user = "bot";
    return ctx.next();
  }

  const url = new URL(request.url);
  if (!isCanonicalHost(url, env)) return json({ ok: false, error: "unauthorized" }, 401);
  let session = null;
  try {
    session = await getSession(request, env);
  } catch (_e) {
    session = null;
  }
  if (!session) return json({ ok: false, error: "unauthorized" }, 401);
  if (request.method !== "GET" && !sameOrigin(request, env)) {
    return json({ ok: false, error: "bad_origin" }, 403);
  }
  ctx.data.user = session.user;
  return ctx.next();
}
