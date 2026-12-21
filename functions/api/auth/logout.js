// POST /api/auth/logout
import { destroySession, json } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const clear = await destroySession(request, env);
  return json({ ok: true }, 200, { "Set-Cookie": clear });
}
