import "server-only";
import { REGION_NAMES } from "@/content/regions";
import { escapeHtml, formatMoment, sendEmail, type EmailResult } from "@/lib/email";
import { formatPrice, t } from "@/lib/i18n";
import { formatGeorgianPhone, toTelHref } from "@/lib/phone";
import { SITE_URL } from "@/lib/site";
import { strings } from "@/lib/ui-strings";
import type { Locale, Order, PaymentMethod } from "@/types";

/**
 * შეკვეთის დამადასტურებელი წერილები.
 *
 * ორი მიმღები, ორი სხვადასხვა დანიშნულება:
 * - **მყიდველს** — დადასტურება და საჯარო ბმული, რომლითაც სტატუსს ნებისმიერ
 *   დროს ნახავს. კრედოს ინტეგრაციას უკან დაბრუნება არ აქვს, ანუ ეს ბმული
 *   ხშირად ერთადერთი გზაა შეკვეთამდე დასაბრუნებლად
 * - **მენეჯერს** — სამოქმედო ინფორმაცია: ტელეფონი, მისამართი, გადახდის
 *   მეთოდი და ის, რომ მიწოდების ფასი ჯერ შეთანხმებული არ არის
 *
 * ⚠ მყიდველის წერილი **მის ენაზე** იგზავნება. ის საიტზე ენა შეგნებულად
 *   აირჩია; ქართული წერილი რუსულენოვან მყიდველს დადასტურების ნაცვლად
 *   დაბნეულობას მოუტანდა. მენეჯერის წერილი ყოველთვის ქართულია — ის შიდაა.
 *
 * ⚠ არც ერთი ფუნქცია არ აგდებს შეცდომას. შეკვეთა უკვე ბაზაშია და ფოსტის
 *   ჩავარდნამ მყიდველის ნაკადი არ უნდა შეაჩეროს — ჩავარდნა ლოგში რჩება.
 */

type CustomerText = {
  subject: string;
  heading: string;
  /** პირველი აბზაცი — **გადახდის მეთოდის მიხედვით** */
  intro: string;
  itemsLabel: string;
  totalLabel: string;
  paymentLabel: string;
  /** მეთოდის სახელი მყიდველისთვის, მაგ. „განვადება · კრედო ბანკი" */
  paymentName: string;
  /** განვადებაზე: ბანკის ბმულის ბლოკის ახსნა; სხვა მეთოდზე `null` */
  bankNote: string | null;
  /** განვადებაზე: ბმულის ღილაკის წარწერა; სხვა მეთოდზე `null` */
  bankCta: string | null;
  deliveryLabel: string;
  deliveryPending: string;
  trackButton: string;
  footer: string;
};

/**
 * მეთოდზე დამოკიდებული ტექსტი.
 *
 * ⚠ **2026-09-17-მდე სამივე მეთოდს ერთი და იგივე ტექსტი ჰქონდა**:
 * „შეკვეთა მიღებულია. ოპერატორი მალე დაგიკავშირდებათ." განვადებაზე ეს
 * აქტიურად დამაბნეველი იყო — მყიდველი ბანკის ფორმას შუაზე ტოვებდა,
 * წერილი კი ისე კითხულობდა, თითქოს ყველაფერი დასრულებული იყო. სწორედ
 * ასე დაიკარგა პირველი ცოცხალი შეკვეთა (`GM26090001`).
 *
 * ⚠ განვადებაზე ორი რამ სავალდებულოა: (1) ნათლად ეწეროს, რომ **ჯერ არ
 * დამტკიცებულა**, და (2) იყოს ბანკის ბმული — კრედოს ინტეგრაციას უკან
 * დაბრუნება არ აქვს, ანუ წერილი ხშირად ერთადერთი გზაა განაცხადამდე.
 */
type MethodText = Pick<CustomerText, "intro" | "paymentName" | "bankNote" | "bankCta">;

