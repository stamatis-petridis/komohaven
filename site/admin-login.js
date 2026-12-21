import { startRegistration, startAuthentication, browserSupportsWebAuthn } from "/js/webauthn-browser.js";
const btn = document.getElementById("go"), out = document.getElementById("msg");
const invite = new URLSearchParams(location.search).get("invite");
const MSG = {
  invalid_or_expired_invite: "Ο σύνδεσμος έληξε ή χρησιμοποιήθηκε. Ζήτησε καινούργιο. / This link has expired or was used.",
  unknown_passkey: "Αυτό το κλειδί δεν είναι γραμμένο εδώ. / This passkey is not registered here.",
  rate_limited: "Πολλές προσπάθειες. Περίμενε 15 λεπτά. / Too many tries. Wait 15 minutes.",
  challenge_expired: "Πέρασε η ώρα. Δοκίμασε ξανά. / That took too long. Try again.",
};
const say = (m) => { out.textContent = m; out.hidden = !m; };
async function post(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}), credentials: "same-origin" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) throw new Error(MSG[d.error] || `Κάτι δεν πήγε καλά (${d.error || r.status}). Δοκίμασε ξανά.`);
  return d;
}
if (!browserSupportsWebAuthn()) { btn.disabled = true; say("Άνοιξε τη σελίδα στο Safari ή στο Chrome. / Open this page in Safari or Chrome."); }
btn.addEventListener("click", async () => {
  say(""); btn.disabled = true;
  try {
    if (invite) {
      const { options } = await post("/api/auth/register-options", { invite });
      const response = await startRegistration({ optionsJSON: options });
      await post("/api/auth/register-verify", { response, device: document.getElementById("device").value.trim() });
    } else {
      const { options } = await post("/api/auth/login-options");
      await post("/api/auth/login-verify", { response: await startAuthentication({ optionsJSON: options }) });
    }
    location.replace("/admin/dashboard");
  } catch (e) {
    say(e?.name === "NotAllowedError" ? "Ακυρώθηκε. Πάτα ξανά το κουμπί. / Cancelled." : e?.message || String(e));
    btn.disabled = false;
  }
});
