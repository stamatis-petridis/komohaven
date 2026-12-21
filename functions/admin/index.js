// GET /admin            -> passkey sign-in page (redirects to dashboard if already signed in)
// GET /admin?invite=... -> one-time passkey enrollment page
// The old password login is gone: POST /admin returns 410.
import { getSession } from "../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const invite = url.searchParams.get("invite") || "";
  if (!invite) {
    let session = null;
    try {
      session = await getSession(request, env);
    } catch (_e) {}
    if (session) return Response.redirect(`${url.origin}/admin/dashboard`, 302);
  }
  return new Response(page(Boolean(invite)), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    },
  });
}

export async function onRequestPost() {
  return new Response(JSON.stringify({ ok: false, error: "password_login_removed" }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  });
}

function page(isInvite) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>KomoHaven Admin</title>
  <link rel="stylesheet" href="/admin.css">
</head>
<body>
  <div class="login-wrapper">
    <div class="login-container">
      <h1>🏠 KomoHaven Admin</h1>
      ${
        isInvite
          ? `<p class="subtitle">Set up Face ID / passkey for this device<br>Ρύθμιση Face ID / κλειδιού πρόσβασης σε αυτή τη συσκευή</p>
      <div class="form-group">
        <label for="device">Device name / Όνομα συσκευής</label>
        <input id="device" maxlength="40" placeholder="e.g. iPhone" autocomplete="off">
      </div>
      <button id="go" class="btn-primary">Set up passkey / Ρύθμιση</button>`
          : `<p class="subtitle">Manage availability & bookings<br>Διαχείριση διαθεσιμότητας</p>
      <button id="go" class="btn-primary">Sign in with passkey / Είσοδος</button>`
      }
      <div class="error" id="error"></div>
      <div class="loading" id="loading">…</div>
    </div>
  </div>
  <script type="module">
    import { startRegistration, startAuthentication, browserSupportsWebAuthn } from "/js/webauthn-browser.js";
    const isInvite = ${isInvite ? "true" : "false"};
    const btn = document.getElementById("go");
    const errorDiv = document.getElementById("error");
    const loadingDiv = document.getElementById("loading");
    const MSG = {
      invalid_or_expired_invite: "This invite link is used or expired. Ask for a new one. / Ο σύνδεσμος έληξε.",
      unknown_passkey: "This passkey is not registered here. / Άγνωστο κλειδί.",
      rate_limited: "Too many attempts. Wait 15 minutes. / Πολλές προσπάθειες.",
      challenge_expired: "Took too long. Try again. / Δοκιμάστε ξανά.",
    };
    function showError(m) { errorDiv.textContent = m; errorDiv.classList.add("show"); }
    async function post(path, body) {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}), credentials: "same-origin" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(MSG[d.error] || d.error || "Request failed");
      return d;
    }
    if (!browserSupportsWebAuthn()) { btn.disabled = true; showError("This browser does not support passkeys."); }
    btn.addEventListener("click", async () => {
      errorDiv.classList.remove("show"); loadingDiv.classList.add("show"); btn.disabled = true;
      try {
        if (isInvite) {
          const invite = new URLSearchParams(location.search).get("invite");
          const { options } = await post("/api/auth/register-options", { invite });
          const response = await startRegistration({ optionsJSON: options });
          const device = document.getElementById("device").value.trim();
          await post("/api/auth/register-verify", { response, device });
        } else {
          const { options } = await post("/api/auth/login-options");
          const response = await startAuthentication({ optionsJSON: options });
          await post("/api/auth/login-verify", { response });
        }
        location.replace("/admin/dashboard");
      } catch (e) {
        showError(e?.name === "NotAllowedError" ? "Cancelled. / Ακυρώθηκε." : (e?.message || String(e)));
      } finally {
        loadingDiv.classList.remove("show"); btn.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}
