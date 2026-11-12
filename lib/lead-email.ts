import "server-only";
import { escapeHtml, sendEmail, type EmailResult } from "@/lib/email";
import { formatGeorgianPhone } from "@/lib/phone";
import { SITE_URL } from "@/lib/site";
import { OPERATOR_INSTALLMENT_BANKS } from "@/content/installment-banks";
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

/*
  ⚠ გაგზავნის ტრანსპორტი (გასაღები, გამგზავნი, ტაიმაუტი, შეცდომები)
  `lib/email.ts`-ში გადავიდა, როცა შეკვეთის წერილიც დაემატა. აქ მხოლოდ
  ლიდის ტექსტი და თემა რჩება.
*/

export type LeadEmailInput = Pick<
  Lead,
  "name" | "phone" | "productId" | "productTitle" | "kind" | "bankId" | "personalId" | "price"
> & {
  /** რომელი ენის გვერდიდან შემოვიდა — წერილში საორიენტაციოდ */
  locale: string;
};

export type LeadEmailResult = EmailResult;

/** განვადების კომპანიის ქართული სახელი; უცნობ id-ზე თავად id. */
function bankLabel(bankId: string | undefined): string {
  const bank = OPERATOR_INSTALLMENT_BANKS.find((b) => b.id === bankId);
  return bank ? bank.name.ka : (bankId ?? "");
}

/**
 * განვადების ველები წერილისთვის; ჩვეულებრივ ლიდზე ცარიელი.
 *
 * ⚠ ერთი წყარო HTML-ისა და ტექსტური ვერსიისთვის, რომ ერთში დამატებული
 * ველი მეორეს არ გამორჩეს.
 */
function installmentRows(lead: LeadEmailInput): Array<[string, string]> {
  if (lead.kind !== "installment") return [];
  return [
    ["კომპანია", bankLabel(lead.bankId)],
    ["პირადი ნომერი", lead.personalId ?? ""],
    ["ფასი", typeof lead.price === "number" ? `${lead.price} ₾` : "—"],
  ];
}

function buildHtml(lead: LeadEmailInput, receivedAt: Date): string {
  const name = escapeHtml(lead.name);
  const phone = escapeHtml(formatGeorgianPhone(lead.phone));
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
    <h1 style="margin:0 0 4px;font-size:17px;color:#111827">${
      lead.kind === "installment" ? "ახალი განვადების განაცხადი" : "ახალი მოთხოვნა საიტიდან"
    }</h1>
    <p style="margin:0 0 18px;font-size:13px;color:#6b7280">${
      lead.kind === "installment"
        ? escapeHtml(bankLabel(lead.bankId))
        : "„მოითხოვე შეთავაზება“ ფორმა"
    }</p>

    <table style="border-collapse:collapse;width:100%">
      ${row("სახელი", name)}
      ${row("ტელეფონი", `<a href="tel:${phone}" style="color:#111827;text-decoration:none">${phone}</a>`)}
      ${row("პროდუქტი", productUrl ? `<a href="${productUrl}" style="color:#2563eb">${title}</a>` : title)}
      ${installmentRows(lead)
        .map(([label, value]) => row(label, escapeHtml(value)))
        .join("")}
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
    lead.kind === "installment"
      ? `ახალი განვადების განაცხადი: ${bankLabel(lead.bankId)}`
      : "ახალი მოთხოვნა საიტიდან",
    "",
    `სახელი: ${lead.name}`,
    `ტელეფონი: ${formatGeorgianPhone(lead.phone)}`,
    `პროდუქტი: ${lead.productTitle || "მითითებული არ არის"}`,
    lead.productId ? `ბმული: ${SITE_URL}/ka/products/${lead.productId}` : "",
    ...installmentRows(lead).map(([label, value]) => `${label}: ${value}`),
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
  const to = recipient.trim() || process.env.LEAD_EMAIL_TO?.trim() || "";
  if (!to) return { sent: false, reason: "მიმღების ელფოსტა არ არის (settings/general → email)" };

  const receivedAt = new Date();

  return sendEmail({
    to,
    subject:
      lead.kind === "installment"
        ? `განვადება (${bankLabel(lead.bankId)}): ${lead.name}, ${formatGeorgianPhone(lead.phone)}`
        : `ახალი მოთხოვნა: ${lead.name}, ${formatGeorgianPhone(lead.phone)}`,
    html: buildHtml(lead, receivedAt),
    text: buildText(lead, receivedAt),
  });
}