const METHOD_TEXT: Record<Locale, Record<PaymentMethod, (n: string) => MethodText>> = {
  ka: {
    installment: (n) => ({
      intro: `თქვენი შეკვეთის ნომერია ${n}. განვადების განაცხადი კრედო ბანკს გადაეგზავნა — ის ჯერ დამტკიცებული არ არის.`,
      paymentName: "განვადება · კრედო ბანკი",
      bankNote:
        "თუ ბანკის ფორმა ბოლომდე არ შეგივსებიათ, გააგრძელეთ აქედან. დამტკიცების შემდეგ ოპერატორი დაგიკავშირდებათ მიწოდების შესათანხმებლად.",
      bankCta: "განაცხადის გაგრძელება",
    }),
    card: (n) => ({
      intro: `თქვენი შეკვეთის ნომერია ${n}. გადახდის დასრულების შემდეგ ოპერატორი დაგიკავშირდებათ.`,
      paymentName: "ბარათით ონლაინ",
      bankNote: "თუ გადახდა ბოლომდე არ დასრულებულა, გააგრძელეთ აქედან.",
      bankCta: "გადახდის გაგრძელება",
    }),
    cash_on_delivery: (n) => ({
      intro: `თქვენი შეკვეთის ნომერია ${n}. ოპერატორი მალე დაგიკავშირდებათ მიწოდების შესათანხმებლად.`,
      paymentName: "გადახდა კურიერთან",
      bankNote: null,
      bankCta: null,
    }),
  },
  en: {
    installment: (n) => ({
      intro: `Your order number is ${n}. Your instalment application has been sent to Credo Bank — it is not approved yet.`,
      paymentName: "Instalment · Credo Bank",
      bankNote:
        "If you did not finish the bank's form, continue from here. Once it is approved, an operator will contact you to arrange delivery.",
      bankCta: "Continue application",
    }),
    card: (n) => ({
      intro: `Your order number is ${n}. An operator will contact you once the payment is completed.`,
      paymentName: "Card online",
      bankNote: "If the payment was not completed, continue from here.",
      bankCta: "Continue payment",
    }),
    cash_on_delivery: (n) => ({
      intro: `Your order number is ${n}. An operator will contact you shortly to arrange delivery.`,
      paymentName: "Cash on delivery",
      bankNote: null,
      bankCta: null,
    }),
  },
  ru: {
    installment: (n) => ({
      intro: `Номер вашего заказа — ${n}. Заявка на рассрочку отправлена в «Кредо Банк» и пока не одобрена.`,
      paymentName: "Рассрочка · Кредо Банк",
      bankNote:
        "Если вы не заполнили форму банка до конца, продолжите здесь. После одобрения оператор свяжется с вами по доставке.",
      bankCta: "Продолжить заявку",
    }),
    card: (n) => ({
      intro: `Номер вашего заказа — ${n}. После завершения оплаты с вами свяжется оператор.`,
      paymentName: "Картой онлайн",
      bankNote: "Если оплата не была завершена, продолжите здесь.",
      bankCta: "Продолжить оплату",
    }),
    cash_on_delivery: (n) => ({
      intro: `Номер вашего заказа — ${n}. Оператор свяжется с вами в ближайшее время по доставке.`,
      paymentName: "Оплата курьеру",
      bankNote: null,
      bankCta: null,
    }),
  },
};

