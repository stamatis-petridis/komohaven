// POST /api/auth/register-options { invite } -> WebAuthn creation options
import { generateRegistrationOptions } from "../../_lib/vendor/webauthn-server.js";
import { rp, readInvite, storeChallenge, rateLimited, json, b64url } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (await rateLimited(request, env, "reg")) return json({ ok: false, error: "rate_limited" }, 429);
  const body = await request.json().catch(() => ({}));
  const invite = await readInvite(env, body.invite);
  if (!invite) return json({ ok: false, error: "invalid_or_expired_invite" }, 400);

  const { rpID, rpName } = rp(env);
  const userID = crypto.getRandomValues(new Uint8Array(16));
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: invite.user,
    userDisplayName: invite.user,
    userID,
    attestationType: "none",
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    timeout: 120000,
  });
  const setCookie = await storeChallenge(env, {
    kind: "reg",
    challenge: options.challenge,
    user: invite.user,
    invite: body.invite,
    userID: b64url(userID),
  });
  return json({ ok: true, options }, 200, { "Set-Cookie": setCookie });
}
