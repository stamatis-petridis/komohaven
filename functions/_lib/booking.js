// Server-side source of truth for prices, stay rules and availability.
// Keep PROPERTIES in sync with config.js (browser display only).

export const PROPERTIES = {
  "blue-dream": { label: "Blue Dream", rateCents: 4000, minNights: 2 },
  "studio-9": { label: "Studio 9", rateCents: 3000, minNights: 3 },
};
export const CURRENCY = "EUR";
export const MAX_NIGHTS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

export function normalizeSlug(value) {
  if (!value) return "";
  const raw = String(value).trim().toLowerCase();
  if (raw === "studio9") return "studio-9";
  return raw;
}

export function isISODate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function nightsBetween(startISO, endISO) {
  return Math.round(
    (Date.parse(endISO + "T00:00:00Z") - Date.parse(startISO + "T00:00:00Z")) / DAY_MS
  );
}

// Today in Greece (Europe/Athens), as YYYY-MM-DD.
export function todayAthens(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(now);
}

// Returns { ok:true, slug, label, startISO, endISO, nights, rateCents, totalCents, currency }
// or { ok:false, error }
export function quote(rawSlug, startISO, endISO, now = new Date()) {
  const slug = normalizeSlug(rawSlug);
  const prop = PROPERTIES[slug];
  if (!prop) return { ok: false, error: "invalid_slug" };
  if (!isISODate(startISO) || !isISODate(endISO)) return { ok: false, error: "invalid_dates" };
  if (startISO < todayAthens(now)) return { ok: false, error: "start_in_past" };
  const nights = nightsBetween(startISO, endISO);
  if (nights <= 0) return { ok: false, error: "end_before_start" };
  if (nights < prop.minNights) return { ok: false, error: "below_min_nights", minNights: prop.minNights };
  if (nights > MAX_NIGHTS) return { ok: false, error: "too_many_nights" };
  return {
    ok: true,
    slug,
    label: prop.label,
    startISO,
    endISO,
    nights,
    rateCents: prop.rateCents,
    totalCents: prop.rateCents * nights,
    currency: CURRENCY,
  };
}

// Throws on corrupt data, so callers fail closed instead of selling taken nights.
function parseRanges(raw) {
  if (!raw) return [];
  const arr = JSON.parse(raw);
  if (!Array.isArray(arr)) throw new Error("ranges are not a list");
  return arr.filter((r) => r && isISODate(r.start) && isISODate(r.end) && r.start < r.end);
}

// Half-open ranges [start, end): checkout day is free.
export function overlaps(startISO, endISO, ranges) {
  return ranges.some((r) => startISO < r.end && r.start < endISO);
}

// All nights that cannot be sold: OTA bookings (worker) + manual/direct blocks.
// Throws if AVAIL_KV is unavailable so callers fail closed.
export async function getUnavailable(env, slug) {
  const kv = env.AVAIL_KV;
  if (!kv || typeof kv.get !== "function") throw new Error("AVAIL_KV not bound");
  const [booked, blocked] = await Promise.all([
    kv.get(`avail:${slug}:booked`),
    kv.get(`blocked:${slug}:dates`),
  ]);
  return { booked: parseRanges(booked), blocked: parseRanges(blocked) };
}

export function mergeRanges(ranges) {
  const sorted = ranges
    .map((r) => ({ start: r.start, end: r.end }))
    .sort((a, b) => a.start.localeCompare(b.start));
  const out = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end) {
      if (r.end > last.end) last.end = r.end;
    } else {
      out.push(r);
    }
  }
  return out;
}

// Adds a range to blocked:{slug}:dates (read by checkout, ICS export to OTAs, dashboard).
export async function addBlockedRange(env, slug, startISO, endISO) {
  const kv = env.AVAIL_KV;
  if (!kv || typeof kv.put !== "function") throw new Error("AVAIL_KV not bound");
  const key = `blocked:${slug}:dates`;
  const current = parseRanges(await kv.get(key));
  current.push({ start: startISO, end: endISO });
  const merged = mergeRanges(current);
  await kv.put(key, JSON.stringify(merged));
  return merged;
}
