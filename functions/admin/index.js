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
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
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
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Komo haven admin</title><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/admin.css"></head>
<body class="login"><main><h1>Komo haven</h1>
${isInvite
    ? `<p>Βάλε το πρόσωπο ή το δακτυλικό σου σε αυτή τη συσκευή. Μετά μπαίνεις χωρίς κωδικό.</p><p class="small">Set up Face ID or your fingerprint on this device. No password after that.</p>
<label>Συσκευή / Device<input id="device" maxlength="40" value="" placeholder="iPhone" autocomplete="off"></label><button id="go" class="btn" type="button">Ρύθμιση / Set up</button>`
    : `<p>Είσοδος με το πρόσωπο ή το δακτυλικό σου.</p><p class="small">Sign in with Face ID or your fingerprint.</p><button id="go" class="btn" type="button">Είσοδος / Sign in</button>`}
<p id="msg" class="msg bad" role="alert" hidden></p></main>
<script type="module" src="/admin-login.js"></script></body></html>`;
}
