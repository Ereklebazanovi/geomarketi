"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { displayCase, formatPrice } from "@/lib/i18n";
import { messengerHref } from "@/lib/messenger";
import { isValidPersonalId, normalizePersonalId } from "@/lib/personal-id";
import { formatGeorgianPhone, isValidGeorgianMobile } from "@/lib/phone";
import { SITE_URL } from "@/lib/site";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * განვადების განაცხადი ოპერატორის გავლით (ლიბერთი, სვის კაპიტალი).
 *
 * ზურაბის მოთხოვნა (2026-11-13): მყიდველი ლოგოს აჭერს, ავსებს სახელს,
 * გვარს, ტელეფონს და პირად ნომერს, ეთანხმება წესებს და აგზავნის.
 * ოპერატორს მონაცემების ცალკე გამოკითხვა აღარ სჭირდება და ინვოისს
 * მაშინვე ავსებს.
 *
 * გაგზავნისას ორი რამ ხდება:
 *   1. Messenger იხსნება და ყველა მონაცემი უკვე ჩაწერილია. ოპერატორები
 *      ფეისბუქზე უფრო სწრაფად პასუხობენ (ზურაბის სიტყვები).
 *   2. განაცხადი `/api/leads`-ით პანელის „მოთხოვნებში“ და ელფოსტაზე იწერება.
 *
 * ⚠ მეორე სარეზერვო კი არა, აუცილებელია: Messenger-ის წინასწარი ტექსტი ზოგ
 * მოწყობილობაზე არ ჩაიწერება, მყიდველმა კი შეიძლება „გაგზავნას“ საერთოდ
 * არ დააჭიროს. ორივე შემთხვევაში განაცხადი პანელში მაინც არის.
 */
