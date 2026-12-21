// POST /api/auth/login-options -> WebAuthn request options (discoverable passkeys, no username)
import { generateAuthenticationOptions } from "../../_lib/vendor/webauthn-server.js";
import { rp, storeChallenge, rateLimited, json } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (await rateLimited(request, env, "login")) return json({ ok: false, error: "rate_limited" }, 429);
  const options = await generateAuthenticationOptions({
    rpID: rp(env).rpID,
    userVerification: "required",
    allowCredentials: [],
    timeout: 120000,
  });
  const setCookie = await storeChallenge(env, { kind: "auth", challenge: options.challenge });
  return json({ ok: true, options }, 200, { "Set-Cookie": setCookie });
}
