// Cloudflare Pages Function: Create a Stripe Checkout Session.
// Price, nights and label are computed on the server; client-sent totals are ignored.

import { quote, getUnavailable, overlaps } from "../_lib/booking.js";

const MESSAGES = {
  invalid_slug: "Unknown property.",
  invalid_dates: "Invalid dates.",
  start_in_past: "Check-in date is in the past.",
  end_before_start: "Check-out must be after check-in.",
  below_min_nights: "Stay is shorter than the minimum.",
  too_many_nights: "For stays over 60 nights please contact us directly.",
  dates_unavailable: "Sorry, these dates are no longer available.",
  availability_unavailable: "We can't confirm availability right now. Please contact us on WhatsApp.",
};

export async function onRequest({ request, env }) {
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  const secret = env.STRIPE_SECRET_KEY;
  if (!secret) {
    return jsonResponse({ error: "not_configured" }, 500);
  }

  let payload;
  try {
    payload = await request.json();
  } catch (_err) {
    return jsonResponse({ error: "invalid_json" }, 400);
  }
  if (!payload || typeof payload !== "object") {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const q = quote(payload.slug, String(payload.startISO || "").trim(), String(payload.endISO || "").trim());
  if (!q.ok) {
    return errorResponse(q.error, 400, q.minNights ? { minNights: q.minNights } : {});
  }

  // Fail closed: never take money for dates we cannot verify.
  let unavailable;
  try {
    unavailable = await getUnavailable(env, q.slug);
  } catch (err) {
    console.error(JSON.stringify({ scope: "checkout_availability_error", err: err?.message }));
    return errorResponse("availability_unavailable", 503);
  }
  if (overlaps(q.startISO, q.endISO, [...unavailable.booked, ...unavailable.blocked])) {
    return errorResponse("dates_unavailable", 409);
  }

  const origin = new URL(request.url).origin;
  const qs = `slug=${encodeURIComponent(q.slug)}&startISO=${encodeURIComponent(
    q.startISO
  )}&endISO=${encodeURIComponent(q.endISO)}&nights=${q.nights}`;
  const successUrl = `${origin}/payments/success.html?${qs}&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${origin}/payments/cancel.html?${qs}`;

  const params = new URLSearchParams();
  params.append("mode", "payment");
  params.append("success_url", successUrl);
  params.append("cancel_url", cancelUrl);
  params.append("payment_method_types[0]", "card");
  params.append("line_items[0][quantity]", "1");
  params.append("line_items[0][price_data][currency]", q.currency.toLowerCase());
  params.append("line_items[0][price_data][unit_amount]", String(q.totalCents));
  params.append(
    "line_items[0][price_data][product_data][name]",
    `${q.label}: ${q.startISO} to ${q.endISO} (${q.nights} nights)`
  );
  params.append("client_reference_id", q.slug);
  params.append("metadata[slug]", q.slug);
  params.append("metadata[propertyLabel]", q.label);
  params.append("metadata[startISO]", q.startISO);
  params.append("metadata[endISO]", q.endISO);
  params.append("metadata[nights]", String(q.nights));
  params.append("metadata[expectedTotalCents]", String(q.totalCents));
  // Session expires after 31 minutes (Stripe minimum is 30) to limit stale checkouts.
  params.append("expires_at", String(Math.floor(Date.now() / 1000) + 31 * 60));

  params.append("phone_number_collection[enabled]", "true");
  params.append("custom_fields[0][key]", "full_name");
  params.append("custom_fields[0][label][type]", "custom");
  params.append("custom_fields[0][label][custom]", "Full name");
  params.append("custom_fields[0][type]", "text");
  params.append("custom_fields[0][optional]", "false");
  params.append("custom_fields[0][text][maximum_length]", "80");

  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(JSON.stringify({ scope: "stripe_session_error", status: response.status, msg: errText.slice(0, 500) }));
      return jsonResponse({ error: "stripe_error" }, 502);
    }

    const data = await response.json();
    if (!data || !data.url) {
      return jsonResponse({ error: "stripe_error" }, 502);
    }

    return jsonResponse({ url: data.url, totalCents: q.totalCents, nights: q.nights, currency: q.currency });
  } catch (error) {
    console.error(JSON.stringify({ scope: "checkout_error", err: error?.message }));
    return jsonResponse({ error: "internal_error" }, 500);
  }
}

function errorResponse(code, status, extra = {}) {
  return jsonResponse({ error: code, message: MESSAGES[code] || "Request failed.", ...extra }, status);
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
