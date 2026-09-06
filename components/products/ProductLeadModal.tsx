"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * "მოითხოვე შეთავაზება" — ფორმა `POST /api/leads`-ზე იგზავნება.
 *
 * პირდაპირ Firestore-ში აღარ ვწერთ: შეთავაზების §2 მოთხოვს, რომ მოთხოვნა
 * პანელშიც მოხვდეს და კლიენტის ელფოსტაზეც. ორივეს სერვერის route აკეთებს,
 * Firestore-ის წესებში ანონიმური `create` დახურულია.
 */
export default function ProductLeadModal({
  productId,
  productTitle,
  locale,
  onClose,
}: {
  productId: string;
  productTitle: string;
  locale: Locale;
  onClose: () => void;
}) {
  const s = strings(locale);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // ციფრების რაოდენობა — ქართული ნომერი 9 ციფრია, საერთაშორისო მეტი
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9) {
      setError(s.lead.invalidPhone);
      return;
    }

    /*
      დათანხმებას ჩვენ ვამოწმებთ და არა `required`-ი: ნეიტივი ბრაუზერის
      მინიშნებას ინგლისურად აჩვენებდა და სამენოვან ფორმას არღვევდა.
    */
    if (!agreed) {
      setError(s.lead.consentRequired);
      return;
    }

    setError("");
    setSending(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          productId,
          productTitle,
          locale,
          termsAccepted: true,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSent(true);
    } catch {
      setError(s.lead.error);
      setSending(false);
    }
  }

  const fieldClass =
    "w-full rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />

      <div className="relative w-full max-w-sm rounded-lg bg-surface p-6 shadow-modal">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 rounded-md p-1.5 text-muted transition-colors hover:text-ink"
          aria-label={s.nav.close}
        >
          <X className="h-5 w-5" />
        </button>

        {sent ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
            <h2 className="mt-3 text-lg font-semibold text-ink">{s.lead.successTitle}</h2>
            <p className="mt-1 text-sm text-body">{s.lead.successText}</p>
            <button
              onClick={onClose}
              className="mt-5 w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {s.nav.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <h2 className="text-lg font-semibold text-ink">{s.lead.title}</h2>
            <p className="mt-1 text-sm text-muted">{s.lead.subtitle}</p>
            <p className="mt-3 rounded-md bg-surface-alt px-3 py-2 text-sm text-body">
              {productTitle}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="lead-name" className="mb-1.5 block text-sm font-medium text-ink">
                  {s.lead.name}
                </label>
                <input
                  id="lead-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={s.lead.namePlaceholder}
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="lead-phone" className="mb-1.5 block text-sm font-medium text-ink">
                  {s.lead.phone}
                </label>
                <input
                  id="lead-phone"
                  type="tel"
                  required
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={s.lead.phonePlaceholder}
                  className={fieldClass}
                />
              </div>
            </div>

            {/*
              დათანხმება. ვერსიას სერვერი ინახავს, ანუ მოგვიანებით ცხადია,
              წესების რომელ რედაქციაზე თქვა კლიენტმა დიახ.
            */}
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
                  // მონიშვნისთანავე გაფრთხილება ქრება, თორემ გასწორების შემდეგაც იდგებოდა
                  if (e.target.checked && error === s.lead.consentRequired) setError("");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
              />
              <span className="text-sm text-body">
                {s.lead.consent}{" "}
                <Link
                  href={`/${locale}/agreement`}
                  target="_blank"
                  className="text-accent hover:underline"
                >
                  {s.lead.consentLink}
                </Link>
              </span>
            </label>

            {error && (
              <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}

            {/*
              ⚠ ღილაკი დათანხმებამდე ჩამქრალია, მაგრამ დაჭერადი რჩება
              (`aria-disabled`, არა `disabled`). სრულიად გამორთული ღილაკი
              მობილურზე უბრალოდ არაფერს პასუხობს და ვიზიტორი ვერ იგებს, რა
              აკლია; ასე კი დაჭერაზე ახსნა ჩნდება და ჩექბოქსი გამოიკვეთება.
            */}
            <button
              type="submit"
              disabled={sending}
              aria-disabled={!agreed}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60 ${
                agreed ? "" : "opacity-60"
              }`}
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" />}
              {sending ? s.lead.sending : s.lead.submit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
