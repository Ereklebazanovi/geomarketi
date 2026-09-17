import "server-only";

/**
 * ელფოსტის გაგზავნა — Resend-ის REST API-ით.
 *
 * SDK განზრახ არ დაგვიმატებია: ერთი POST მოთხოვნაა და დამოკიდებულება
 * იმაზე მეტს არ გვაძლევს, ვიდრე `fetch`.
 *
 * ⚠ ეს ფაილი ლიდის წერილიდან გამოიყო, როცა შეკვეთის წერილიც დაემატა.
 * გასაღები, გამგზავნი, ტაიმაუტი და შეცდომის დამუშავება ერთ ადგილას უნდა
 * იყოს — სამი ასლი იმას ნიშნავდა, რომ დომენის შეცვლისას ერთი მათგანი
 * ჩუმად ძველზე დარჩენილიყო.
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** გაგზავნას 8 წამზე მეტს არ ვაცდით. */
const TIMEOUT_MS = 8000;

export type EmailResult = { sent: true } | { sent: false; reason: string };

/** HTML-ში ჩასასმელი ტექსტის გაუვნებელყოფა. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** თბილისის დროით, ქართული ფორმატით — წერილებში ერთი სტანდარტი. */
export function formatMoment(at: Date): string {
  return new Intl.DateTimeFormat("ka-GE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tbilisi",
  }).format(at);
}

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

/**
 * აგზავნის წერილს. **არასოდეს აგდებს შეცდომას**: მონაცემი უკვე ჩაწერილია
 * ბაზაში და ფოსტის ჩავარდნამ ვიზიტორის ნაკადი არ უნდა გააფუჭოს.
 */
export async function sendEmail(input: SendEmailInput): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { sent: false, reason: "RESEND_API_KEY არ არის მითითებული" };

  const to = input.to.trim();
  if (!to) return { sent: false, reason: "მიმღების ელფოსტა ცარიელია" };

  /*
    ⚠ `from`-ის დომენი Resend-ში დადასტურებული უნდა იყოს. სანამ geomarti.ge
    მიმაგრებული არ არის, ნაგულისხმევი `onboarding@resend.dev` მუშაობს, მაგრამ
    Resend მას მხოლოდ ანგარიშის მფლობელის მისამართზე უშვებს — ანუ ვარგა
    შესამოწმებლად, გაშვებისთვის კი არა.
  */
  const from = process.env.LEAD_EMAIL_FROM?.trim() || "Geo Marti <onboarding@resend.dev>";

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
        subject: input.subject,
        html: input.html,
        text: input.text,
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
