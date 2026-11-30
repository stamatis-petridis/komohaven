// KV-backed availability read endpoint.

export async function onRequest({ request, env }) {
  if (request.method !== "GET") {
    return jsonResponse({ ok: false, error: "method" }, 405);
  }

  const kv = env.AVAIL_KV;
  if (!kv || typeof kv.get !== "function") {
    return jsonResponse({ ok: false, error: "kv_missing" }, 500);
  }

  const url = new URL(request.url);
  const rawSlug = url.searchParams.get("slug") || "";
  const slug = normalizeSlug(rawSlug);
  if (!slug || (slug !== "blue-dream" && slug !== "studio-9")) {
    return jsonResponse({ ok: false, error: "invalid_slug" }, 400);
  }

  const key = `avail:${slug}:booked`;
  const lastSyncKey = `avail:${slug}:last_sync`;
  const blockedKey = `blocked:${slug}:dates`;
  // ?raw=1 returns OTA bookings only (admin dashboard shows manual blocks separately).
  const raw = url.searchParams.get("raw") === "1";
  let blockedRaw = "[]";
  let bookedRaw = "[]";
  let lastSyncRaw = null;

  try {
    const [bookedData, lastSyncData, blockedData] = await Promise.all([
      kv.get(key),
      kv.get(lastSyncKey),
      raw ? Promise.resolve(null) : kv.get(blockedKey),
    ]);
    if (blockedData) {
      blockedRaw = blockedData;
    }
    if (bookedData) {
      bookedRaw = bookedData;
    }
    if (lastSyncData) {
      lastSyncRaw = lastSyncData;
    }
  } catch (_err) {
    return jsonResponse({ ok: false, error: "kv_read_failed" }, 500);
  }

  let booked;
  try {
    booked = JSON.parse(bookedRaw);
    if (!raw) {
      // Public view: manual blocks and paid direct bookings are unavailable too.
      const blocked = JSON.parse(blockedRaw);
      if (Array.isArray(blocked)) {
        booked = [...booked, ...blocked.map((r) => ({ start: r.start, end: r.end }))];
      }
    }
  } catch (_err) {
    return jsonResponse({ ok: false, error: "parse_error" }, 500);
  }

  const responseBody = { ok: true, slug, key, booked };

  // Include last_sync timestamp if available (ISO string)
  if (lastSyncRaw) {
    responseBody.last_sync = lastSyncRaw;
  }

  return jsonResponse(responseBody, 200, {
    "Cache-Control": "public, max-age=60",
    Vary: "Accept-Encoding",
  });
}

function normalizeSlug(value) {
  if (!value) return "";
  const raw = String(value).trim().toLowerCase();
  if (raw === "studio9" || raw === "studio-9") return "studio-9";
  if (raw === "blue-dream") return "blue-dream";
  return raw.replace(/\s+/g, "-");
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}
