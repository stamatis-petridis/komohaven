// GET /admin/dashboard. Access is checked by ./_middleware.js; the page logic is public/admin-app.js.
export async function onRequestGet() {
  return new Response(
    `<!DOCTYPE html>
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Komo haven admin</title><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/admin.css"></head>
<body><header class="bar"><div><b>Komo haven</b><button class="link" id="lang" type="button"></button><button class="link" id="dev" type="button"></button><button class="link" id="out" type="button"></button></div></header>
<main class="in"><section id="devices" hidden></section><div id="app" style="display:contents"></div></main>
<script src="/admin-app.js" type="module"></script></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } }
  );
}
