"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { REGION_NAMES } from "@/content/regions";
import { useCart } from "@/lib/cart-context";
import { formatPrice, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import {
  REGION_IDS,
  type CartValidation,
  type Locale,
  type PaymentMethod,
  type RegionId,
} from "@/types";

/**
 * შეკვეთის გაფორმების ფორმა.
 *
 * ⚠ ჯამი აქ არ ითვლება — `/api/cart/validate` აბრუნებს. ბრაუზერში მხოლოდ
 * `{productId, qty}` ინახება და ადგილზე დათვლილი ციფრი არაფრის
 * მტკიცებულება არ იქნებოდა.
 *
 * ⚠ ვალიდაცია ორივე მხარესაა. აქ იმიტომ, რომ შეცდომა მომხმარებლის ენაზე
 * და ველის გვერდით გამოჩნდეს; სერვერზე კი იმიტომ, რომ მოთხოვნა ფორმის
 * გვერდის ავლითაც შეიძლება გაიგზავნოს.
 */

type FieldErrors = Partial<Record<"name" | "phone" | "region" | "city" | "address" | "consent", string>>;

/** განვადების პირობები `settings/payments`-იდან. */
export type InstallmentTerms = {
  minAmount: number;
  maxAmount: number;
  monthsFrom: number;
  monthsTo: number;
};

export default function CheckoutClient({
  locale,
  methods,
  installment,
}: {
  locale: Locale;
  /** `settings/payments`-ში ჩართული მეთოდები, სერვერიდან */
  methods: PaymentMethod[];
  /** `null` — განვადების პროვაიდერი გამორთულია */
  installment: InstallmentTerms | null;
}) {
  const s = strings(locale);
  const router = useRouter();
  const { lines, ready, clear } = useCart();

  const [cart, setCart] = useState<CartValidation | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [region, setRegion] = useState<RegionId | "">("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [comment, setComment] = useState("");
  const [method, setMethod] = useState<PaymentMethod | "">(methods[0] ?? "");
  const [agreed, setAgreed] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [created, setCreated] = useState(false);

  /*
    ⚠ იდემპოტენტობის გასაღები ერთხელ იბადება და გვერდის სიცოცხლეს
    მიჰყვება. სწორედ ის იცავს ორჯერ დაწკაპუნებისგან: მეორე მოთხოვნა
    იმავე შეკვეთას დააბრუნებს და მარაგს მეორედ არ მოჭრის.
  */
  const idempotencyKey = useRef(
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "",
  );

  useEffect(() => {
    if (!ready || lines.length === 0) return;

    const controller = new AbortController();
    fetch("/api/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ lines }),
    })
      .then((res) => (res.ok ? (res.json() as Promise<CartValidation>) : Promise.reject(res)))
      .then(setCart)
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setFormError(s.checkout.errorGeneric);
      });

    return () => controller.abort();
  }, [lines, ready, s.checkout.errorGeneric]);

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = s.lead.name;
    if (phone.replace(/\D/g, "").length < 9) next.phone = s.lead.invalidPhone;
    if (!region) next.region = s.checkout.regionPlaceholder;
    if (!city.trim()) next.city = s.checkout.city;
    if (!address.trim()) next.address = s.checkout.address;
    if (!agreed) next.consent = s.checkout.consentRequired;

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;

    setFormError("");
    if (!validate()) return;
    if (!method) {
      setFormError(s.checkout.errorNoMethod);
      return;
    }

    /*
      ⚠ ნაგულისხმევად პირველი მეთოდი ირჩევა, ჯამი კი მოგვიანებით ჩნდება —
      ანუ განვადება შეიძლება არჩეული დარჩეს მაშინაც, როცა თანხა ზღვრებს
      გარეთაა. სერვერი ასეთ შეკვეთას შექმნიდა და ბმულის გარეშე დატოვებდა.
    */
    if (method === "installment" && installmentBlock) {
      setFormError(installmentBlock);
      return;
    }

    setSending(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          lines,
          paymentMethod: method,
          termsAccepted: true,
          customer: { name, phone, email, locale },
          delivery: { region, city, address, comment },
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.status === 409) {
        /*
          ორი სხვადასხვა კონფლიქტი: კალათა შეიცვალა (პასუხში `validation`
          მოდის) ან მეთოდი გამოირთო. მომხმარებელს სხვადასხვა რამ უნდა
          ეთქვას — „სცადეთ ხელახლა" პირველ შემთხვევაში აზრს კარგავს,
          სანამ არ ნახავს, რა შეიცვალა.
        */
        if (data?.validation) {
          setCart(data.validation as CartValidation);
          setFormError(s.checkout.errorCartChanged);
        } else {
          setFormError(s.checkout.errorNoMethod);
        }
        return;
      }

      if (!res.ok || !data?.orderId) {
        setFormError(s.checkout.errorGeneric);
        return;
      }

      /*
        ⚠ კალათა იცლება შეკვეთის შექმნისთანავე და არა გადახდის შემდეგ:
        შეკვეთა უკვე ბაზაშია და მარაგიც დარეზერვებულია. თუ არ გავასუფთავებთ,
        ბანკიდან დაბრუნებული მომხმარებელი იმავე ნივთებს მეორედ შეუკვეთავდა.
      */
      clear();

      if (typeof data.redirectUrl === "string" && data.redirectUrl) {
        setCreated(true);
        /*
          ⚠ `assign()` და არა `location.href = …`: შედეგი იდენტურია, მაგრამ
          `href`-ზე მინიჭება კომპონენტის გარეთ არსებული მნიშვნელობის
          შეცვლაა და `react-hooks/immutability` მას სამართლიანად კრძალავს.
        */
        window.location.assign(data.redirectUrl);
        return;
      }

      // გადახდა არ სჭირდება ან ვერ დაიწყო — ორივე შემთხვევაში შეკვეთა არსებობს
      router.push(`/${locale}/orders/${data.publicToken}`);
    } catch {
      setFormError(s.checkout.errorGeneric);
    } finally {
      setSending(false);
    }
  }

  if (created) {
    return (
      <Shell title={s.checkout.title}>
        <p className="text-base text-muted">{s.checkout.redirecting}</p>
      </Shell>
    );
  }

  /*
    ⚠ ეს შემოწმება ჰიდრატაციაზე ადრეა განზრახ. ჩართული მეთოდები სერვერზე
    უკვე ვიცით, ანუ შეტყობინება პირველსავე დახატვაში ჩანს — კალათის
    ლოდინს არ სჭირდება და ციმციმიც არ ჩნდება.

    ეს `settings/payments`-ის ნაგულისხმევი მდგომარეობაა: ცოცხალ საიტზე
    სწორედ ეს დახვდება, სანამ პანელში არხს შეგნებულად არ ჩართავენ.
  */
  if (methods.length === 0) {
    return (
      <Shell title={s.checkout.title}>
        <p className="rounded-md border border-border bg-surface p-6 text-base text-muted">
          {s.checkout.errorNoMethod}
        </p>
        <Link
          href={`/${locale}/cart`}
          className="mt-4 inline-block text-sm text-muted hover:text-accent"
        >
          {s.cart.title}
        </Link>
      </Shell>
    );
  }

  if (!ready) {
    return (
      <Shell title={s.checkout.title}>
        <p className="text-base text-muted">{s.common.loading}</p>
      </Shell>
    );
  }

  if (lines.length === 0) {
    return (
      <Shell title={s.checkout.title}>
        <div className="rounded-md border border-border bg-surface p-8 text-center">
          <p className="text-lg font-medium text-ink">{s.checkout.emptyCart}</p>
          <Link
            href={`/${locale}/catalog`}
            className="mt-5 inline-block rounded-md bg-accent px-6 py-3 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
          >
            {s.cart.emptyCta}
          </Link>
        </div>
      </Shell>
    );
  }

  /*
    ⚠ თვიური თანხა = ჯამი ÷ **მაქსიმალური** ვადა. „დან" სწორედ ამას ნიშნავს:
    ყველაზე დაბალი შენატანი ყველაზე გრძელ ვადაზე მოდის.

    ⚠ განაკვეთი გამოთვლაში არ მონაწილეობს და ეს განზრახაა — ის ჩვენთვის
    უცნობია და ბანკი მას განაცხადზე ითვლის. ციფრს ყოველთვის ახლავს
    `installmentApprox` დათქმა.
  */
  const subtotal = cart?.subtotal ?? 0;
  const monthly =
    installment && installment.monthsTo > 0 && subtotal > 0
      ? Math.ceil(subtotal / installment.monthsTo)
      : null;

  /*
    განვადება ხელმისაწვდომია თუ არა ამ თანხაზე. სერვერზე იგივე შემოწმებაა
    (`credoProvider.supports`) — აქ იმისთვისაა, რომ მყიდველმა მიზეზი
    ადგილზე დაინახოს და არა შეკვეთის შექმნის შემდეგ.
  */
  const installmentBlock =
    installment && subtotal > 0
      ? installment.minAmount > 0 && subtotal < installment.minAmount
        ? s.checkout.installmentBelowMin.replace(
            "{amount}",
            formatPrice(installment.minAmount, locale),
          )
        : installment.maxAmount > 0 && subtotal > installment.maxAmount
          ? s.checkout.installmentAboveMax.replace(
              "{amount}",
              formatPrice(installment.maxAmount, locale),
            )
          : ""
      : "";

  const methodLabel: Record<PaymentMethod, string> = {
    installment: s.checkout.methodInstallment,
    card: s.checkout.methodCard,
    cash_on_delivery: s.checkout.methodCash,
  };

  return (
    <Shell title={s.checkout.title}>
      <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Section title={s.checkout.contactTitle}>
            <Field label={s.checkout.name} error={errors.name} htmlFor="co-name">
              <input
                id="co-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={s.checkout.namePlaceholder}
                autoComplete="name"
                className={inputClass(errors.name)}
              />
            </Field>

            <Field label={s.checkout.phone} error={errors.phone} htmlFor="co-phone">
              <input
                id="co-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={s.checkout.phonePlaceholder}
                autoComplete="tel"
                className={inputClass(errors.phone)}
              />
            </Field>

            <Field label={`${s.checkout.email} (${s.checkout.emailOptional})`} htmlFor="co-email">
              <input
                id="co-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className={inputClass()}
              />
            </Field>
          </Section>

          <Section title={s.checkout.deliveryTitle}>
            <Field label={s.checkout.region} error={errors.region} htmlFor="co-region">
              <select
                id="co-region"
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionId | "")}
                className={inputClass(errors.region)}
              >
                {/*
                  ⚠ ცარიელი მნიშვნელობა სიის ნაწილია და არა ხარვეზი:
                  `RegionId | ""` ზუსტად ამ მდგომარეობას აღწერს ტიპშიც.
                */}
                <option value="">{s.checkout.regionPlaceholder}</option>
                {REGION_IDS.map((id) => (
                  <option key={id} value={id}>
                    {t(REGION_NAMES[id], locale)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={s.checkout.city} error={errors.city} htmlFor="co-city">
              <input
                id="co-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={s.checkout.cityPlaceholder}
                className={inputClass(errors.city)}
              />
            </Field>

            <Field label={s.checkout.address} error={errors.address} htmlFor="co-address">
              <input
                id="co-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={s.checkout.addressPlaceholder}
                autoComplete="street-address"
                className={inputClass(errors.address)}
              />
            </Field>

            <Field label={s.checkout.comment} htmlFor="co-comment">
              <textarea
                id="co-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={s.checkout.commentPlaceholder}
                rows={3}
                className={inputClass()}
              />
            </Field>
          </Section>

          <Section title={s.checkout.paymentTitle}>
            <div className="space-y-2">
              {methods.map((m) => {
                const blocked = m === "installment" ? installmentBlock : "";

                return (
                  <label
                    key={m}
                    className={`flex gap-3 rounded-md border p-3 transition-colors ${
                      blocked
                        ? "cursor-not-allowed border-border opacity-60"
                        : method === m
                          ? "cursor-pointer border-accent bg-accent-soft"
                          : "cursor-pointer border-border hover:border-accent"
                    }`}
                  >
                    <input
                      type="radio"
                      name="method"
                      value={m}
                      checked={method === m}
                      disabled={Boolean(blocked)}
                      onChange={() => setMethod(m)}
                      className="mt-1 h-4 w-4 shrink-0 accent-accent"
                    />

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-base text-ink">{methodLabel[m]}</span>
                        {m === "installment" && <CredoBadge label={s.checkout.installmentBank} />}
                      </span>

                      {m === "installment" && !blocked && monthly !== null && (
                        <span className="mt-1 block text-sm font-medium text-accent">
                          {s.checkout.installmentMonthly.replace(
                            "{amount}",
                            formatPrice(monthly, locale),
                          )}
                          {installment && (
                            <span className="text-muted">
                              {" · "}
                              {s.checkout.installmentTerm
                                .replace("{from}", String(installment.monthsFrom))
                                .replace("{to}", String(installment.monthsTo))}
                            </span>
                          )}
                        </span>
                      )}

                      {blocked && <span className="mt-1 block text-sm text-muted">{blocked}</span>}
                    </span>
                  </label>
                );
              })}
            </div>

            {method === "installment" && (
              <div className="mt-3 space-y-1.5 rounded-md bg-surface-alt p-3">
                <p className="text-sm text-muted">{s.checkout.installmentNote}</p>
                {/*
                  ⚠ ეს დათქმა სავალდებულოა. თვიური თანხა უბრალო გაყოფითაა
                  (ჯამი ÷ მაქსიმალური ვადა) — განაკვეთი, დაზღვევა და
                  საკომისიოები ჩვენთვის უცნობია. მისი დათქმის გარეშე ჩვენება
                  საკრედიტო პირობის დაპირება იქნებოდა.
                */}
                {monthly !== null && (
                  <p className="text-sm text-muted">{s.checkout.installmentApprox}</p>
                )}
              </div>
            )}
          </Section>
        </div>

        <aside className="h-fit space-y-4 rounded-md border border-border bg-surface p-5">
          <h2 className="text-base font-medium text-ink">{s.checkout.summaryTitle}</h2>

          <ul className="space-y-2">
            {(cart?.lines ?? []).map((line) => (
              <li key={line.productId} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 text-body">
                  {t(line.title, locale)}
                  <span className="text-muted"> × {line.qty}</span>
                </span>
                <span className="shrink-0 text-ink">{formatPrice(line.lineTotal, locale)}</span>
              </li>
            ))}
          </ul>

          <div className="border-t border-border pt-3">
            <div className="flex justify-between text-base">
              <span className="text-body">{s.checkout.subtotal}</span>
              <span className="font-semibold text-ink">
                {formatPrice(cart?.subtotal ?? 0, locale)}
              </span>
            </div>
            {/*
              ⚠ მიწოდება ჯამში არ შედის. ეს ჩვენი გამოქვეყნებული პირობაა
              (`content/legal.ts`): რეგიონზე ღირებულებას ოპერატორი
              ათანხმებს შეკვეთის დადასტურებამდე.
            */}
            <p className="mt-1.5 text-sm text-muted">{s.checkout.deliveryPending}</p>
          </div>

          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded p-1.5 text-sm ${
              errors.consent ? "bg-danger-soft" : ""
            }`}
          >
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (e.target.checked) setErrors((p) => ({ ...p, consent: undefined }));
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
            />
            <span className="text-body">
              {s.checkout.consent}{" "}
              <Link
                href={`/${locale}/terms`}
                target="_blank"
                className="text-accent underline underline-offset-2"
              >
                {s.checkout.consentLink}
              </Link>
            </span>
          </label>

          {formError && (
            <p role="alert" className="rounded-md bg-danger-soft p-3 text-sm text-danger">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={sending}
            className="w-full rounded-md bg-accent px-6 py-3.5 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {sending ? s.checkout.submitting : s.checkout.submit}
          </button>

          <Link
            href={`/${locale}/cart`}
            className="flex items-center justify-center gap-1.5 text-sm text-muted transition-colors hover:text-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            {s.cart.title}
          </Link>
        </aside>
      </form>
    </Shell>
  );
}

/**
 * პარტნიორი ბანკის ბეიჯი.
 *
 * ⚠ ოფიციალური ლოგო განზრახ **არ არის ჩასმული**. ბანკის სასაქონლო ნიშნის
 * გამოყენება ნებართვას საჭიროებს, მისი ჩამოტვირთვა სხვისი საიტიდან კი
 * არც სამართლებრივად და არც ტექნიკურად სწორი არ არის (CSP გარე სურათებს
 * ისედაც ბლოკავს).
 *
 * როცა თინათინისგან ოფიციალურ ფაილს მიიღებ: ჩააგდე `public/banks/credo.svg`
 * და ქვემოთ სტრიქონი ჩაანაცვლე `<Image>`-ით — დანარჩენი კოდი არ იცვლება.
 */
function CredoBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-surface px-2 py-0.5 text-xs font-semibold tracking-wide text-ink">
      <ShieldCheck className="h-3.5 w-3.5 text-success" />
      {label}
    </span>
  );
}

function inputClass(error?: string): string {
  return `w-full rounded-md border bg-surface px-3 py-2.5 text-base text-ink outline-none transition-colors focus:border-accent ${
    error ? "border-danger" : "border-border"
  }`;
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-display mb-5 text-2xl text-ink lg:text-3xl">{title}</h1>
      {children}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-border bg-surface p-5">
      <h2 className="mb-4 text-base font-medium text-ink">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
