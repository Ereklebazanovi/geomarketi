import { type Firestore } from "firebase-admin/firestore";
import { PaymentProviderError } from "./payments/errors.ts";
import { appendEvent, externalOrderCode } from "./orders.ts";
import { TERMINAL_PAYMENT_STATUSES } from "../types/index.ts";
import type {
  Order,
  PaymentAttempt,
  PaymentEvent,
  PaymentProvider,
  PaymentStatus,
} from "../types/index.ts";

/**
 * გადახდის დაწყება — შეკვეთის შექმნის **შემდეგ**.
 *
 * ⚠ ეს ფუნქცია განზრახ **ტრანზაქციის გარეთაა**. პროვაიდერის გამოძახება
 * ქსელური ზარია, Firestore-ის ტრანზაქცია კი კონფლიქტისას ავტომატურად
 * იმეორებს თავის სხეულს — ანუ ბანკში ერთი და იმავე კლიენტისთვის
 * რამდენიმე საკრედიტო განაცხადი დაიბადებოდა. ტრანზაქცია მხოლოდ შედეგის
 * ჩაწერისთვისაა.
 *
 * ⚠ `db` და `provider` პარამეტრებია: ტესტი ემულატორს და ჩანაცვლებულ
 * პროვაიდერს გადასცემს, ანუ ლოგიკა მოწმდება ბანკთან ერთი ზარის გარეშე.
 *
 * ⚠ `server-only` აქ არ არის — Node-ში პირდაპირი გაშვებისას ის შეცდომას
 * აგდებს და ემულატორის ტესტი ვერ ჩაიტვირთებოდა.
 */

/** დოკუმენტაცია სტატუსის შემოწმებამდე 30 წუთს ითხოვს ინიციაციიდან. */
export const FIRST_POLL_DELAY_MS = 30 * 60_000;

export type StartPaymentResult =
  | { kind: "redirect"; redirectUrl: string; externalOrderCode: string; reused: boolean }
  /** `cash_on_delivery` — გარე გადახდა არ არსებობს */
  | { kind: "not_needed" }
  /** პროვაიდერი გამორთულია, თანხა ზღვრებს გარეთაა, ან შეკვეთა დასრულებულია */
  | { kind: "unavailable"; reason: string }
  | { kind: "failed"; message: string };

function isTerminal(status: PaymentStatus): boolean {
  return (TERMINAL_PAYMENT_STATUSES as readonly string[]).includes(status);
}

/**
 * პროვაიდერის ამრჩევი.
 *
 * ⚠ ფუნქციაა და არა მზა პროვაიდერი, რადგან არჩევანი შეკვეთის თანხაზეა
 * დამოკიდებული (`supports`), თანხა კი ტრანზაქციამ დათვალა და route-მა
 * არ იცის. ასე `startPayment` უკვე წაკითხულ შეკვეთას გადასცემს რეესტრს.
 */
export type ProviderPicker = (order: Order) => PaymentProvider | null;

