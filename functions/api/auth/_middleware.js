// Guards every /api/auth/* call: canonical host only, same-origin for writes.
import { isCanonicalHost, sameOrigin, json } from "../../_lib/auth.js";

export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  if (!isCanonicalHost(url, ctx.env)) return json({ ok: false, error: "wrong_host" }, 403);
  if (ctx.request.method !== "GET" && !sameOrigin(ctx.request, ctx.env)) {
    return json({ ok: false, error: "bad_origin" }, 403);
  }
  try {
    return await ctx.next();
  } catch (err) {
    console.error(JSON.stringify({ scope: "auth_error", path: url.pathname, err: err?.message }));
    return json({ ok: false, error: "server_error" }, 500);
  }
}