const CUSTOMER_TEXT: Record<Locale, (n: string, method: PaymentMethod) => CustomerText> = {
  ka: (n, method) => ({
    subject: `შეკვეთა ${n} მიღებულია`,
    heading: "შეკვეთა მიღებულია",
    ...METHOD_TEXT.ka[method](n),
    itemsLabel: "ნივთები",
    totalLabel: "ნივთების ჯამი",
    paymentLabel: "გადახდა",
    deliveryLabel: "მიწოდება",
    deliveryPending: "მიწოდების ღირებულება ჯამში არ შედის და ცალკე დაზუსტდება.",
    trackButton: "შეკვეთის ნახვა",
    footer: "ეს წერილი ავტომატურად გაიგზავნა. კითხვის შემთხვევაში გვიპასუხეთ.",
  }),
  en: (n, method) => ({
    subject: `Order ${n} received`,
    heading: "Order received",
    ...METHOD_TEXT.en[method](n),
    itemsLabel: "Items",
    totalLabel: "Items subtotal",
    paymentLabel: "Payment",
    deliveryLabel: "Delivery",
    deliveryPending: "Delivery cost is not included in the total and will be confirmed separately.",
    trackButton: "View order",
    footer: "This message was sent automatically. Reply to this email if you have questions.",
  }),
  ru: (n, method) => ({
    subject: `Заказ ${n} принят`,
    heading: "Заказ принят",
    ...METHOD_TEXT.ru[method](n),
    itemsLabel: "Товары",
    totalLabel: "Сумма товаров",
    paymentLabel: "Оплата",
    deliveryLabel: "Доставка",
    deliveryPending: "Стоимость доставки не входит в сумму и уточняется отдельно.",
    trackButton: "Посмотреть заказ",
    footer: "Это письмо отправлено автоматически. Ответьте на него, если есть вопросы.",
  }),
};

const METHOD_KA: Record<PaymentMethod, string> = {
  card: "ბარათით ონლაინ",
  cash_on_delivery: "გადახდა კურიერთან",
  installment: "განვადება",
};

/**
 * მიწოდების ხაზი წერილში — სამი მდგომარეობა.
 *
 * ⚠ ერთი ფუნქცია ორივე წერილისთვის (მყიდველის და მენეჯერის): ორი ასლი
 * იმას ნიშნავდა, რომ მენეჯერს „უფასო" ეწეროს და მყიდველს „დასაზუსტებელი".
 *
 * ⚠ `ui-strings`-იდან იკითხება და აქ ხელით არ იწერება — ეკრანზე და
 * წერილში ერთი და იგივე სიტყვა უნდა ეწეროს.
 */
function deliveryValue(order: Order, locale: Locale): string {
  const c = strings(locale).checkout;
  if (order.deliveryFeePending) return c.deliveryUnknown;
  return order.deliveryFee === 0 ? c.deliveryFree : formatPrice(order.deliveryFee, locale);
}

function orderUrl(order: Order): string {
  return `${SITE_URL}/${order.customer.locale}/orders/${order.publicToken}`;
}

function addressLine(order: Order, locale: Locale): string {
  return [
    order.delivery.region ? t(REGION_NAMES[order.delivery.region], locale) : "",
    order.delivery.city,
    order.delivery.address,
  ]
    .filter(Boolean)
    .join(", ");
}

/** ნივთების სია HTML-ად. */
function itemRows(order: Order, locale: Locale): string {
  return order.items
    .map(
      (item) =>
        `<tr>
          <td style="padding:6px 12px 6px 0;color:#111827;font-size:14px">${escapeHtml(
            t(item.title, locale),
          )} × ${item.qty}</td>
          <td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600;text-align:right;white-space:nowrap">${escapeHtml(
            formatPrice(item.lineTotal, locale),
          )}</td>
        </tr>`,
    )
    .join("");
}

function itemLines(order: Order, locale: Locale): string[] {
  return order.items.map(
    (item) => `  ${t(item.title, locale)} × ${item.qty} — ${formatPrice(item.lineTotal, locale)}`,
  );
}

// ── მყიდველის წერილი ──

/**
 * ბანკის/გადახდის ბმულის ბლოკი.
 *
 * ⚠ მხოლოდ მაშინ, როცა ბმული ნამდვილად არსებობს. `redirectUrl` შეიძლება
 * `null` იყოს — მაგალითად, თუ ბანკთან რეგისტრაცია ჩავარდა. ცარიელ
 * href-ზე მიმავალი ღილაკი მყიდველს ისე დააბნევდა, რომ ბმულის საერთოდ
 * არქონაც კი სჯობდა.
 */
function bankBlock(order: Order, text: CustomerText): string {
  const url = order.payment.redirectUrl;
  if (!url || !text.bankNote || !text.bankCta) return "";

  return `<div style="margin-top:18px;padding:14px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px">
      <p style="margin:0 0 10px;font-size:13px;color:#4b5563;line-height:1.5">${escapeHtml(
        text.bankNote,
      )}</p>
      <a href="${escapeHtml(url)}"
         style="display:inline-block;background:#111827;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:10px 18px;border-radius:6px">
        ${escapeHtml(text.bankCta)}
      </a>
    </div>`;
}