export async function startPayment(
  db: Firestore,
  orderId: string,
  pick: ProviderPicker,
  now: number = Date.now(),
): Promise<StartPaymentResult> {
  const ref = db.collection("orders").doc(orderId);
  const snap = await ref.get();

  if (!snap.exists) return { kind: "failed", message: "შეკვეთა ვერ მოიძებნა" };

  const order = { id: snap.id, ...(snap.data() as Omit<Order, "id">) } as Order;
  const payment = order.payment;

  if (payment.method === "cash_on_delivery") return { kind: "not_needed" };

  if (isTerminal(payment.status)) {
    return { kind: "unavailable", reason: "გადახდა უკვე დასრულებულია" };
  }

  /*
    ⚠ არსებული ბმული ხელახლა გამოიყენება და **ახალი განაცხადი არ იქმნება**.
    ეს ის შემთხვევაა, როცა კლიენტი გვერდს განაახლებს ან იმავე
    იდემპოტენტობის გასაღებით მეორედ მოგვმართავს: ბანკში მეორე განაცხადი
    მისთვის ზედმეტი საკრედიტო მოთხოვნაა და კაბინეტშიც ორ ჩანაწერს ქმნის.
  */
  if (payment.redirectUrl && payment.externalOrderCode) {
    return {
      kind: "redirect",
      redirectUrl: payment.redirectUrl,
      externalOrderCode: payment.externalOrderCode,
      reused: true,
    };
  }

  const provider = pick(order);
  if (!provider) {
    return { kind: "unavailable", reason: "გადახდის არხი ამჟამად მიუწვდომელია" };
  }

  const attempts: PaymentAttempt[] = Array.isArray(payment.attempts) ? payment.attempts : [];
  const attemptNumber = attempts.length + 1;
  const code = externalOrderCode(order.orderNumber, attemptNumber);

  /*
    ⚠ ბანკს მხოლოდ საქონლის ღირებულება მიაქვს. მიწოდება განვადებით არ
    ფინანსდება: თანხა გადამისამართებამდე ფიქსირდება, რეგიონის ფასი კი
    ოპერატორთან მოგვიანებით თანხმდება (`content/legal.ts`).
  */
  const amount = order.subtotal;

  try {
    const result = await provider.createPayment({ order, externalOrderCode: code, amount });

    await db.runTransaction(async (t) => {
      const fresh = await t.get(ref);
      const current = (fresh.data()?.payment ?? {}) as Order["payment"];

      const event: PaymentEvent = {
        at: now,
        status: "pending",
        source: "checkout",
        raw: result.raw,
        note: `მცდელობა ${attemptNumber}: ${code}`,
      };

      const attempt: PaymentAttempt = {
        externalOrderCode: code,
        providerId: provider.id,
        amount,
        createdAt: now,
        redirectUrl: result.redirectUrl,
      };

      t.update(ref, {
        "payment.providerId": provider.id,
        "payment.externalOrderCode": code,
        "payment.redirectUrl": result.redirectUrl,
        "payment.status": "pending",
        /*
          პოლინგი 30 წუთზე ადრე არ იწყება — ასე წერია დოკუმენტაციაში.
          უფრო ადრე კითხვა მხოლოდ `no data`-ს დააბრუნებდა და ზარებს
          ტყუილად დახარჯავდა.
        */
        "payment.pollNextAt": now + FIRST_POLL_DELAY_MS,
        "payment.attempts": [...(current.attempts ?? []), attempt],
        "payment.events": appendEvent(current.events ?? [], event),
        updatedAt: now,
      });
    });

    return {
      kind: "redirect",
      redirectUrl: result.redirectUrl,
      externalOrderCode: code,
      reused: false,
    };
  } catch (err) {
    /*
      ⚠ ჩავარდნაც ისტორიაში იწერება, ნედლი პასუხითურთ. სტატუსი `pending`
      რჩება და არა `declined`: ბანკმა უარი არ უთქვამს — ჩვენ ვერ შევძელით
      მოთხოვნის დასრულება. `declined` მარაგს დააბრუნებდა და შეკვეთას
      უსამართლოდ დახურავდა.
    */
    const raw = err instanceof PaymentProviderError ? err.raw : "";
    const message = err instanceof Error ? err.message : "უცნობი შეცდომა";

    console.error("[payment] გადახდის დაწყება ჩავარდა", { orderId, code, message });

    try {
      await db.runTransaction(async (t) => {
        const fresh = await t.get(ref);
        const current = (fresh.data()?.payment ?? {}) as Order["payment"];

        const event: PaymentEvent = {
          at: now,
          status: "pending",
          source: "checkout",
          raw,
          note: `მცდელობა ${attemptNumber} ჩავარდა: ${message}`,
        };

        /*
          ⚠ ჩავარდნილი მცდელობაც ინახება და **კოდს ხარჯავს**.

          ცდუნება ისაა, რომ წარუმატებელი მცდელობა არ ჩაითვალოს და ხელახლა
          იგივე `A1` გაიგზავნოს. მაგრამ ჩვენ არ ვიცით, რა მოხდა ბანკის
          მხარეს: თუ მან ჩანაწერი შექმნა და პასუხი გზაში დაიკარგა, იმავე
          კოდის განმეორება `duplicated data`-ს დააბრუნებს — და კლიენტი
          სამუდამოდ ვეღარ გადაიხდის.

          `redirectUrl: null` სწორედ იმას ნიშნავს, რომ კოდი გაიგზავნა,
          ბმული კი არ მივიღეთ. ეს ჟურნალი ბანკთან საუბრისთვისაც გამოდგება.
        */
        const attempt: PaymentAttempt = {
          externalOrderCode: code,
          providerId: provider.id,
          amount,
          createdAt: now,
          redirectUrl: null,
        };

        t.update(ref, {
          "payment.attempts": [...(current.attempts ?? []), attempt],
          "payment.events": appendEvent(current.events ?? [], event),
          updatedAt: now,
        });
      });
    } catch (writeErr) {
      // ისტორიის ჩაწერის ჩავარდნა თავად შეცდომას არ უნდა დაფაროს
      console.error("[payment] ისტორია ვერ ჩაიწერა", writeErr);
    }

    return { kind: "failed", message };
  }
}
