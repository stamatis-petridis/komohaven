// POST /api/auth/login-verify { response } -> session cookie
import { verifyAuthenticationResponse } from "../../_lib/vendor/webauthn-server.js";
import {
  rp, takeChallenge, getCredential, saveCredential, createSession, rateLimited, json, fromB64url,
} from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (await rateLimited(request, env, "login")) return json({ ok: false, error: "rate_limited" }, 429);
  const chal = await takeChallenge(request, env, "auth");
  if (!chal) return json({ ok: false, error: "challenge_expired" }, 400);

  const body = await request.json().catch(() => ({}));
  const credId = body?.response?.id;
  const stored = await getCredential(env, credId);
  if (!stored) return json({ ok: false, error: "unknown_passkey" }, 401);

  const { rpID, origin } = rp(env);
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: chal.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: credId,
        publicKey: fromB64url(stored.publicKey),
        counter: stored.counter || 0,
        transports: stored.transports || [],
      },
    });
  } catch (_err) {
    return json({ ok: false, error: "verification_failed" }, 401);
  }
  if (!verification.verified) return json({ ok: false, error: "verification_failed" }, 401);

  await saveCredential(env, credId, {
    ...stored,
    counter: verification.authenticationInfo.newCounter,
    lastUsedAt: new Date().toISOString(),
  });
  const session = await createSession(env, stored.user, credId);
  return json({ ok: true, user: stored.user }, 200, { "Set-Cookie": session.cookie });
}