function customerHtml(order: Order, text: CustomerText, locale: Locale): string {
  const bank = bankBlock(order, text);

  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f6f7f9;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;padding:24px">
    <h1 style="margin:0 0 4px;font-size:17px;color:#111827">${escapeHtml(text.heading)}</h1>
    <p style="margin:0 0 18px;font-size:13px;color:#6b7280;line-height:1.5">${escapeHtml(text.intro)}</p>

    <p style="margin:0 0 6px;font-size:13px;color:#6b7280">${escapeHtml(text.itemsLabel)}</p>
    <table style="border-collapse:collapse;width:100%">${itemRows(order, locale)}</table>

    ${/*
      ⚠ სამი ხაზი და არა ერთი: ნივთების ჯამი, მიწოდება და საბოლოო თანხა.
      ადრე წერილში მხოლოდ `subtotal` ეწერა და მიწოდებაზე ბუნდოვანი
      დათქმა — თბილისურ შეკვეთაზე მყიდველი ვერ იგებდა, უფასო ჰქონდა თუ არა.
    */ ""}
    <table style="border-collapse:collapse;width:100%;margin-top:12px;border-top:1px solid #e5e7eb">
      <tr>
        <td style="padding:10px 12px 0 0;color:#6b7280;font-size:13px">${escapeHtml(text.totalLabel)}</td>
        <td style="padding:10px 0 0;color:#111827;font-size:14px;text-align:right">${escapeHtml(
          formatPrice(order.subtotal, locale),
        )}</td>
      </tr>
      <tr>
        <td style="padding:4px 12px 0 0;color:#6b7280;font-size:13px">${escapeHtml(
          strings(locale).checkout.deliveryFee,
        )}</td>
        <td style="padding:4px 0 0;color:#111827;font-size:14px;text-align:right">${escapeHtml(
          deliveryValue(order, locale),
        )}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px 0 0;color:#111827;font-size:14px;border-top:1px solid #e5e7eb">${escapeHtml(
          strings(locale).checkout.total,
        )}</td>
        <td style="padding:10px 0 0;color:#111827;font-size:16px;font-weight:700;text-align:right;border-top:1px solid #e5e7eb">${escapeHtml(
          formatPrice(order.total, locale),
        )}</td>
      </tr>
    </table>

    ${
      order.deliveryFeePending
        ? `<p style="margin:10px 0 0;font-size:12px;color:#6b7280">${escapeHtml(text.deliveryPending)}</p>`
        : ""
    }

    <p style="margin:16px 0 0;font-size:13px;color:#6b7280">
      ${escapeHtml(text.paymentLabel)}: <span style="color:#111827">${escapeHtml(text.paymentName)}</span>
    </p>
    <p style="margin:4px 0 0;font-size:13px;color:#6b7280">
      ${escapeHtml(text.deliveryLabel)}: <span style="color:#111827">${escapeHtml(addressLine(order, locale))}</span>
    </p>

    ${bank}

    ${
      /*
        ⚠ როცა ბანკის ბლოკი დახატულია, „შეკვეთის ნახვა" ღილაკი აღარ არის
        და უბრალო ბმულად რჩება: ორი ერთნაირი ღილაკი მყიდველს აიძულებდა
        აერჩია, რომელი უფრო მნიშვნელოვანია — ეს კი სწორედ ის მომენტია,
        როცა ყოყმანი განაცხადის მიტოვებას ნიშნავს.
      */
      bank
        ? `<p style="margin:16px 0 0;font-size:13px">
             <a href="${orderUrl(order)}" style="color:#6b7280">${escapeHtml(text.trackButton)}</a>
           </p>`
        : `<a href="${orderUrl(order)}"
              style="display:inline-block;margin-top:20px;background:#111827;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:10px 18px;border-radius:6px">
             ${escapeHtml(text.trackButton)}
           </a>`
    }

    <p style="margin:18px 0 0;font-size:12px;color:#9ca3af">${escapeHtml(text.footer)}</p>
  </div>
