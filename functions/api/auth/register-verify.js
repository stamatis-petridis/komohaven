// POST /api/auth/register-verify { response, device } -> stores passkey, starts a session
import { verifyRegistrationResponse } from "../../_lib/vendor/webauthn-server.js";
import {
  rp, readInvite, takeChallenge, saveCredential, createSession, rateLimited, json, b64url,
  notifyTelegram, kv,
} from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (await rateLimited(request, env, "reg")) return json({ ok: false, error: "rate_limited" }, 429);
  const chal = await takeChallenge(request, env, "reg");
  if (!chal) return json({ ok: false, error: "challenge_expired" }, 400);
  // Invite must still be unused at verify time.
  if (!(await readInvite(env, chal.invite))) return json({ ok: false, error: "invalid_or_expired_invite" }, 400);

  const body = await request.json().catch(() => ({}));
  const { rpID, origin } = rp(env);
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: chal.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch (err) {
    return json({ ok: false, error: "verification_failed", detail: String(err?.message || err).slice(0, 200) }, 400);
  }
  if (!verification.verified || !verification.registrationInfo) {
    return json({ ok: false, error: "verification_failed" }, 400);
  }

  const { credential } = verification.registrationInfo;
  const device = String(body.device || "").replace(/[^\p{L}\p{N}_ .()'-]/gu, "").slice(0, 40) || "device";
  await saveCredential(env, credential.id, {
    user: chal.user,
    userID: chal.userID,
    device,
    publicKey: b64url(credential.publicKey),
    counter: credential.counter || 0,
    transports: credential.transports || [],
    createdAt: new Date().toISOString(),
  });
  await kv(env).delete(`auth:invite:${chal.invite}`);
  const session = await createSession(env, chal.user, credential.id);
  await notifyTelegram(env, `🔑 KomoHaven admin: new passkey added for ${chal.user} (${device}).`);
  return json({ ok: true, user: chal.user }, 200, { "Set-Cookie": session.cookie });
}