export default function InstallmentRequestModal({
  bankName,
  bankId,
  productId,
  productSlug,
  productTitle,
  price,
  locale,
  messengerPageId,
  onClose,
}: {
  bankName: string;
  bankId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  price: number;
  locale: Locale;
  /** ნორმალიზებული (`lib/messenger.ts`); ცარიელი = Messenger არ იხსნება */
  messengerPageId: string;
  onClose: () => void;
}) {
  const s = strings(locale);
  const f = s.installmentForm;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [personalId, setPersonalId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentHref, setSentHref] = useState<string | null>(null);
  const [error, setError] = useState("");

  const title = displayCase(productTitle);
  const priceText = formatPrice(price, locale);

  function buildMessengerHref(): string {
    if (!messengerPageId) return "";
    const text = f.message
      .replace("{bank}", bankName)
      .replace("{product}", title)
      .replace("{price}", priceText)
      .replace("{url}", `${SITE_URL}/${locale}/products/${productSlug}`)
      .replace("{name}", name.trim())
      .replace("{phone}", `+995 ${formatGeorgianPhone(phone)}`)
      .replace("{personalId}", personalId);
    return messengerHref(messengerPageId, text);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // იგივე წესები, რაც სერვერს აქვს (`/api/leads`)
    if (!name.trim()) {
      setError(f.nameRequired);
      return;
    }
    if (!isValidGeorgianMobile(phone)) {
      setError(s.lead.phoneInvalid);
      return;
    }
    if (!isValidPersonalId(personalId)) {
      setError(f.personalIdInvalid);
      return;
    }
    if (!agreed) {
      setError(s.lead.consentRequired);
      return;
    }

    setError("");
    setSending(true);

    /*
      ⚠ Messenger **ქსელის მოთხოვნამდე** იხსნება, დაჭერის მომენტშივე.
      `await`-ის შემდეგ `window.open` ბრაუზერისთვის აღარ არის მომხმარებლის
      ქმედება და ფანჯარას დაბლოკავდა. თუ მაინც დაიბლოკა, წარმატების
      ეკრანზე იგივე ბმული ღილაკად დგას.
    */
    const href = buildMessengerHref();
    if (href) {
      const win = window.open(href, "_blank");
      if (win) win.opener = null;
    }

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "installment",
          bankId,
          name: name.trim(),
          phone: phone.trim(),
          personalId,
          productId,
          productTitle,
          price,
          locale,
          termsAccepted: true,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSentHref(href);
    } catch {
      setError(s.lead.error);
      setSending(false);
    }
  }

  const fieldClass =
    "w-full rounded-md border border-border bg-surface px-3 py-2.5 text-base text-ink outline-none transition-colors focus:border-accent";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />

      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-lg bg-surface p-6 shadow-modal">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 rounded-md p-1.5 text-muted transition-colors hover:text-ink"
          aria-label={s.nav.close}
        >
          <X className="h-5 w-5" />
        </button>

        {sentHref !== null ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
            <h2 className="mt-3 text-lg font-semibold text-ink">{f.successTitle}</h2>
            <p className="mt-1 text-sm text-body">
              {sentHref ? f.successMessenger : f.successNoMessenger}
            </p>

            {sentHref && (
              <a
                href={sentHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex w-full items-center justify-center rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                {f.openMessenger}
              </a>
            )}
            <button
              onClick={onClose}
              className={`w-full rounded-md px-4 py-2.5 text-sm font-medium transition-colors ${
                sentHref
                  ? "mt-2 text-body hover:bg-surface-alt"
                  : "mt-5 bg-accent text-accent-ink hover:bg-accent-hover"
              }`}
            >
              {s.nav.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <h2 className="pr-6 text-lg font-semibold text-ink">
              {f.title.replace("{bank}", bankName)}
            </h2>
            <p className="mt-1 text-sm text-muted">{f.subtitle}</p>
            <p className="mt-3 rounded-md bg-surface-alt px-3 py-2 text-sm text-body">
              {title} · <span className="font-semibold text-ink">{priceText}</span>
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="inst-name" className="mb-1.5 block text-sm font-medium text-ink">
                  {f.fullName}
                </label>
                <input
                  id="inst-name"
                  type="text"
                  autoComplete="name"
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={f.fullNamePlaceholder}
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="inst-phone" className="mb-1.5 block text-sm font-medium text-ink">
                  {s.lead.phone}
                </label>
                <div className="flex items-center overflow-hidden rounded-md border border-border bg-surface transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
                  <span className="select-none border-r border-border bg-surface-alt px-3 py-2.5 text-base text-muted">
                    +995
                  </span>
                  <input
                    id="inst-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(formatGeorgianPhone(e.target.value))}
                    placeholder={s.lead.phonePlaceholder}
                    className="w-full bg-transparent px-3 py-2.5 text-base text-ink outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inst-pid" className="mb-1.5 block text-sm font-medium text-ink">
                  {f.personalId}
                </label>
                <input
                  id="inst-pid"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={personalId}
                  onChange={(e) => setPersonalId(normalizePersonalId(e.target.value))}
                  placeholder="01234567890"
                  className={fieldClass}
                />
                <p className="mt-1 text-xs text-muted">{f.personalIdHint}</p>
              </div>
            </div>

            <label
              className={`mt-4 flex cursor-pointer items-start gap-2.5 rounded-md p-2 transition-colors ${
                error === s.lead.consentRequired ? "bg-danger-soft" : ""
              }`}
            >
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                  if (e.target.checked && error === s.lead.consentRequired) setError("");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
              />
              <span className="text-sm text-body">
                {s.lead.consent}{" "}
                <Link href={`/${locale}/agreement`} target="_blank" className="text-accent hover:underline">
                  {s.lead.consentLink}
                </Link>
              </span>
            </label>

            {error && (
              <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
            )}

            {/* ⚠ `aria-disabled` და არა `disabled`: იგივე მიზეზი, რაც `ProductLeadModal`-ში */}
            <button
              type="submit"
              disabled={sending}
              aria-disabled={!agreed}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60 ${
                agreed ? "" : "opacity-60"
              }`}
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" />}
              {sending ? s.lead.sending : f.submit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
