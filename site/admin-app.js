// Admin dashboard. Sign-in is checked on the server; this file holds no secrets.
const EL = {
  title: "Διαχείριση", devices: "Συσκευές", out: "Έξοδος", other: "English", loading: "Φορτώνει",
  hint: "Πάτα την ημέρα άφιξης και μετά την ημέρα αναχώρησης.", hint2: "Άφιξη {a}. Τώρα πάτα την ημέρα αναχώρησης.",
  range: "{a} έως {b}, {n}", night: "1 νύχτα", nights: "{n} νύχτες", block: "Κλείσε τις ημερομηνίες", open: "Άνοιξέ τις ξανά", clear: "Ακύρωση",
  oursSel: "Αυτές τις ημερομηνίες τις έχεις κλείσει εσύ.", clash: "Μέσα σε αυτές υπάρχει ήδη κράτηση από {s} ({a} έως {b}). Διάλεξε άλλες.",
  blocked: "Έκλεισαν στο σάιτ: {f}, {a} έως {b}. Κλείσε τις και στο Airbnb και στο Booking, εκτός αν έχεις συνδέσει το ημερολόγιο πιο κάτω.", opened: "Άνοιξαν ξανά στο σάιτ: {f}, {a} έως {b}. Δες και το Airbnb και το Booking.",
  err: "Δεν αποθηκεύτηκε ({e}). Δοκίμασε ξανά.", noLoad: "Το ημερολόγιο δεν φορτώνει. Δοκίμασε ξανά σε λίγο.", retry: "Ξανά",
  free: "ελεύθερο", airbnb: "Airbnb", booking: "Booking.com", ours: "δικό μας", next: "Τι έρχεται", none: "Τίποτα κλεισμένο.",
  sync: "Σύνδεση με Airbnb και Booking", syncB: "Βάλε αυτόν τον σύνδεσμο στην εισαγωγή ημερολογίου του Airbnb και του Booking. Μετά, ό,τι κλείνεις εδώ κλείνει και εκεί, με καθυστέρηση μερικών ωρών.", copy: "Αντιγραφή", copied: "Αντιγράφηκε",
  devT: "Ποιος μπορεί να μπει", here: "αυτή η συσκευή", added: "από {d}", remove: "Αφαίρεση", sure: "Σίγουρα;", name: "Όνομα", invite: "Σύνδεσμος για νέα συσκευή", inviteB: "Άνοιξέ τον στη νέα συσκευή μέσα σε {n} λεπτά. Δουλεύει μία φορά.", prev: "Προηγούμενος μήνας", nextM: "Επόμενος μήνας",
};
const EN = {
  title: "Admin", devices: "Devices", out: "Sign out", other: "Ελληνικά", loading: "Loading",
  hint: "Tap the arrival day, then the departure day.", hint2: "Arrival {a}. Now tap the departure day.",
  range: "{a} to {b}, {n}", night: "1 night", nights: "{n} nights", block: "Block these dates", open: "Open them again", clear: "Cancel",
  oursSel: "You blocked these dates yourself.", clash: "These include a booking from {s} ({a} to {b}). Pick other dates.",
  blocked: "Blocked on the site: {f}, {a} to {b}. Block them on Airbnb and Booking too, unless you have connected the calendar below.", opened: "Open again on the site: {f}, {a} to {b}. Check Airbnb and Booking too.",
  err: "Not saved ({e}). Try again.", noLoad: "The calendar isn't loading. Try again in a moment.", retry: "Try again",
  free: "free", airbnb: "Airbnb", booking: "Booking.com", ours: "ours", next: "Coming up", none: "Nothing booked.",
  sync: "Connect Airbnb and Booking", syncB: "Paste this link into the calendar import on Airbnb and on Booking. After that, what you block here is blocked there too, a few hours later.", copy: "Copy", copied: "Copied",
  devT: "Who can get in", here: "this device", added: "since {d}", remove: "Remove", sure: "Sure?", name: "Name", invite: "Link for a new device", inviteB: "Open it on the new device within {n} minutes. It works once.", prev: "Previous month", nextM: "Next month",
};
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let lang = store.get("kh_lang") === "en" ? "en" : "el";
let S = lang === "en" ? EN : EL;
const NAME = { "blue-dream": "Blue Dream", "studio-9": "Studio 9" };
const $ = (q) => document.querySelector(q);
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const DAY = 864e5, D = (i) => new Date(i + "T00:00:00Z");
const add = (i, n) => new Date(D(i).getTime() + n * DAY).toISOString().slice(0, 10);
const diff = (a, b) => Math.round((D(b) - D(a)) / DAY);
const fmt = (i, o) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "el", { timeZone: "UTC", ...(o || { day: "numeric", month: "long" }) }).format(D(i));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
const nights = (n) => (n === 1 ? S.night : fill(S.nights, { n }));

