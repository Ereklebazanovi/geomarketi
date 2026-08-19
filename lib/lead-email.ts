import "server-only";
import { SITE_URL } from "@/lib/site";
import type { Lead } from "@/types";

/**
 * ლიდის შეტყობინება ელფოსტაზე — Resend-ის REST API-ით.
 *
 * SDK განზრახ არ დაგვიმატებია: ერთი POST მოთხოვნაა და დამოკიდებულება
 * იმაზე მეტს არ გვაძლევს, ვიდრე `fetch`.
 *
 * ⚠ მისამართი, სადაც წერილი მიდის, `settings/general`-იდან მოდის (§10.9),
 * კოდში hardcoded არ არის. `LEAD_EMAIL_TO` მხოლოდ სათადარიგო გზაა იმ
 * შემთხვევისთვის, როცა პარამეტრებში ელფოსტა ჯერ არ შეუვსიათ.
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** გაგზავნას 8 წამზე მეტს არ ვაცდით — ვიზიტორი ფორმის პასუხს ელოდება. */
const TIMEOUT_MS = 8000;

export type LeadEmailInput = Pick<Lead, "name" | "phone" | "productId" | "productTitle"> & {
  /** რომელი ენის გვერდიდან შემოვიდა — წერილში საორიენტაციოდ */
  locale: string;
};

export type LeadEmailResult = { sent: true } | { sent: false; reason: string };

/** HTML-ში ჩასასმელი ტექსტის გაუვნებელყოფა. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml(lead: LeadEmailInput, receivedAt: Date): string {
  const name = escapeHtml(lead.name);
  const phone = escapeHtml(lead.phone);
  const title = escapeHtml(lead.productTitle || "პროდუქტი მითითებული არ არის");
  const productUrl = lead.productId
    ? `${SITE_URL}/ka/products/${encodeURIComponent(lead.productId)}`
    : "";
  const when = new Intl.DateTimeFormat("ka-GE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tbilisi",
  }).format(receivedAt);

  const row = (label: string, value: string) =>
    `<tr>
      <td style="padding:6px 12px 6px 0;color:#6b7280;font-size:13px;white-space:nowrap;vertical-align:top">${label}</td>
      <td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600">${value}</td>
    </tr>`;

  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f6f7f9;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;padding:24px">
    <h1 style="margin:0 0 4px;font-size:17px;color:#111827">ახალი მოთხოვნა საიტიდან</h1>
    <p style="margin:0 0 18px;font-size:13px;color:#6b7280">„მოითხოვე შეთავაზება“ ფორმა</p>

    <table style="border-collapse:collapse;width:100%">
      ${row("სახელი", name)}
      ${row("ტელეფონი", `<a href="tel:${phone}" style="color:#111827;text-decoration:none">${phone}</a>`)}
      ${row("პროდუქტი", productUrl ? `<a href="${productUrl}" style="color:#2563eb">${title}</a>` : title)}
      ${row("ენა", escapeHtml(lead.locale))}
      ${row("დრო", when)}
    </table>

    <a href="${SITE_URL}/admin/leads"
       style="display:inline-block;margin-top:20px;background:#111827;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:10px 18px;border-radius:6px">
      მართვის პანელში გახსნა
    </a>

    <p style="margin:18px 0 0;font-size:12px;color:#9ca3af">
      ეს წერილი ავტომატურად გაიგზავნა. მოთხოვნა მართვის პანელშიც ჩაიწერა.
    </p>
  </div>
</div>`;
}

function buildText(lead: LeadEmailInput, receivedAt: Date): string {
  const when = new Intl.DateTimeFormat("ka-GE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tbilisi",
  }).format(receivedAt);

  return [
    "ახალი მოთხოვნა საიტიდან",
    "",
    `სახელი: ${lead.name}`,
    `ტელეფონი: ${lead.phone}`,
    `პროდუქტი: ${lead.productTitle || "მითითებული არ არის"}`,
    lead.productId ? `ბმული: ${SITE_URL}/ka/products/${lead.productId}` : "",
    `ენა: ${lead.locale}`,
    `დრო: ${when}`,
    "",
    `მართვის პანელი: ${SITE_URL}/admin/leads`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * აგზავნის შეტყობინებას. არასოდეს აგდებს შეცდომას: ლიდი უკვე ჩაწერილია
 * ბაზაში და ფოსტის ჩავარდნამ ვიზიტორის ფორმა არ უნდა გააფუჭოს.
 */
export async function sendLeadEmail(
  lead: LeadEmailInput,
  recipient: string,
): Promise<LeadEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { sent: false, reason: "RESEND_API_KEY არ არის მითითებული" };

  const to = recipient.trim() || process.env.LEAD_EMAIL_TO?.trim() || "";
  if (!to) return { sent: false, reason: "მიმღების ელფოსტა არ არის (settings/general → email)" };

  /*
    ⚠ `from`-ის დომენი Resend-ში დადასტურებული უნდა იყოს. სანამ geomarti.ge
    მიმაგრებული არ არის, ნაგულისხმევი `onboarding@resend.dev` მუშაობს, მაგრამ
    Resend მას მხოლოდ ანგარიშის მფლობელის მისამართზე უშვებს — ანუ ვარგა
    შესამოწმებლად, გაშვებისთვის კი არა.
  */
  const from = process.env.LEAD_EMAIL_FROM?.trim() || "Geo Marti <onboarding@resend.dev>";

  const receivedAt = new Date();

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `ახალი მოთხოვნა: ${lead.name}, ${lead.phone}`,
        html: buildHtml(lead, receivedAt),
        text: buildText(lead, receivedAt),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return { sent: false, reason: `Resend HTTP ${res.status}: ${detail.slice(0, 200)}` };
    }

    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : String(err) };
  }
}
