// POST /api/auth/invite { user } -> one-time enrollment link (needs a signed-in session)
import { getSession, createInvite, rp, json, notifyTelegram } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const session = await getSession(request, env);
  if (!session) return json({ ok: false, error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const user = String(body.user || session.user).replace(/[^\p{L}\p{N}_ .'-]/gu, "").trim().slice(0, 40);
  if (!user) return json({ ok: false, error: "invalid_user" }, 400);
  const token = await createInvite(env, user, 15 * 60);
  await notifyTelegram(env, `🔑 KomoHaven admin: ${session.user} created a passkey invite for ${user} (valid 15 min).`);
  return json({ ok: true, user, link: `${rp(env).origin}/admin?invite=${token}`, expiresInMin: 15 });
}
