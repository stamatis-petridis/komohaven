// Free dates, price and the WhatsApp message. Source: site/app.js (strings are added by build.mjs).
const STR = {"en":{"free":"Free from {d}","freeNow":"Free tonight","noFree":"Ask us for dates","pickIn":"Pick the day you arrive.","pickOut":"Now pick the day you leave. At least {n} nights.","prev":"Earlier months","next":"Later months","taken":"taken","sum":"{a} to {b}","nights":"{n} nights","ask":"Ask on WhatsApp","askEmpty":"Pick dates first","calFail":"The calendar isn't loading. Message us and we'll check your dates by hand.","waMsg":"Hello! I'd like to book {f} from {a} to {b} ({n} nights, €{t}). Is it free?"},"el":{"free":"Ελεύθερο από {d}","freeNow":"Ελεύθερο απόψε","noFree":"Ρωτήστε μας για ημερομηνίες","pickIn":"Διαλέξτε ημέρα άφιξης.","pickOut":"Τώρα διαλέξτε ημέρα αναχώρησης. Τουλάχιστον {n} νύχτες.","prev":"Προηγούμενοι μήνες","next":"Επόμενοι μήνες","taken":"κλεισμένο","sum":"{a} έως {b}","nights":"{n} νύχτες","ask":"Ρωτήστε στο WhatsApp","askEmpty":"Διαλέξτε πρώτα ημερομηνίες","calFail":"Το ημερολόγιο δεν φορτώνει. Στείλτε μας μήνυμα και θα δούμε εμείς τις ημερομηνίες σας.","waMsg":"Γεια σας! Θα ήθελα να κλείσω το {f} από {a} έως {b} ({n} νύχτες, {t} €). Είναι ελεύθερο;"},"tr":{"free":"{d} tarihinden itibaren boş","freeNow":"Bu gece boş","noFree":"Tarihler için bize sorun","pickIn":"Geliş gününüzü seçin.","pickOut":"Şimdi ayrılış gününü seçin. En az {n} gece.","prev":"Önceki aylar","next":"Sonraki aylar","taken":"dolu","sum":"{a} ile {b} arası","nights":"{n} gece","ask":"WhatsApp'tan sorun","askEmpty":"Önce tarih seçin","calFail":"Takvim yüklenmiyor. Bize yazın, tarihlerinize kendimiz bakalım.","waMsg":"Merhaba! {f} için {a} - {b} arası ({n} gece, {t} €) rezervasyon yapmak istiyorum. Boş mu?"},"bg":{"free":"Свободен от {d}","freeNow":"Свободен тази нощ","noFree":"Попитайте ни за дати","pickIn":"Изберете ден на пристигане.","pickOut":"Сега изберете ден на заминаване. Най-малко {n} нощувки.","prev":"Предишни месеци","next":"Следващи месеци","taken":"заето","sum":"{a} до {b}","nights":"{n} нощувки","ask":"Попитайте в WhatsApp","askEmpty":"Първо изберете дати","calFail":"Календарът не се зарежда. Пишете ни и ще проверим датите ви.","waMsg":"Здравейте! Искам да резервирам {f} от {a} до {b} ({n} нощувки, {t} €). Свободен ли е?"}};
const LANG = document.body.dataset.lang || "en";
const S = STR[LANG];
const LOC = LANG === "en" ? "en-GB" : LANG;
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
const DAY = 864e5;
const D = (iso) => new Date(iso + "T00:00:00Z");
const add = (iso, n) => new Date(D(iso).getTime() + n * DAY).toISOString().slice(0, 10);
const diff = (a, b) => Math.round((D(b) - D(a)) / DAY);
const fmt = (iso, o) => new Intl.DateTimeFormat(o?.loc || LOC, { timeZone: "UTC", day: "numeric", month: "long", ...o?.f }).format(D(iso));
const eur = (n) => (LANG === "en" ? `€${n}` : `${n} €`);
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(new Date());
const load = async (el) => {
  const r = await fetch(el.dataset.api);
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  if (!j.ok || !Array.isArray(j.booked)) throw new Error("bad data");
  return j.booked.filter((x) => x.start < x.end);
};
// a night belongs to the day it starts on; the day a guest leaves is free again
const isTaken = (list, iso) => list.some((r) => r.start <= iso && iso < r.end);
// home page: first run of free nights long enough to book
document.querySelectorAll("[data-free]").forEach(async (el) => {
  try {
    const list = await load(el), t0 = today(), min = +el.dataset.min;
    for (let i = 0; i < 365; i++) {
      const d = add(t0, i);
      let ok = true;
      for (let k = 0; k < min; k++) if (isTaken(list, add(d, k))) { ok = false; break; }
      if (ok) { el.textContent = i ? fill(S.free, { d: fmt(d) }) : S.freeNow; return; }
    }
    el.textContent = S.noFree;
  } catch { el.textContent = S.noFree; }
});
const box = document.querySelector(".book");
if (box) start(box);
async function start(box) {
  const $ = (q) => box.querySelector(q);
  const cal = $("[data-cal]"), step = $(".step"), sum = $(".sum"), wa = $(".wa"), clear = $(".clear");
  const rate = +box.dataset.rate, min = +box.dataset.min, name = document.querySelector("h1").textContent;
  const phone = "306932647201", t0 = today(), last = add(t0, 365);
  const dock = document.querySelector(".dock .btn");
  let list, a = null, b = null, off = 0;
  try { list = await load(box); }
  catch { // never show dates as free when we cannot check them
    cal.textContent = ""; step.textContent = S.calFail;
    wa.textContent = S.ask; wa.removeAttribute("aria-disabled"); wa.href = `https://wa.me/${phone}`; return;
  }
  const monthStart = (n) => { const d = D(t0.slice(0, 8) + "01"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  // first taken night after arrival: the latest day a guest can leave
  const limit = (s) => { for (let i = 0; i < 61; i++) if (isTaken(list, add(s, i))) return add(s, i); return add(s, 60); };
  const canArrive = (d) => d >= t0 && d < last && limit(d) >= add(d, min);
  const first = (() => { for (let i = 0; i < 365; i++) if (canArrive(add(t0, i))) return add(t0, i); return t0; })();
  off = (+first.slice(0, 4) - +t0.slice(0, 4)) * 12 + (+first.slice(5, 7) - +t0.slice(5, 7));
  function month(n) {
    const m0 = monthStart(n), len = diff(m0, monthStart(n + 1)), lead = (D(m0).getUTCDay() + 6) % 7;
    const wd = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(LOC, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))));
    const lim = a && !b ? limit(a) : null;
    let h = `<div class="m"><h3>${new Intl.DateTimeFormat(LOC, { month: "long", year: "numeric", timeZone: "UTC" }).format(D(m0))}</h3><div class="g">${wd.map((w) => `<span class="wd">${w}</span>`).join("")}${"<span></span>".repeat(lead)}`;
    for (let i = 0; i < len; i++) {
      const d = add(m0, i), past = d < t0, tk = isTaken(list, d);
      const leave = lim && d >= add(a, min) && d <= lim;
      const on = lim ? leave || d === a || (d < a && canArrive(d)) || (d > lim && canArrive(d)) : canArrive(d);
      const c = [past && "past", !past && tk && !leave && "tk", d === a && "a", d === b && "b", a && b && d > a && d < b && "mid"].filter(Boolean).join(" ");
      h += `<button type="button" data-d="${d}" class="${c}" ${on ? "" : "disabled"} aria-label="${fmt(d)}${tk && !leave ? ", " + S.taken : ""}"${d === a || d === b ? ' aria-pressed="true"' : ""}>${i + 1}</button>`;
    }
    return h + "</div></div>";
  }
  function draw() {
    const two = matchMedia("(min-width:1200px)").matches;
    cal.innerHTML = `<div class="nav"><button type="button" data-go="-1" aria-label="${S.prev}" ${off <= 0 ? "disabled" : ""}><svg viewBox="0 0 20 20"><path d="M13 3 6 10l7 7"/></svg></button><button type="button" data-go="1" aria-label="${S.next}" ${off >= 11 ? "disabled" : ""}><svg viewBox="0 0 20 20"><path d="m7 3 7 7-7 7"/></svg></button></div><div class="ms">${month(off)}${two ? month(off + 1) : ""}</div>`;
    step.hidden = !!(a && b);
    step.textContent = a ? fill(S.pickOut, { n: min }) : S.pickIn;
    sum.hidden = !(a && b); clear.hidden = !a;
    if (a && b) {
      const n = diff(a, b), total = n * rate;
      sum.querySelector(".range").textContent = `${fill(S.sum, { a: fmt(a), b: fmt(b) })}, ${fill(S.nights, { n })}`;
      sum.querySelector("b").textContent = eur(total);
      const long = { f: { weekday: "short", year: "numeric" } };
      const say = (L, loc) => fill(STR[L].waMsg, { f: name, a: fmt(a, { ...long, loc }), b: fmt(b, { ...long, loc }), n, t: total });
      // guests write in their language; the Greek line below is for Rodoula
      const msg = LANG === "el" ? say("el", "el") : `${say(LANG, LOC)}\n\n${say("el", "el")}`;
      wa.href = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
      wa.textContent = S.ask; wa.removeAttribute("aria-disabled");
      if (dock) { dock.href = wa.href; dock.textContent = `${S.ask}, ${eur(total)}`; }
    } else {
      wa.removeAttribute("href"); wa.textContent = S.askEmpty; wa.setAttribute("aria-disabled", "true");
      if (dock) { dock.href = "#dates"; dock.textContent = dock.dataset.t || (dock.dataset.t = dock.textContent); }
    }
  }
  cal.addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]"), x = e.target.closest("[data-d]");
    if (g) { off = Math.max(0, Math.min(11, off + +g.dataset.go)); draw(); cal.querySelector(`[data-go="${g.dataset.go}"]`).focus(); return; }
    if (!x || x.disabled) return;
    const d = x.dataset.d;
    if (a && !b && d > a && d <= limit(a) && d >= add(a, min)) b = d; else { a = d; b = null; }
    draw(); cal.querySelector(`[data-d="${d}"]`)?.focus();
  });
  clear.addEventListener("click", () => { a = b = null; draw(); });
  matchMedia("(min-width:1200px)").addEventListener("change", draw);
  if (dock) dock.dataset.t = dock.textContent;
  draw();
}
