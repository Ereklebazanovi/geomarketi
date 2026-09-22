"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  ImageOff,
  MapPin,
  User,
  type LucideIcon,
} from "lucide-react";
import { REGION_NAMES } from "@/content/regions";
import CredoLogo from "@/components/payments/CredoLogo";
import { useCart } from "@/lib/cart-context";
import Image from "next/image";
import { formatPrice, t } from "@/lib/i18n";
import { deliveryPaidSeparately, quoteDelivery } from "@/lib/delivery";
import { formatGeorgianPhone, isValidGeorgianMobile } from "@/lib/phone";
import { strings } from "@/lib/ui-strings";
import {
  REGION_IDS,
  type CartValidation,
  type InstallmentTerms,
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

/**
 * სათაურის გვერდით მდგარი ნიშნული განვადების რეჟიმში.
 *
 * ⚠ ცალკე კომპონენტია, რადგან **ორ ადგილას ხატება**: ლოდინის ეკრანზეც
 * და სრულ ფორმაზეც. მისი ასლი იმას ნიშნავდა, რომ ჰიდრატაციის შემდეგ
 * სათაური შეიცვლებოდა და გვერდი ხტუნავდა.
 */
function InstallmentBadge({ term, bank }: { term: string; bank: string }) {
  return (
    <span className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5">
      {/*
        ⚠ ლოგო ბანკის სახელს ცვლის და არ ემატება — იგივე წესი, რაც
        გადახდის მეთოდების სიაშია. `alt` ეკრანის წამკითხველისთვის
        ერთადერთი წყაროა.
      */}
      <CredoLogo height={14} alt={bank} />
      {term && (
        <>
          <span aria-hidden className="text-border-strong">
            ·
          </span>
          <span className="text-xs font-medium text-body">{term}</span>
        </>
      )}
    </span>
  );
}

export default function CheckoutClient({
  locale,
  methods,
  installment,
  directProductId,
  preselect,
}: {
  locale: Locale;
  /** `settings/payments`-ში ჩართული მეთოდები, სერვერიდან */
  methods: PaymentMethod[];
  /** `null` — განვადების პროვაიდერი გამორთულია */
  installment: InstallmentTerms | null;
  /**
   * პირდაპირი ყიდვა პროდუქტის გვერდიდან (`?buy=`); ცარიელი — ჩვეულებრივი
   * კალათა.
   *
   * ⚠ ამ რეჟიმში კალათა **საერთოდ არ მონაწილეობს**: არც შეკვეთაში ხვდება,
   * არც სწორდება და არც სუფთავდება. ვინც ორ ნივთს კალათაში შეინახა და
   * მესამე პირდაპირ იყიდა, თავის ორ ნივთს უცვლელად დახვდება.
   */
  directProductId: string;
  /** „განვადებით ყიდვა" ღილაკიდან; ცარიელი — ნაგულისხმევი რჩება */
  preselect: PaymentMethod | "";
}) {
  const s = strings(locale);
  const router = useRouter();
  const { lines: cartLines, ready, clear, applyValidation } = useCart();

  const direct = directProductId !== "";

  /*
    ⚠ `useMemo` აუცილებელია და არა მოხერხებულობა: `lines` ვალიდაციის
    ეფექტის დამოკიდებულებაა და ყოველ რენდერზე ახალი მასივი უსასრულო
    მოთხოვნებს გამოიწვევდა.
  */
  const lines = useMemo(
    () => (direct ? [{ productId: directProductId, qty: 1 }] : cartLines),
    [direct, directProductId, cartLines],
  );

  /*
    ⚠ ვადა აქ ითვლება — **ადრეული return-ების ზემოთ**. ის ლოდინის
    ეკრანსაც სჭირდება, ქვემოთ გამოცხადებული `const` კი მანამდე
    ხელმისაწვდომი არ არის (TDZ) და ReferenceError-ს აგდებდა.
  */
  const installmentTerm = installment
    ? s.checkout.installmentTerm
        .replace("{from}", String(installment.monthsFrom))
        .replace("{to}", String(installment.monthsTo))
    : "";

  const [cart, setCart] = useState<CartValidation | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [region, setRegion] = useState<RegionId | "">("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [comment, setComment] = useState("");
  /*
    ⚠ არჩევანს **სერვერი** განსაზღვრავს (`app/[locale]/checkout/page.tsx`):
    ან მისამართის პარამეტრი („განვადებით ყიდვა"), ან კურიერთან გადახდა
    როგორც ნაგულისხმევი. ორივე უკვე გადამოწმებულია ჩართულობაზე.

    ⚠ `methods[0]` მხოლოდ უკიდურესი გამოსავალია — მაშინ, როცა კურიერთან
    გადახდაც გამორთულია. მასზე დაყრდნობა ნაგულისხმევად სწორედ ის
    ქცევა იყო, რომელიც 2026-09-22-ს გასწორდა: სია განვადებით იწყება და
    ადამიანი საკრედიტო განაცხადის გზაზე თავისით აღმოჩნდებოდა.
  */
  const [method, setMethod] = useState<PaymentMethod | "">(preselect || methods[0] || "");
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

  /*
    ── „უკან" იმ ადგილას, საიდანაც ადამიანი მოვიდა ──

    ⚠ ფორმის ბოლოს „← კალათა" იდგა **ორივე გზაზე** და პირდაპირ ყიდვაზე
    ეს ტყუილი იყო: მყიდველი კალათაში არასოდეს შესულა, ღილაკი კი მას
    ცარიელ კალათაში აგდებდა — თითქოს არჩეული ნივთი დაკარგა (2026-09-22).

    ⚠ პროდუქტის დოკუმენტის იდენტიფიკატორი **არის** slug
    (`components/admin/ProductForm.tsx` → `setDoc(doc(db, "products", slug))`),
    ანუ ბმული ვალიდაციის ლოდინის გარეშე აიგება — „უკან" პირველივე
    დახატვაში მუშაობს. სერვერის დაბრუნებულ slug-ს მაინც უპირატესობა
    აქვს: თუ ოდესმე ეს წესი შეიცვლება, ბმული მაშინაც სწორი დარჩება.
  */
  const backHref = direct
    ? `/${locale}/products/${cart?.lines[0]?.slug || directProductId}`
    : `/${locale}/cart`;

  const backLabel = direct ? s.checkout.backToProduct : s.cart.title;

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
      .then((result) => {
        setCart(result);

        /*
          ⚠ **შეკვეთის გაფორმებამდე და არა მის შემდეგ.** `/api/orders`-ს
          `lines` მიდის localStorage-იდან — ანუ ისიც, რაც სერვერმა უკვე
          ამოაგდო. ასეთ კალათას შექმნა 409-ით უარყოფს
          (`isCartUnchanged`), მყიდველი კი „კალათა შეიცვალა"-ს ხედავს
          ისე, რომ ეკრანზე არაფერი შეცვლილა — და ყოველი ხელახალი მცდელობა
          ზუსტად იმავე შედეგს იძლევა. ჩარჩენილი ხაზი აქვე უნდა მოიხსნას.

          ⚠ პირდაპირ ყიდვაზე ეს **არ ეხება**: შემოწმებული ხაზი კალათიდან
          არ მოსულა და მისი პასუხით კალათის გასწორება სხვისი ნივთების
          წაშლა იქნებოდა.
        */
        if (!direct) applyValidation(result);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setFormError(s.checkout.errorGeneric);
      });

    return () => controller.abort();
  }, [lines, ready, direct, applyValidation, s.checkout.errorGeneric]);

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = s.lead.name;
    /*
      ⚠ იგივე ფუნქცია, რასაც სერვერი იყენებს (`lib/phone.ts`). ადრე აქ
      „მინიმუმ 9 ციფრი" ედო — ანუ 12 ციფრიც გადიოდა და ქალაქის ნომერიც,
      რომელზეც არც კურიერი დარეკავს და არც ბანკის SMS მივა.
    */
    if (!isValidGeorgianMobile(phone)) next.phone = s.checkout.phoneInvalid;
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
          const validation = data.validation as CartValidation;
          setCart(validation);

          /*
            ⚠ პასუხის გამოყენება **სავალდებულოა და არა სასურველი**: თუ
            კალათა უცვლელი დარჩა, მეორე მცდელობა იმავე 409-ს მიიღებს,
            მესამეც და ასე უსასრულოდ. სწორედ ამიტომ ხდება აქ იგივე, რაც
            კალათის გვერდზე — ამოვარდნილი ხაზი ქრება და შემდეგი
            დაწკაპუნება უკვე ნამდვილ შეკვეთას ქმნის.
          */
          if (!direct) applyValidation(validation);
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

        ⚠ პირდაპირ ყიდვაზე კალათა **ხელუხლებელი რჩება**: შეკვეთაში მისი
        ნივთები არ მონაწილეობდა და მათი წაშლა მყიდველის შენახულ არჩევანს
        გაანადგურებდა.
      */
      if (!direct) clear();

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
        {/* იგივე წესი: „უკან" იმ ადგილას, საიდანაც ადამიანი მოვიდა */}
        <Link href={backHref} className="mt-4 inline-block text-sm text-muted hover:text-accent">
          {backLabel}
        </Link>
      </Shell>
    );
  }

  /*
    ⚠ სათაური ლოდინის ეკრანზეც ადაპტურია.

    კალათა localStorage-შია, ანუ პირველი დახატვა ყოველთვის ეს ეკრანია.
    თუ აქ ჩვეულებრივი სათაური ეწერა, „განვადებით ყიდვაზე" მისული
    ადამიანი ჯერ „შეკვეთის გაფორმებას" დაინახავდა და ჰიდრატაციის
    შემდეგ სათაური თვალწინ შეეცვლებოდა — ზუსტად ის ციმციმი, რომელსაც
    ნიშნული ვერ ამართლებს.

    ⚠ აქ `installmentBlock` განზრახ არ მოწმდება: ჯამი ჯერ უცნობია
    (`subtotal === 0`), ანუ ის ისედაც ცარიელია. მეთოდი კი უკვე
    სერვერზე გადამოწმებულია.
  */
  if (!ready) {
    const pending = method === "installment";

    return (
      <Shell
        title={pending ? s.checkout.installmentTitle : s.checkout.title}
        badge={
          pending ? (
            <InstallmentBadge term={installmentTerm} bank={s.checkout.installmentBank} />
          ) : null
        }
      >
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

  const subtotal = cart?.subtotal ?? 0;

  /*
    ⚠ **იგივე ფუნქცია, რასაც სერვერი იძახებს** (`lib/delivery.ts`).
    ეკრანზე ნაჩვენები ციფრი და ბაზაში ჩაწერილი ერთი და იგივე უნდა იყოს,
    თორემ მყიდველი „უფასოს" ნახავდა და ანგარიშფაქტურაში 5 ₾ დახვდებოდა.

    ⚠ რეგიონის არჩევისთანავე ითვლება — ანუ ჯამი ცოცხლად იცვლება და
    მყიდველი საბოლოო თანხას შეკვეთამდე ხედავს.
  */
  /*
    ⚠ `hasBulky` სერვერიდან მოდის (`CartValidation`) და ბრაუზერში არ
    ითვლება: ნიშანი კატეგორიის დოკუმენტშია, კალათა კი მხოლოდ
    `productId`-ს ინახავს. სანამ პასუხი არ მოსულა, `false` სწორი
    ნაგულისხმევია — ციფრი ისედაც ჯერ არ ჩანს.
  */
  const deliveryQuote = quoteDelivery(region, subtotal, cart?.hasBulky === true);
  const total = subtotal + deliveryQuote.fee;

  /* განვადებაზე მიწოდება ბანკის გარეთ რჩება — ეს ცხადად უნდა ეწეროს */
  const courierPays = deliveryPaidSeparately(method, deliveryQuote);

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

  /*
    ── ადაპტური ეკრანი ──

    ⚠ პირობა `method`-ის **მდგომარეობაზეა** და არა მისამართის
    პარამეტრზე: რადიოთი „კურიერთან გადახდაზე" გადართვისას სათაურიც,
    მინიშნებაც და ღილაკიც იმავე წამს ბრუნდება ჩვეულებრივზე. თუ
    `?method=installment`-ს დავეყრდნობოდით, ეკრანი განვადებაზე
    დარჩებოდა მაშინაც, როცა ადამიანმა უკვე სხვა მეთოდი აირჩია — და
    ღილაკი „განვადების გაფორმება" კურიერის შეკვეთას შექმნიდა.

    ⚠ `installmentBlock` აქაც ითვლება: თუ თანხა ზღვრებს გარეთაა, მეთოდი
    დაბლოკილია და ეკრანმაც არ უნდა დაჰპირდეს განვადებას.
  */
  const installmentMode = method === "installment" && !installmentBlock;

  return (
    <Shell
      title={installmentMode ? s.checkout.installmentTitle : s.checkout.title}
      badge={
        installmentMode ? (
          <InstallmentBadge term={installmentTerm} bank={s.checkout.installmentBank} />
        ) : null
      }
      steps={
        <Steps
          /*
            ⚠ პირველი ნაბიჯი ზოლში **გავლილად** ითვლება. პირდაპირ ყიდვაზე
            „კალათა ✓" იმას ამბობდა, რომ კალათა გაიარა — და ადამიანს
            აფიქრებინებდა, რომ ნივთი სადღაც კალათაში დევს. სინამდვილეში
            მან ნივთი აირჩია და პირდაპირ აქ მოვიდა.
          */
          cart={direct ? s.checkout.stepProduct : s.checkout.stepCart}
          details={s.checkout.stepDetails}
          payment={s.checkout.stepPayment}
        />
      }
    >
      {/*
        ⚠ გაფრთხილება **ბანკში გადასვლამდე** და არა მის შემდეგ.

        კრედოს გვერდზე ადამიანს პირადი ნომერი და BOG/TBC-ით
        იდენტიფიკაცია ხვდება. ვინც ამას არ ელოდა, სწორედ იქ ტოვებს
        პროცესს — და ჩვენთან შეკვეთა უკვე შექმნილია და მარაგსაც იჭერს.
        ერთი წინადადება აქ იაფია, მიტოვებული განაცხადი — არა.
      */}
      {installmentMode && (
        <p className="mb-5 rounded-md border border-border bg-surface-alt px-3 py-2.5 text-sm text-body">
          {s.checkout.installmentHint}
        </p>
      )}

      {/*
        ⚠ დათქმა მხოლოდ მაშინ, როცა კალათაში **სხვა ნივთებიც დევს**.
        პირდაპირ ყიდვაზე შეკვეთაში ერთი ნივთია და ცარიელ კალათაზე ამის
        ხსენება უაზრო ხმაური იქნებოდა — მაგრამ თუ ადამიანს ორი ნივთი
        შენახული აქვს, მას უნდა ესმოდეს, რატომ არ არიან ისინი ჯამში.
      */}
      {direct && cartLines.length > 0 && (
        <p className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-border bg-surface-alt px-3 py-2.5 text-sm text-body">
          <span>{s.checkout.directNotice}</span>
          <Link
            href={`/${locale}/cart`}
            className="font-medium text-accent underline-offset-4 hover:underline"
          >
            {s.checkout.directCartLink.replace(
              "{n}",
              String(cartLines.reduce((sum, l) => sum + l.qty, 0)),
            )}
          </Link>
        </p>
      )}

      {/*
        ⚠ `items-start` sticky-სთვისაა: grid-ში ელემენტი ნაგულისხმევად
        მთელ სიმაღლეზე იჭიმება და `sticky` ასეთ ბლოკზე არაფერს აკეთებს.
      */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]"
      >
        <div className="space-y-6">
          <Section title={s.checkout.contactTitle} icon={User}>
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

            {/*
              ⚠ ველი თავად ინარჩუნებს ფორმატს და არა ვალიდაცია ბოლოს:
              `formatGeorgianPhone` ყოველ ასოზე ასწორებს ნაკრებს, ჭრის
              ზედმეტ ციფრს და აშორებს `+995`-ს, თუ ვინმემ ჩააკოპირა.
              ანუ არასწორი ფორმატის აკრეფა ფიზიკურად შეუძლებელია —
              შეცდომა მხოლოდ თვითონ ციფრში შეიძლება დარჩეს.

              ⚠ `+995` ცალკე, ჩაკეტილ ზოლშია და არა ველში: ასე მყიდველი
              მას ვერც წაშლის და ვერც გააორმაგებს.
            */}
            <Field
              label={s.checkout.phone}
              error={errors.phone}
              hint={s.checkout.phoneHint}
              htmlFor="co-phone"
            >
              <div
                className={`flex items-center overflow-hidden rounded-md border bg-surface transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 ${
                  errors.phone ? "border-danger" : "border-border"
                }`}
              >
                <span className="select-none border-r border-border bg-surface-alt px-3 py-2.5 text-base text-muted">
                  +995
                </span>
                <input
                  id="co-phone"
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(formatGeorgianPhone(e.target.value))}
                  placeholder={s.checkout.phonePlaceholder}
                  autoComplete="tel-national"
                  className="w-full bg-transparent px-3 py-2.5 text-base text-ink outline-none"
                />
              </div>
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

          <Section title={s.checkout.deliveryTitle} icon={MapPin}>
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

          <Section title={s.checkout.paymentTitle} icon={CreditCard}>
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
                      {/*
                        ⚠ ლოგო ბანკის სახელს ცვლის და არ ემატება: „განვადება
                        · კრედო ბანკი [ლოგო]" ერთსა და იმავეს სამჯერ იტყოდა.
                        `alt` სწორედ ამიტომ ატარებს სახელს — ეკრანის
                        წამკითხველისთვის ტექსტი აქ ერთადერთი წყაროა.
                      */}
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-base text-ink">{methodLabel[m]}</span>
                        {m === "installment" && (
                          <CredoLogo height={18} alt={s.checkout.installmentBank} />
                        )}
                      </span>

                      {/*
                        ⚠ **თვიური თანხა აქ აღარ იწერება (2026-09-17).**

                        ის უბრალო გაყოფით ითვლებოდა — ჯამი ÷ მაქსიმალური
                        ვადა, პროცენტის, დაზღვევისა და საკომისიოს გარეშე.
                        კრედოს რეალური განაკვეთი კი ნულოვანი მხოლოდ
                        მოკლე ვადაზეა, ანუ ეკრანზე ეწერა ციფრი, რომელსაც
                        ბანკის გრაფიკი ვერასოდეს დაემთხვეოდა. ქვემოთ
                        მიწერილი დათქმა ამას ვერ ასწორებდა: მყიდველი
                        ციფრს იმახსოვრებს და არა წვრილ შრიფტს.

                        რჩება ის, რაც **ნამდვილად ვიცით** — ვადის დიაპაზონი.
                      */}
                      {m === "installment" && !blocked && installment && (
                        <span className="mt-1 block text-sm text-muted">
                          {s.checkout.installmentTerm
                            .replace("{from}", String(installment.monthsFrom))
                            .replace("{to}", String(installment.monthsTo))}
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
                <p className="text-sm text-muted">{s.checkout.installmentSchedule}</p>
                {/*
                  ⚠ მიწოდება ბანკს **არასოდეს** მიაქვს: თანხა
                  გადამისამართებამდე ფიქსირდება და შემდეგ მისი შეცვლა
                  შეუძლებელია (`lib/start-payment.ts`). ამიტომ მყიდველმა
                  ეს ბანკში გადასვლამდე უნდა იცოდეს — თორემ კურიერთან
                  გადასახდელი თანხა მოულოდნელობა იქნება.
                */}
                {courierPays && (
                  <p className="text-sm text-muted">{s.checkout.deliveryCourierNote}</p>
                )}
              </div>
            )}
          </Section>
        </div>

        {/*
          ⚠ `lg:sticky lg:top-24` — გრძელ ფორმაზე ჯამი და „შეკვეთის
          დადასტურება" ეკრანიდან არ უნდა გავიდეს. 24 (6rem) ნავიგაციის
          სიმაღლეზეა აღებული, რომ ბლოკი მის ქვეშ არ შეცურდეს.
        */}
        <aside className="h-fit space-y-4 rounded-lg border border-border bg-surface p-5 shadow-card lg:sticky lg:top-24">
          <h2 className="text-base font-medium text-ink">{s.checkout.summaryTitle}</h2>

          {/*
            ⚠ ფოტო და სრული დასახელება, და არა მხოლოდ ტექსტის ხაზი.

            გადახდამდე ბოლო ეკრანია — მყიდველმა თვალით უნდა დაადასტუროს,
            რომ სწორედ ის ნივთი ყიდულობს. სათაური არ იჭრება იმავე
            მიზეზით, რაც კალათაზე: საჩუქრის პირობა სათაურშივე წერია.
          */}
          <ul className="space-y-3">
            {(cart?.lines ?? []).map((line) => (
              <li key={line.productId} className="flex gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-surface-alt">
                  {line.imageUrl ? (
                    <Image
                      src={line.imageUrl}
                      alt=""
                      fill
                      sizes="48px"
                      className="object-contain p-0.5"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-muted">
                      <ImageOff className="h-4 w-4" />
                    </span>
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-xs leading-snug text-body">
                    {t(line.title, locale)}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {line.qty} × {formatPrice(line.unitPrice, locale)}
                  </span>
                </span>

                <span className="shrink-0 text-xs font-semibold text-ink">
                  {formatPrice(line.lineTotal, locale)}
                </span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-muted">{s.checkout.subtotal}</span>
              <span className="text-body">{formatPrice(subtotal, locale)}</span>
            </div>

            {/*
              ⚠ მიწოდების ხაზი ყოველთვის ჩანს, სამივე მდგომარეობაში:
              „უფასო", კონკრეტული თანხა და „დასაზუსტებელი". ადრე აქ
              მხოლოდ დათქმის ტექსტი ეწერა და მყიდველი ვერ იგებდა,
              თბილისში მიწოდება უფასო ჰქონდა თუ არა.
            */}
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-muted">{s.checkout.deliveryFee}</span>
              {/*
                ⚠ სამის ნაცვლად ოთხი მდგომარეობა (2026-09-22): „უფასო",
                ციფრი, „{amount}-დან" და „დასაზუსტებელი".

                მესამე იმიტომ დაემატა, რომ რეგიონის არჩევისას ეკრანი
                მხოლოდ „დასაზუსტებელს" წერდა — 399-ლარიან ტელეფონზეც.
                მყიდველი ჯამს ვერ ხედავდა და გვერდს ტოვებდა.

                ⚠ ციფრი `text-body`-ითაა და არა `text-muted`: ის ნამდვილი
                მინიშნებაა და არა გამქრალი ადგილის შემვსები. თანხა ჯამში
                მაინც არ შედის — ქვემოთ მდგარი დათქმა ამას ამბობს.
              */}
              <span
                className={
                  deliveryQuote.pending && deliveryQuote.from === undefined
                    ? "text-muted"
                    : "text-body"
                }
              >
                {deliveryQuote.pending
                  ? deliveryQuote.from !== undefined
                    ? s.checkout.deliveryFrom.replace(
                        "{amount}",
                        formatPrice(deliveryQuote.from, locale),
                      )
                    : s.checkout.deliveryUnknown
                  : deliveryQuote.fee === 0
                    ? s.checkout.deliveryFree
                    : formatPrice(deliveryQuote.fee, locale)}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
              <span className="text-sm text-muted">{s.checkout.total}</span>
              <span className="text-2xl font-semibold tracking-tight text-ink">
                {formatPrice(total, locale)}
              </span>
            </div>

            {/*
              ⚠ დათქმა მხოლოდ მაშინ, როცა თანხა მართლა უცნობია.
              თბილისზე, სადაც ციფრი უკვე ვიცით, ის მხოლოდ დააეჭვებდა.
            */}
            {deliveryQuote.pending && (
              <p className="text-sm text-muted">{s.checkout.deliveryPending}</p>
            )}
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

          {/*
            ⚠ ღილაკი იმას ამბობს, რაც **მართლა მოხდება**: განვადებაზე ეს
            შეკვეთის დადასტურება კი არა, ბანკში გადასვლაა. „შეკვეთის
            დადასტურება" ადამიანს აფიქრებინებდა, რომ პროცესი მთავრდება —
            სინამდვილეში კი იქიდან კრედოს ფორმა იწყება.

            ⚠ ისარი `aria-hidden`-ია: ეკრანის წამკითხველს „→" არაფერს
            ეუბნება, გადასვლას კი ქვედა ხაზი ხსნის სიტყვებით.
          */}
          <button
            type="submit"
            disabled={sending}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3.5 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {sending
              ? s.checkout.submitting
              : installmentMode
                ? s.checkout.submitInstallment
                : s.checkout.submit}
            {!sending && installmentMode && <ArrowRight aria-hidden className="h-4 w-4" />}
          </button>

          {installmentMode && !sending && (
            <p className="-mt-1 text-center text-xs text-muted">
              {s.checkout.submitInstallmentNote}
            </p>
          )}

          <Link
            href={backHref}
            className="flex items-center justify-center gap-1.5 text-sm text-muted transition-colors hover:text-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        </aside>
      </form>
    </Shell>
  );
}

/*
  ⚠ ფოკუსის რგოლი (`ring`) და არა მხოლოდ კიდის ფერი. მხოლოდ კიდე
  მობილურზე თითქმის არ ჩანდა და ფორმა „გამორთული" ეჩვენებოდა — სწორედ ეს
  აძლევდა მყიდველს შეგრძნებას, რომ ბლანკს ავსებს და არა მაღაზიაში ყიდულობს.
*/
function inputClass(error?: string): string {
  return `w-full rounded-md border bg-surface px-3 py-2.5 text-base text-ink outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/15 ${
    error ? "border-danger" : "border-border"
  }`;
}

function Shell({
  title,
  badge,
  steps,
  children,
}: {
  title: string;
  /**
   * სათაურის გვერდით მდგარი ნიშნული — დღეს მხოლოდ განვადების რეჟიმში.
   *
   * ⚠ სათაურის **გვერდით** და არა ქვეშ: ადამიანმა ერთი შეხედვით უნდა
   * გაიგოს, რომელ გზაზეა. ქვედა ხაზი სქროლის შემდეგ ქრება, სათაური კი
   * ეკრანის პირველივე რამაა.
   */
  badge?: React.ReactNode;
  /** ნაბიჯების ზოლი — მხოლოდ სრულ ფორმაზე, შუალედურ ეკრანებზე არა */
  steps?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="font-display text-2xl text-ink lg:text-3xl">{title}</h1>
        {badge}
      </div>
      {steps}
      {children}
    </div>
  );
}

/**
 * „კალათა → მონაცემები → გადახდა".
 *
 * ⚠ ორივე წინა ნაბიჯი უკვე გავლილია, ამიტომ ისინი მონიშნულია და არა
 * უბრალოდ ნაცრისფერი: მყიდველმა უნდა ნახოს, რომ პროცესის ბოლოსკენაა და
 * არა თავში — გრძელი ფორმა სწორედ ამის გარეშე ჩანს დაუსრულებელი.
 *
 * ⚠ ბოლო ნაბიჯი ჯერ **არ არის** მონიშნული: გადახდა შეკვეთის დადასტურების
 * შემდეგ ხდება და მისი „შესრულებულად" ჩვენება ტყუილი იქნებოდა.
 */
function Steps({ cart, details, payment }: { cart: string; details: string; payment: string }) {
  const items: Array<{ label: string; done: boolean; active: boolean }> = [
    { label: cart, done: true, active: false },
    { label: details, done: false, active: true },
    { label: payment, done: false, active: false },
  ];

  return (
    <ol className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {items.map((item, i) => (
        <li key={item.label} className="flex items-center gap-2">
          {i > 0 && <span className="text-border-strong">→</span>}
          <span
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
              item.active
                ? "bg-accent-soft font-medium text-accent"
                : item.done
                  ? "text-success-strong"
                  : "text-muted"
            }`}
          >
            {item.done && <Check className="h-3 w-3" />}
            {item.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * ფორმის ბლოკი.
 *
 * ⚠ ხატულა დეკორაცია არ არის: სამი თეთრი ბარათი ერთმანეთის ქვეშ,
 * მხოლოდ ტექსტური სათაურებით, ვიზუალურად ერთ გრძელ ბლანკად იკითხებოდა.
 * ხატულა თითოეულს საკუთარ სახეს აძლევს და თვალს სექციებს შორის
 * გადასვლაში ეხმარება.
 */
function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
      <h2 className="mb-4 flex items-center gap-2.5 text-base font-medium text-ink">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
          <Icon className="h-4 w-4" />
        </span>
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  error,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  /**
   * წესი ველის ქვეშ.
   *
   * ⚠ შეცდომის გამოჩენისას ქრება: ორივე ერთად ორ სტრიქონს დებდა
   * ერთმანეთის ქვეშ და მნიშვნელოვანი (შეცდომა) მეორე ხდებოდა.
   */
  hint?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-sm text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
