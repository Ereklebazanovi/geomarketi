import "server-only";
import { REGION_NAMES } from "@/content/regions";
import { escapeHtml, formatMoment, sendEmail, type EmailResult } from "@/lib/email";
import { formatPrice, t } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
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
  intro: string;
  itemsLabel: string;
  totalLabel: string;
  deliveryLabel: string;
  deliveryPending: string;
  trackButton: string;
  footer: string;
};

const CUSTOMER_TEXT: Record<Locale, (orderNumber: string) => CustomerText> = {
  ka: (n) => ({
    subject: `შეკვეთა ${n} მიღებულია`,
    heading: "შეკვეთა მიღებულია",
    intro: `თქვენი შეკვეთის ნომერია ${n}. ოპერატორი მალე დაგიკავშირდებათ.`,
    itemsLabel: "ნივთები",
    totalLabel: "ნივთების ჯამი",
    deliveryLabel: "მიწოდება",
    deliveryPending: "მიწოდების ღირებულება ჯამში არ შედის და ცალკე დაზუსტდება.",
    trackButton: "შეკვეთის ნახვა",
    footer: "ეს წერილი ავტომატურად გაიგზავნა. კითხვის შემთხვევაში გვიპასუხეთ.",
  }),
  en: (n) => ({
    subject: `Order ${n} received`,
    heading: "Order received",
    intro: `Your order number is ${n}. An operator will contact you shortly.`,
    itemsLabel: "Items",
    totalLabel: "Items subtotal",
    deliveryLabel: "Delivery",
    deliveryPending: "Delivery cost is not included in the total and will be confirmed separately.",
    trackButton: "View order",
    footer: "This message was sent automatically. Reply to this email if you have questions.",
  }),
  ru: (n) => ({
    subject: `Заказ ${n} принят`,
    heading: "Заказ принят",
    intro: `Номер вашего заказа — ${n}. Оператор свяжется с вами в ближайшее время.`,
    itemsLabel: "Товары",
    totalLabel: "Сумма товаров",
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

function customerHtml(order: Order, text: CustomerText, locale: Locale): string {
  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f6f7f9;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;padding:24px">
    <h1 style="margin:0 0 4px;font-size:17px;color:#111827">${escapeHtml(text.heading)}</h1>
    <p style="margin:0 0 18px;font-size:13px;color:#6b7280">${escapeHtml(text.intro)}</p>

    <p style="margin:0 0 6px;font-size:13px;color:#6b7280">${escapeHtml(text.itemsLabel)}</p>
    <table style="border-collapse:collapse;width:100%">${itemRows(order, locale)}</table>

    <table style="border-collapse:collapse;width:100%;margin-top:12px;border-top:1px solid #e5e7eb">
      <tr>
        <td style="padding:10px 12px 0 0;color:#111827;font-size:14px">${escapeHtml(text.totalLabel)}</td>
        <td style="padding:10px 0 0;color:#111827;font-size:16px;font-weight:700;text-align:right">${escapeHtml(
          formatPrice(order.subtotal, locale),
        )}</td>
      </tr>
    </table>

    ${
      order.deliveryFeePending
        ? `<p style="margin:10px 0 0;font-size:12px;color:#6b7280">${escapeHtml(text.deliveryPending)}</p>`
        : ""
    }

    <p style="margin:16px 0 0;font-size:13px;color:#6b7280">
      ${escapeHtml(text.deliveryLabel)}: ${escapeHtml(addressLine(order, locale))}
    </p>

    <a href="${orderUrl(order)}"
       style="display:inline-block;margin-top:20px;background:#111827;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:10px 18px;border-radius:6px">
      ${escapeHtml(text.trackButton)}
    </a>

    <p style="margin:18px 0 0;font-size:12px;color:#9ca3af">${escapeHtml(text.footer)}</p>
  </div>
</div>`;
}

function customerText(order: Order, text: CustomerText, locale: Locale): string {
  return [
    text.heading,
    "",
    text.intro,
    "",
    `${text.itemsLabel}:`,
    ...itemLines(order, locale),
    "",
    `${text.totalLabel}: ${formatPrice(order.subtotal, locale)}`,
    order.deliveryFeePending ? text.deliveryPending : "",
    `${text.deliveryLabel}: ${addressLine(order, locale)}`,
    "",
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

  const phone = escapeHtml(order.customer.phone);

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
      ${row("ტელეფონი", `<a href="tel:${phone}" style="color:#111827;text-decoration:none">${phone}</a>`)}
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
        <td style="padding:10px 12px 0 0;color:#111827;font-size:14px">ნივთების ჯამი</td>
        <td style="padding:10px 0 0;color:#111827;font-size:16px;font-weight:700;text-align:right">${escapeHtml(
          formatPrice(order.subtotal, "ka"),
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
    `ტელეფონი: ${order.customer.phone}`,
    order.customer.email ? `ელფოსტა: ${order.customer.email}` : "",
    `მისამართი: ${addressLine(order, "ka")}`,
    order.delivery.comment ? `კომენტარი: ${order.delivery.comment}` : "",
    `გადახდა: ${METHOD_KA[order.payment.method]}`,
    "",
    "ნივთები:",
    ...itemLines(order, "ka"),
    "",
    `ნივთების ჯამი: ${formatPrice(order.subtotal, "ka")}`,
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
  const text = CUSTOMER_TEXT[locale](order.orderNumber);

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
      subject: `ახალი შეკვეთა ${order.orderNumber}: ${order.customer.name}, ${order.customer.phone}`,
      html: managerHtml(order, receivedAt),
      text: managerText(order, receivedAt),
    }),
  ]);

  return { customer, manager };
}
