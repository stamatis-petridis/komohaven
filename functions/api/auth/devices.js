// GET /api/auth/devices -> registered passkeys; POST { revoke: id } -> remove one (needs session)
import { getSession, listCredentials, kv, json, notifyTelegram } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const session = await getSession(request, env);
  if (!session) return json({ ok: false, error: "unauthorized" }, 401);
  return json({ ok: true, me: session.user, current: session.credId, devices: await listCredentials(env) });
}

export async function onRequestPost({ request, env }) {
  const session = await getSession(request, env);
  if (!session) return json({ ok: false, error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const id = String(body.revoke || "");
  const all = await listCredentials(env);
  const target = all.find((d) => d.id === id);
  if (!target) return json({ ok: false, error: "not_found" }, 404);
  if (all.length <= 1) return json({ ok: false, error: "cannot_remove_last_passkey" }, 400);
  await kv(env).delete(`auth:cred:${id}`);
  await kv(env).put("auth:creds", JSON.stringify(all.filter((d) => d.id !== id).map((d) => d.id)));
  await notifyTelegram(env, `🔑 KomoHaven admin: ${session.user} removed passkey of ${target.user} (${target.device}).`);
  return json({ ok: true });
}
