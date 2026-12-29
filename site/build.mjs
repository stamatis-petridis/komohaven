// Builds public/ from data.mjs + strings.mjs. No dependencies.
//   node site/build.mjs                    production, root-relative links
//   node site/build.mjs --preview <dir>    relative links and a frozen calendar, for a preview outside the domain
import { mkdirSync, writeFileSync, cpSync, readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { FLATS, PLACES, NEAR, CONTACT, SITE, CHECKED } from "./data.mjs";
import { T, LANGS, LANG_NAME, LANG_SHORT, LEGAL } from "./strings.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf("--preview");
const PREVIEW = i > 0;
const PUB = join(here, "../public");
const OUT = PREVIEW ? process.argv[i + 1] : PUB;
const eur = (n, l) => (l === "en" ? `€${n}` : `${n} €`);
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const day = (iso, l) => new Intl.DateTimeFormat(l === "en" ? "en-GB" : l, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
const pathOf = (l, page) => (l === "en" ? "/" : `/${l}/`) + (page ? `${page}/` : "");

// from: directory of the current page, to: absolute site path
const linker = (from) => (to) => {
  if (!PREVIEW) return to;
  const [p, h] = to.split("#");
  const r = posix.relative(from, p.endsWith("/") ? p + "index.html" : p) || "index.html";
  return r + (h ? "#" + h : "");
};

// The living-room wall: aqua paint, white tape lines.
const wall = (cls = "") => `<svg class="wall ${cls}" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="#fff" stroke-width="13" fill="none"><path d="M70 252 330 720M210-20 90 330M64 298 520 200M330-20 610 720M610 720 700-20M560 590 1020 420M760 510 900-20M690 90 1020 210M430 260 240 720M860 460 930 720M150 -20 470 220"/></g></svg>`;

const img = (l, slug, p, u, { sizes = "100vw", lazy = true } = {}) => {
  const big = !(slug === "studio-9" && p === "room");
  const wh = { bath: slug === "blue-dream" ? [800, 1200] : [1280, 577], bed: slug === "studio-9" ? [960, 1280] : [1600, 1067], kitchen: [1280, 577], room: [570, 577] }[p] || [1600, 1067];
  const f = (w) => u(`/img/${slug}-${p}-${w}.webp`);
  return `<img src="${f(800)}"${big ? ` srcset="${f(800)} 800w, ${f(1600)} 1600w" sizes="${sizes}"` : ""} width="${wh[0]}" height="${wh[1]}" alt="${esc(FLATS[slug].name + ": " + T[l].photo[slug === "studio-9" && p === "bed" ? "bedS9" : p])}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}>`;
};

function shell(l, page, { title, desc, body, slug, ld, langs = LANGS }) {
  const t = T[l], from = pathOf(l, page), u = linker(from);
  const alt = langs.map((x) => `<link rel="alternate" hreflang="${x}" href="${SITE}${pathOf(x, page)}">`).join("");
  return `<!DOCTYPE html>
<html lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
${PREVIEW ? `<meta name="claude:search" content="Preview of the redesigned Komo haven rental site: two flats in Komotini with photos, a free-dates calendar, prices and a WhatsApp booking message, in English, Greek, Turkish and Bulgarian.">` : ""}
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${from}">
${alt}<link rel="alternate" hreflang="x-default" href="${SITE}${pathOf("en", page)}">
<meta property="og:site_name" content="Komo haven"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${from}"><meta property="og:image" content="${SITE}/img/share.jpg">
<meta name="theme-color" content="#a9d6d8">
<link rel="icon" href="${u("/icon.svg")}" type="image/svg+xml">
<link rel="stylesheet" href="${u("/site.css")}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ""}
</head>
<body data-lang="${l}"${slug ? ` data-flat="${slug}"` : ""}>
<header class="top"><a class="brand" href="${u(pathOf(l))}">Komo haven</a>
<nav>${Object.entries(FLATS).map(([s, f]) => `<a href="${u(pathOf(l, s))}"${s === slug ? ' aria-current="page"' : ""}>${f.name}</a>`).join("")}</nav>
<nav class="langs" aria-label="${t.menu}">${langs.map((x) => `<a href="${u(pathOf(x, page))}" lang="${x}" title="${LANG_NAME[x]}"${x === l ? ' aria-current="true"' : ""}>${LANG_SHORT[x]}</a>`).join("")}</nav></header>
<main>${body(u, t)}</main>
<footer><div class="in"><p class="brand">Komo haven</p>
<p>${contact(t)}</p>
<p class="small">${t.ama}<br>${Object.values(FLATS).map((f) => `${f.name}: ${f.ama}`).join("<br>")}</p>
<p class="small"><a href="${u(pathOf(l === "el" ? "el" : "en", "terms"))}">${t.terms}</a> <a href="${u(pathOf(l === "el" ? "el" : "en", "privacy"))}">${t.privacy}</a></p></div></footer>
<script src="${u("/app.js")}" defer></script>
</body>
</html>`;
}
const contact = (t) => `<span class="contact"><a href="https://wa.me/${CONTACT.wa}?text=${encodeURIComponent(t.waHello)}">${t.wa}</a><a href="viber://chat?number=%2B${CONTACT.wa}">${t.viber}</a><a href="tel:${CONTACT.phone}">${CONTACT.phoneNice}</a><a href="mailto:${CONTACT.email}">${CONTACT.email}</a></span>`;

const distances = (t, only, keys) => `<div class="dist${only ? " one" : ""}">${PLACES.filter(([k]) => !keys || keys.includes(k)).map(([k, a, b]) => `<div class="place"><h3>${t[k]}</h3>${[["blue-dream", a], ["studio-9", b]].filter(([s]) => !only || s === only).map(([s, m]) => `<p class="bar ${s}">${only ? "" : `<span class="nm">${FLATS[s].name}</span>`}<i style="--w:${Math.max(3, (m / 1500) * 100)}%"></i><b>${m >= 1000 ? (m / 1000).toFixed(1).replace(".", t === T.en ? "." : ",") + " km" : m + " m"}</b></p>`).join("")}</div>`).join("")}</div>`;

const flatLd = (s, l) => { const f = FLATS[s]; return { "@type": "VacationRental", "@id": `${SITE}/${s}/#flat`, identifier: f.ama, name: `${f.name}, Komotini`, description: T[l][s === "blue-dream" ? "bdD" : "s9D"], url: SITE + pathOf(l, s), sameAs: Object.values(f.links), image: f.photos.map((p) => `${SITE}/img/${s}-${p}-800.webp`), telephone: CONTACT.phone, address: { "@type": "PostalAddress", streetAddress: f.street.en, postalCode: "69100", addressLocality: "Komotini", addressCountry: "GR" }, latitude: f.geo[0], longitude: f.geo[1], checkinTime: "15:00", checkoutTime: "11:00", containsPlace: { "@type": "Accommodation", occupancy: { "@type": "QuantitativeValue", maxValue: 2 }, floorSize: { "@type": "QuantitativeValue", value: f.m2, unitCode: "MTK" } } }; };

const calData = (s, l, u) => `data-slug="${s}" data-api="${PREVIEW ? u(`/snapshot/${s}.json`) : `/api/availability?slug=${s}`}" data-rate="${FLATS[s].rate}" data-min="${FLATS[s].min}"`;

// Google reads the site's name from this, on the root page only. Without it the results say "Cloudflare".
const siteLd = { "@type": "WebSite", "@id": `${SITE}/#site`, name: "Komo haven", alternateName: ["KomoHaven", "Komo haven Komotini"], url: `${SITE}/` };
const nearLink = (l, u) => `<p><a href="${u(pathOf(l, NEAR))}">${T[l].nearLink}</a></p>`;
const card = (l, s, u) => { const t = T[l], f = FLATS[s]; return `<section class="flat ${s}"><div class="in">
<a class="shot" href="${u(pathOf(l, s))}" tabindex="-1" aria-hidden="true">${img(l, s, "bed", u, { sizes: "(min-width:900px) 55vw, 100vw" })}</a>
<div class="txt"><h2>${f.name}</h2><p class="price"><b>${eur(f.rate, l)}</b> ${t.night}</p><p>${s === "blue-dream" ? t.bdLine : t.s9Line}</p>
<p class="meta"><span>${f.m2} m²</span><span>${t.sleeps}</span><span>${fill(t.minN, { n: f.min })}</span></p>
<p class="free" data-free ${calData(s, l, u)}>${t.loading}</p>
<a class="btn" href="${u(pathOf(l, s))}">${fill(t.see, { f: f.name })}</a></div></div></section>`; };

function home(l) {
  const t = T[l];
  return shell(l, "", { title: t.title, desc: t.desc, ld: { "@context": "https://schema.org", "@graph": [...(l === "en" ? [siteLd] : []), ...Object.keys(FLATS).map((s) => flatLd(s, l))] },
    body: (u) => `
<section class="hero">${wall()}
<div class="say"><h1>${t.h1}</h1><p>${t.lead}</p></div>
<div class="pic">${img(l, "blue-dream", "living", u, { sizes: "(min-width:900px) 58vw, 100vw", lazy: false })}</div></section>
${Object.keys(FLATS).map((s) => card(l, s, u)).join("")}
<section class="where"><div class="in"><h2>${t.distTitle}</h2>${distances(t)}<p class="small">${t.distNote}</p>${nearLink(l, u)}</div></section>
<section class="how">${wall("dim")}<div class="in"><h2>${t.howTitle}</h2><ol>${[1, 2, 3].map((n) => `<li><h3>${t["how" + n]}</h3><p>${t[`how${n}b`]}</p></li>`).join("")}</ol></div></section>
<section class="host"><div class="in"><h2>${t.hostTitle}</h2><p class="big">${t.host}</p><p>${contact(t)}</p></div></section>` });
}

function flat(l, s) {
  const t = T[l], f = FLATS[s], o = Object.keys(FLATS).find((x) => x !== s), bd = s === "blue-dream";
  const v = { n: f.min };
  return shell(l, s, { slug: s, title: fill(bd ? t.bdT : t.s9T, { p: eur(f.rate, l) }), desc: bd ? t.bdD : t.s9D, ld: { "@context": "https://schema.org", ...flatLd(s, l) },
    body: (u) => `
<section class="head ${s}">${bd ? wall() : ""}<div class="in"><h1>${f.name}</h1><p>${bd ? t.bdLine : t.s9Line}</p></div></section>
<div class="strip" tabindex="0" role="region" aria-label="${f.name}">${f.photos.map((p, n) => `<figure>${img(l, s, p, u, { sizes: "(min-width:900px) 50vw, 86vw", lazy: n > 1 })}</figure>`).join("")}${f.newBedPhotoPending ? `<p class="soon">${t.bedSoon}</p>` : ""}</div>
<div class="in cols"><section class="book" id="dates" ${calData(s, l, u)}>
<h2>${t.datesTitle}</h2><p class="price"><b>${eur(f.rate, l)}</b> ${t.night}</p>
<p class="step" aria-live="polite">${fill(t.pickIn, v)}</p>
<div class="cal" data-cal><p class="small">${t.loading}</p></div>
<div class="sum" hidden><p class="range"></p><p class="tot"><span>${t.total}</span> <b></b></p></div>
<a class="btn wa" aria-disabled="true">${t.askEmpty}</a><button class="link clear" type="button" hidden>${t.clear}</button>
<p class="small">${t.finalNote}</p><p class="small">${fill(t.compare, { p: f.booking, d: day(CHECKED, l) }).replace("..", ".")} ${t.updated}</p></section>
<div class="info"><section><h2>${t.about}</h2><p class="big">${bd ? t.bdAbout : t.s9About}</p></section>
<section><h2>${t.inside}</h2><ul class="two">${f.inside.map((k) => `<li>${t[k]}</li>`).join("")}</ul></section>
<section><h2>${t.scoresTitle}</h2><div class="scores">${[["booking", 10], ["airbnb", 5]].map(([k, m]) => `<p><b>${l === "en" ? f.scores[k][0] : f.scores[k][0].replace(".", ",")}</b> <span>${fill(t.outOf, { n: m })} ${k === "booking" ? t.onBooking : t.onAirbnb}<br>${fill(t.reviews, { n: f.scores[k][1] })}. <a href="${f.links[k]}" rel="noopener">${t.read}</a></span></p>`).join("")}</div><p class="small">${fill(t.scoreDate, { d: day(CHECKED, l) }).replace("..", ".")}</p></section>
<section><h2>${t.where}</h2><p>${l === "el" ? f.street.el : f.street.en}, ${l === "el" ? "Κομοτηνή 691 00" : "Komotini 691 00"}. <a href="${f.map}" rel="noopener">${t.mapLink}</a></p>${distances(t, s)}<p class="small">${t.distNote}</p>${nearLink(l, u)}</section>
<section><h2>${t.rules}</h2><ul>${f.rules.map((k) => `<li>${fill(t[k], v)}</li>`).join("")}</ul><p class="small">${t.ama}: ${f.ama}</p></section></div></div>
<section class="flat ${o}"><div class="in"><a class="shot" href="${u(pathOf(l, o))}" tabindex="-1" aria-hidden="true">${img(l, o, o === "blue-dream" ? "living" : "bed", u, { sizes: "(min-width:900px) 55vw, 100vw" })}</a><div class="txt"><p>${t.other}</p><h2>${FLATS[o].name}</h2><p class="price"><b>${eur(FLATS[o].rate, l)}</b> ${t.night}</p><p>${bd ? t.s9Line : t.bdLine}</p><a class="btn" href="${u(pathOf(l, o))}">${fill(t.see, { f: FLATS[o].name })}</a></div></div></section>
<div class="dock"><p><b>${eur(f.rate, l)}</b> ${t.night}</p><a class="btn" href="#dates">${t.datesTitle}</a></div>` });
}
function near(l) {
  const t = T[l], p = { p: eur(Math.min(...Object.values(FLATS).map((f) => f.rate)), l) };
  return shell(l, NEAR, { title: t.nearT, desc: fill(t.nearD, p), body: (u) => `
<section class="head">${wall()}<div class="in"><h1>${t.nearH}</h1><p>${t.nearLead}</p></div></section>
<div class="in near"><section><h2>${t.uniH}</h2>${distances(t, "", ["uni"])}<p>${t.uniP}</p><p>${t.uniP2}</p></section>
<section><h2>${t.hosH}</h2>${distances(t, "", ["hospital"])}<p>${t.hosP}</p><p>${t.hosP2}</p></section></div>
${Object.keys(FLATS).map((s) => card(l, s, u)).join("")}
<section class="host"><div class="in"><h2>${t.hostTitle}</h2><p class="big">${t.host}</p><p>${contact(t)}</p></div></section>` });
}
const legal = (l, k) => shell(l, k, { langs: ["en", "el"], title: `${LEGAL[k][l][0]}: Komo haven`, desc: LEGAL[k][l][1][0], body: (u, t) => `<section class="plain in"><h1>${LEGAL[k][l][0]}</h1>${LEGAL[k][l][1].map((p) => `<p>${p}</p>`).join("")}<p>${contact(t)}</p></section>` });
const note = (h, b, link = true) => shell("en", "", { title: `${h}: Komo haven`, desc: b, body: (u, t) => `<section class="plain in"><h1>${h}</h1><p>${b}</p>${link ? `<p><a class="btn" href="${u("/")}">${t.nfBack}</a></p>` : ""}<p>${contact(t)}</p></section>` }).replace(/<link rel="(canonical|alternate)"[^>]*>/g, "").replace("<title>", '<meta name="robots" content="noindex"><title>');

const put = (p, s) => { const f = join(OUT, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s.replace(/\n{2,}/g, "\n")); };
const urls = [];
for (const l of LANGS) {
  put(pathOf(l) + "index.html", home(l)); urls.push(["", l]);
  for (const s of Object.keys(FLATS)) { put(pathOf(l, s) + "index.html", flat(l, s)); urls.push([s, l]); }
  put(pathOf(l, NEAR) + "index.html", near(l)); urls.push([NEAR, l]);
}
for (const l of ["en", "el"]) for (const k of ["privacy", "terms"]) put(pathOf(l, k) + "index.html", legal(l, k));

const keep = ["free", "freeNow", "noFree", "pickIn", "pickOut", "prev", "next", "taken", "sum", "nights", "ask", "askEmpty", "calFail", "waMsg"];
const js = readFileSync(join(here, "app.js"), "utf8").replace("/*STRINGS*/{}", JSON.stringify(Object.fromEntries(LANGS.map((l) => [l, Object.fromEntries(keep.map((k) => [k, T[l][k]]))]))));
put("app.js", js);
put("site.css", readFileSync(join(here, "site.css"), "utf8"));
put("icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#a9d6d8" d="M0 0h64v64H0z"/><path d="M18-4v72M18 34 52-4M18 34l34 34" stroke="#fff" stroke-width="9" fill="none"/></svg>`);

if (PREVIEW) {
  for (const d of ["img", "fonts"]) cpSync(join(PUB, d), join(OUT, d), { recursive: true });
} else {
  put("404.html", note(T.en.nf, "", true));
  put("payments/success.html", note(T.en.paidT, T.en.paidB));
  put("payments/cancel.html", note(T.en.cancT, T.en.cancB));
  put("robots.txt", `User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
  put("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map(([s, l]) => `<url><loc>${SITE}${pathOf(l, s)}</loc>${LANGS.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${SITE}${pathOf(x, s)}"/>`).join("")}</url>`).join("\n")}\n</urlset>\n`);
  put("_redirects", ["/index-gr /el/ 301", "/index-gr.html /el/ 301", "/index-tr /tr/ 301", "/index-tr.html /tr/ 301", "/index-bg /bg/ 301", "/index-bg.html /bg/ 301", "/properties/blue-dream/* /blue-dream/ 301", "/properties/studio-9/* /studio-9/ 301", "/payments/pay /#top 302"].join("\n") + "\n");
  put("_headers", `/*\n  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Strict-Transport-Security: max-age=31536000\n/img/*\n  Cache-Control: public, max-age=604800\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
  for (const f of ["admin.css", "admin-app.js", "admin-login.js"]) cpSync(join(here, f), join(OUT, f));
}
console.log("built", OUT);
