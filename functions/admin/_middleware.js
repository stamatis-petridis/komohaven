// Every /admin page except the sign-in page needs a passkey session (checked on the server).
import { getSession, isCanonicalHost, rp } from "../_lib/auth.js";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  // Deploy-specific hosts (e.g. abc123.komohaven.pages.dev) are sent to the one real host.
  if (!isCanonicalHost(url, ctx.env)) {
    return Response.redirect(`${rp(ctx.env).origin}${url.pathname}${url.search}`, 302);
  }
  const isLoginPage = url.pathname === "/admin" || url.pathname === "/admin/";
  if (!isLoginPage) {
    let session = null;
    try {
      session = await getSession(ctx.request, ctx.env);
    } catch (_e) {
      session = null;
    }
    if (!session) return Response.redirect(`${rp(ctx.env).origin}/admin`, 302);
    ctx.data.user = session.user;
  }
  const res = await ctx.next();
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  return out;
}