</div>`;
}

function customerText(order: Order, text: CustomerText, locale: Locale): string {
  const url = order.payment.redirectUrl;
  const showBank = Boolean(url && text.bankNote && text.bankCta);

  return [
    text.heading,
    "",
    text.intro,
    "",
    `${text.itemsLabel}:`,
    ...itemLines(order, locale),
    "",
    `${text.totalLabel}: ${formatPrice(order.subtotal, locale)}`,
    `${strings(locale).checkout.deliveryFee}: ${deliveryValue(order, locale)}`,
    `${strings(locale).checkout.total}: ${formatPrice(order.total, locale)}`,
    order.deliveryFeePending ? text.deliveryPending : "",
    `${text.paymentLabel}: ${text.paymentName}`,
    `${text.deliveryLabel}: ${addressLine(order, locale)}`,
    "",
    showBank ? `${text.bankNote}` : "",
    showBank ? `${text.bankCta}: ${url}` : "",
    `${text.trackButton}: ${orderUrl(order)}`,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

// ── მენეჯერის წერილი ──

function managerHtml(order: Order, receivedAt: Date): string {
  const row = (label: string, value: string) =>
    `<tr>
      <td style="padding:6px 12px 6px 0;color:#6b7280;font-size:13px;white-space:nowrap;vertical-align:top">${label}</td>
      <td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600">${value}</td>
    </tr>`;

  /*
    ⚠ ბაზაში ნომერი ნორმალიზებულია (`995555123456`) — წერილში ის
    წასაკითხად უნდა ჩანდეს, ბმული კი საერთაშორისო ფორმაში იყოს, თორემ
    ტელეფონიდან დარეკვა შეიძლება არ იმუშაოს.
  */
  const phone = escapeHtml(formatGeorgianPhone(order.customer.phone));
  const phoneHref = escapeHtml(toTelHref(order.customer.phone));

  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f6f7f9;padding:24px">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;padding:24px">
    <h1 style="margin:0 0 4px;font-size:17px;color:#111827">ახალი შეკვეთა ${escapeHtml(
      order.orderNumber,
    )}</h1>
    <p style="margin:0 0 18px;font-size:13px;color:#6b7280">საიტიდან, ${escapeHtml(
      formatMoment(receivedAt),
    )}</p>

    <table style="border-collapse:collapse;width:100%">
      ${row("მყიდველი", escapeHtml(order.customer.name))}
      ${row("ტელეფონი", `<a href="${phoneHref}" style="color:#111827;text-decoration:none">${phone}</a>`)}
      ${order.customer.email ? row("ელფოსტა", escapeHtml(order.customer.email)) : ""}
      ${row("მისამართი", escapeHtml(addressLine(order, "ka")))}
      ${order.delivery.comment ? row("კომენტარი", escapeHtml(order.delivery.comment)) : ""}
      ${row("გადახდა", escapeHtml(METHOD_KA[order.payment.method]))}
      ${row("ენა", escapeHtml(order.customer.locale))}
    </table>

    <p style="margin:18px 0 6px;font-size:13px;color:#6b7280">ნივთები</p>
    <table style="border-collapse:collapse;width:100%">${itemRows(order, "ka")}</table>

    <table style="border-collapse:collapse;width:100%;margin-top:12px;border-top:1px solid #e5e7eb">
      <tr>
        <td style="padding:10px 12px 0 0;color:#6b7280;font-size:13px">ნივთების ჯამი</td>
        <td style="padding:10px 0 0;color:#111827;font-size:14px;text-align:right">${escapeHtml(
          formatPrice(order.subtotal, "ka"),
        )}</td>
      </tr>
      <tr>
        <td style="padding:4px 12px 0 0;color:#6b7280;font-size:13px">მიწოდება</td>
        <td style="padding:4px 0 0;color:#111827;font-size:14px;text-align:right">${escapeHtml(
          deliveryValue(order, "ka"),
        )}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px 0 0;color:#111827;font-size:14px;border-top:1px solid #e5e7eb">ჯამი</td>
        <td style="padding:10px 0 0;color:#111827;font-size:16px;font-weight:700;text-align:right;border-top:1px solid #e5e7eb">${escapeHtml(
          formatPrice(order.total, "ka"),
        )}</td>
      </tr>
    </table>

    ${
      order.deliveryFeePending
        ? `<p style="margin:10px 0 0;font-size:12px;color:#b45309">
             ⚠ მიწოდების ღირებულება შეთანხმებული არ არის — მყიდველს უნდა დაუდასტუროთ.
           </p>`
        : ""
    }

    <a href="${orderUrl(order)}"
       style="display:inline-block;margin-top:20px;background:#111827;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:10px 18px;border-radius:6px">
      შეკვეთის გვერდი
    </a>

    <p style="margin:18px 0 0;font-size:12px;color:#9ca3af">
      ეს წერილი ავტომატურად გაიგზავნა. შეკვეთა ბაზაშიც ჩაიწერა.
    </p>
  </div>
</div>`;
}