const api = async (path, body) => {
  const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  if (r.status === 401) { location.href = "/admin"; throw new Error("signed out"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) throw new Error(d.error || r.status);
  return d;
};

let flat = NAME[store.get("kh_flat")] ? store.get("kh_flat") : "blue-dream";
let data = {}, a = null, b = null, off = 0, note = null;

async function load() {
  try {
    const out = {};
    await Promise.all(Object.keys(NAME).map(async (s) => {
      const [x, y] = await Promise.all([api(`/api/availability?slug=${s}&raw=1`), api(`/api/blocked-dates/status?slug=${s}`)]);
      out[s] = { ota: x.booked.map((r) => ({ ...r, kind: r.source === "booking" ? "booking" : "airbnb" })), ours: y.blocked };
    }));
    data = out; note = null;
  } catch (e) { if (e.message === "signed out") return; data = {}; note = [S.noLoad, true]; }
  draw();
}
const at = (s, d) => { // what holds the night of day d
  const f = data[s], r = f.ota.find((x) => x.start <= d && d < x.end);
  if (r) return r;
  const o = f.ours.find((x) => x.start <= d && d < x.end);
  return o ? { ...o, kind: "ours" } : null;
};
function pick(d) {
  note = null;
  const hit = at(flat, d);
  if (a && !b && d > a) {
    const clash = data[flat].ota.find((r) => r.start < d && a < r.end);
    if (clash) { note = [fill(S.clash, { s: S[clash.kind], a: fmt(clash.start), b: fmt(clash.end) }), true]; a = null; } else b = d;
  } else if (hit?.kind === "ours") { a = hit.start; b = hit.end; }
  else if (hit) { a = b = null; note = [`${S[hit.kind]}: ${fill(S.range, { a: fmt(hit.start), b: fmt(hit.end), n: nights(diff(hit.start, hit.end)) })}`, false]; }
  else { a = d; b = null; }
  draw(); $(`[data-d="${d}"]`)?.focus();
}
async function save(kind) {
  const slug = flat, start = a, end = b;
  document.querySelectorAll(".act .btn").forEach((x) => (x.disabled = true));
  try {
    const r = await api(`/api/blocked-dates/${kind}`, { slug, start, end });
    data[slug].ours = r.blocked; // use the saved answer: a fresh read can lag behind
    note = [fill(kind === "add" ? S.blocked : S.opened, { f: NAME[slug], a: fmt(start), b: fmt(end) }), false]; a = b = null;
  } catch (e) { note = [fill(S.err, { e: e.message }), true]; }
  draw();
}
function month(n) {
  const f = D(today.slice(0, 8) + "01"); f.setUTCMonth(f.getUTCMonth() + n);
  const m0 = f.toISOString().slice(0, 10); f.setUTCMonth(f.getUTCMonth() + 1);
  const len = diff(m0, f.toISOString().slice(0, 10)), lead = (D(m0).getUTCDay() + 6) % 7, g = el("div", { className: "g" });
  for (let i = 0; i < 7; i++) g.append(el("span", { textContent: fmt(add("2024-01-01", i), { weekday: "short" }) }));
  for (let i = 0; i < lead; i++) g.append(el("span"));
  for (let i = 0; i < len; i++) {
    const d = add(m0, i), h = at(flat, d), past = d < today;
    const btn = el("button", { type: "button", textContent: i + 1, disabled: past, className: past ? "past" : h ? h.kind : "" });
    btn.dataset.d = d; btn.setAttribute("aria-label", `${fmt(d)}, ${h ? S[h.kind] : S.free}`);
    if (a && (d === a || (b && d > a && d <= b))) { btn.classList.add("sel"); btn.setAttribute("aria-pressed", "true"); }
    btn.onclick = () => pick(d); g.append(btn);
  }
  return el("div", { className: "m" }, el("h3", { textContent: fmt(m0, { month: "long", year: "numeric" }) }), g);
}
function draw() {
  document.documentElement.lang = lang;
  $("#dev").textContent = S.devices; $("#out").textContent = S.out; $("#lang").textContent = S.other;
  const app = $("#app"); app.replaceChildren();
  const tabs = el("div", { className: "tabs" });
  for (const s in NAME) { const t = el("button", { type: "button", textContent: NAME[s], onclick: () => { flat = s; store.set("kh_flat", s); a = b = note = null; draw(); } }); t.setAttribute("aria-pressed", s === flat); tabs.append(t); }
  app.append(tabs);
  const msg = note && el("p", { className: "msg" + (note[1] ? " bad" : ""), textContent: note[0] }); msg?.setAttribute("role", "status");
  if (!data[flat]) { app.append(msg || el("p", { textContent: S.loading })); if (msg) app.append(el("button", { className: "btn", textContent: S.retry, onclick: load })); return; }
  const arrow = (n, d, lab) => { const x = el("button", { type: "button", disabled: n < 0 ? off <= 0 : off >= 17, onclick: () => { off += n; draw(); } }); x.innerHTML = `<svg viewBox="0 0 20 20"><path d="${d}"/></svg>`; x.setAttribute("aria-label", lab); return x; };
  const key = el("p", { className: "key" }, ...["free", "airbnb", "booking", "ours"].map((k) => el("span", {}, el("i", { className: k }), S[k])));
  app.append(el("section", {}, el("div", { className: "nav" }, arrow(-1, "M13 3 6 10l7 7", S.prev), arrow(1, "m7 3 7 7-7 7", S.nextM)), el("div", { className: "ms" }, month(off), month(off + 1)), key));
  const act = el("div", { className: "act" });
  if (a && b) {
    const f = data[flat], oursIn = f.ours.some((r) => r.start < b && a < r.end), all = f.ours.some((r) => r.start <= a && b <= r.end);
    act.append(el("p", { textContent: fill(S.range, { a: fmt(a), b: fmt(b), n: nights(diff(a, b)) }) }));
    if (all) act.append(el("p", { textContent: S.oursSel }));
    const row = el("div", { className: "row" });
    if (!all) row.append(el("button", { className: "btn", textContent: S.block, onclick: () => save("add") }));
    if (oursIn) row.append(el("button", { className: "btn open", textContent: S.open, onclick: () => save("remove") }));
    row.append(el("button", { className: "btn ghost", textContent: S.clear, onclick: () => { a = b = null; draw(); } })); act.append(row);
  } else act.append(el("p", { textContent: a ? fill(S.hint2, { a: fmt(a) }) : S.hint }));
  if (msg) app.append(msg); app.append(act);
  const rows = Object.keys(NAME).flatMap((s) => [...data[s].ota, ...data[s].ours.map((r) => ({ ...r, kind: "ours" }))].map((r) => ({ ...r, s }))).filter((r) => r.end > today && diff(r.start, r.end) < 180).sort((x, y) => x.start.localeCompare(y.start)).slice(0, 12);
  app.append(el("section", {}, el("h2", { textContent: S.next }), rows.length ? el("ul", { className: "list" }, ...rows.map((r) => el("li", {}, el("span", {}, el("b", { textContent: NAME[r.s] }), " ", fill(S.range, { a: fmt(r.start), b: fmt(r.end), n: nights(diff(r.start, r.end)) })), el("span", { className: "tag " + r.kind, textContent: S[r.kind] })))) : el("p", { textContent: S.none })));
  const link = `${location.origin}/api/availability.ics?slug=${flat}&blocked-only=1`;
  app.append(el("section", {}, el("h2", { textContent: `${S.sync}: ${NAME[flat]}` }), el("p", { textContent: S.syncB }), el("p", { className: "code", textContent: link }), copyBtn(link)));
}
const copyBtn = (text) => el("button", { className: "btn ghost", textContent: S.copy, onclick: async (e) => { const t = e.currentTarget; try { await navigator.clipboard.writeText(text); t.textContent = S.copied; } catch {} } });

async function devices() {
  const p = $("#devices"); p.replaceChildren(el("h2", { textContent: S.devT }));
  const d = await api("/api/auth/devices");
  p.append(el("ul", { className: "list" }, ...d.devices.map((x) => {
    const li = el("li", {}, el("span", {}, el("b", { textContent: x.user }), ` ${x.device}, ${fill(S.added, { d: fmt((x.createdAt || today).slice(0, 10)) })}`));
    if (x.id === d.current) li.append(el("span", { textContent: S.here }));
    else li.append(el("button", { className: "link", textContent: S.remove, onclick: async (e) => { const t = e.currentTarget; if (t.textContent !== S.sure) { t.textContent = S.sure; return; } t.disabled = true; await api("/api/auth/devices", { revoke: x.id }); devices(); } }));
    return li;
  })));
  const inp = el("input", { maxLength: 40, value: "Ροδούλα", autocomplete: "off" }), res = el("div", { hidden: true });
  p.append(el("label", {}, S.name, inp), el("button", { className: "btn", textContent: S.invite, onclick: async () => {
    try { const r = await api("/api/auth/invite", { user: inp.value.trim() }); res.hidden = false; res.replaceChildren(el("p", { textContent: fill(S.inviteB, { n: r.expiresInMin }) }), el("p", { className: "code", textContent: r.link }), copyBtn(r.link)); }
    catch (e) { res.hidden = false; res.textContent = fill(S.err, { e: e.message }); }
  } }), res);
}
$("#dev").onclick = () => { const p = $("#devices"); p.hidden = !p.hidden; if (!p.hidden) devices().catch(() => {}); };
$("#lang").onclick = () => { lang = lang === "en" ? "el" : "en"; S = lang === "en" ? EN : EL; store.set("kh_lang", lang); note = null; draw(); if (!$("#devices").hidden) devices().catch(() => {}); };
$("#out").onclick = async () => { try { await api("/api/auth/logout", {}); } catch {} location.href = "/admin"; };
draw(); load();