function managerText(order: Order, receivedAt: Date): string {
  return [
    `ახალი შეკვეთა ${order.orderNumber}`,
    formatMoment(receivedAt),
    "",
    `მყიდველი: ${order.customer.name}`,
    `ტელეფონი: ${formatGeorgianPhone(order.customer.phone)}`,
    order.customer.email ? `ელფოსტა: ${order.customer.email}` : "",
    `მისამართი: ${addressLine(order, "ka")}`,
    order.delivery.comment ? `კომენტარი: ${order.delivery.comment}` : "",
    `გადახდა: ${METHOD_KA[order.payment.method]}`,
    "",
    "ნივთები:",
    ...itemLines(order, "ka"),
    "",
    `ნივთების ჯამი: ${formatPrice(order.subtotal, "ka")}`,
    `მიწოდება: ${deliveryValue(order, "ka")}`,
    `ჯამი: ${formatPrice(order.total, "ka")}`,
    order.deliveryFeePending
      ? "⚠ მიწოდების ღირებულება შეთანხმებული არ არის — მყიდველს უნდა დაუდასტუროთ."
      : "",
    "",
    `შეკვეთის გვერდი: ${orderUrl(order)}`,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export type OrderEmailResult = {
  /** `null`, თუ მყიდველმა ელფოსტა არ მიუთითა */
  customer: EmailResult | null;
  manager: EmailResult;
};

/**
 * ორივე წერილის გაგზავნა.
 *
 * ⚠ პარალელურად, რომ ერთის დაყოვნება მეორეს არ აჩეროს. არც ერთი ჩავარდნა
 * მეორეს არ აუქმებს — მენეჯერის წერილი მყიდველის წერილზე მნიშვნელოვანია
 * და პირიქითაც.
 *
 * @param managerEmail `settings/general` → `email` (§10.9: მისამართი კოდში
 *        არასოდეს იწერება, რომ პანელიდან შეცვლა მუშაობდეს)
 */
export async function sendOrderEmails(
  order: Order,
  managerEmail: string,
): Promise<OrderEmailResult> {
  const receivedAt = new Date(order.createdAt || Date.now());
  const locale = order.customer.locale;
  const text = CUSTOMER_TEXT[locale](order.orderNumber, order.payment.method);

  const [customer, manager] = await Promise.all([
    order.customer.email
      ? sendEmail({
          to: order.customer.email,
          subject: text.subject,
          html: customerHtml(order, text, locale),
          text: customerText(order, text, locale),
        })
      : Promise.resolve(null),

    sendEmail({
      to: managerEmail.trim() || process.env.LEAD_EMAIL_TO?.trim() || "",
      subject: `ახალი შეკვეთა ${order.orderNumber}: ${order.customer.name}, ${formatGeorgianPhone(order.customer.phone)}`,
      html: managerHtml(order, receivedAt),
      text: managerText(order, receivedAt),
    }),
  ]);

  return { customer, manager };
}
