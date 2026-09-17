import { fromTetri } from "../../money.ts";
import { PaymentProviderError } from "../errors.ts";
import { getCredoConfig } from "./config.ts";
import {
  getStatus,
  postOrder,
  readOrderHash,
  readRedirectUrl,
  readAmountTetri,
  readStatusId,
} from "./client.ts";
import { orderCheck, statusHash } from "./hash.ts";
import { toCredoProducts } from "./payload.ts";
import { redactPersonalNumber } from "./redact.ts";
import { toPaymentStatus } from "./status-map.ts";
import type {
  CreatePaymentInput,
  CreatePaymentResult,
  Order,
  PaymentProvider,
  ProviderSettings,
  ProviderStatusResult,
} from "../../../types/index.ts";

/**
 * კრედო ბანკის ონლაინ განვადება.
 *
 * ⚠ ეს ფაილი მხოლოდ **ხელშეკრულების შესრულებაა** (`PaymentProvider`).
 * ჰეშირება, HTTP, payload და სტატუსების რუკა ცალკეა — თითოეული ცალკე
 * მოწმდება და BOG-ის დამატებისას არც ერთი მათგანი არ იცვლება.
 */
export const credoProvider: PaymentProvider = {
  id: "credo",
  method: "installment",

  /**
   * ⚠ ზღვრები ჩვენს მხარეს მხოლოდ UX-ის დამცავია: რეალური ლიმიტი
   * კლიენტის დამტკიცებული საკრედიტო ლიმიტია და მას ვერ გავიგებთ.
   * ამის აზრი ისაა, რომ 30-ლარიან ნივთზე ადამიანი ბანკში ტყუილად
   * არ გაიგზავნოს.
   *
   * ⚠ `maxAmount <= 0` ნიშნავს „ზღვარი არ არის" და არა „ყველაფერი
   * აკრძალულია". ამის გარეშე შეუვსებელი პარამეტრები ყველა შეკვეთას
   * ჩუმად დაბლოკავდა.
   */
  supports(amount: number, settings: ProviderSettings): boolean {
    if (!settings.enabled) return false;
    if (!Number.isFinite(amount) || amount <= 0) return false;
    if (settings.minAmount > 0 && amount < settings.minAmount) return false;
    if (settings.maxAmount > 0 && amount > settings.maxAmount) return false;
    return true;
  },

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const { merchantId, secret } = getCredoConfig();

    const products = toCredoProducts(input.order.items);
    if (products.length === 0) {
      throw new PaymentProviderError("შეკვეთაში ნივთი არ არის", "");
    }

    /*
      ⚠ `merchantId` რიცხვად იგზავნება (JSON-ის მაგალითი ასეა), ჰეშში კი
      სტრიქონად ჩაჯდება. ორივე ერთი და იმავე ცვლადიდან მოდის, რომ
      წინა ნულების დაკარგვამ ჩუმად არ გაგვიფუჭოს ჰეში.
    */
    const response = await postOrder({
      merchantId: Number(merchantId),
      orderCode: input.externalOrderCode,
      check: orderCheck(products, secret),
      products,
    });

    const redirectUrl = readRedirectUrl(response);

    if (!redirectUrl) {
      /*
        ⚠ ყველაზე სავარაუდო მიზეზი `check`-ის შეუსაბამობაა, მაგრამ
        დოკუმენტაცია `order.php`-ის შეცდომის ფორმატს არ აღწერს. ამიტომ
        ნედლი პასუხი შეცდომას თან მიჰყვება და ჟურნალში ინახება.
      */
      throw new PaymentProviderError(
        "კრედომ გადამისამართების ბმული არ დააბრუნა",
        response.raw,
        response.httpStatus,
      );
    }

    const orderHash = readOrderHash(response);

    return {
      redirectUrl,
      externalOrderCode: input.externalOrderCode,
      raw: orderHash === null ? response.raw : `${response.raw}`,
    };
  },

  async fetchStatus(order: Order): Promise<ProviderStatusResult> {
    const { merchantId, secret } = getCredoConfig();
    const orderCode = order.payment.externalOrderCode;

    if (!orderCode) {
      throw new PaymentProviderError("შეკვეთას ბანკის კოდი არ აქვს", "");
    }

    const response = await getStatus(
      merchantId,
      orderCode,
      statusHash(merchantId, orderCode, secret),
    );

    /*
      ⚠ `404 no data` **არ** ნიშნავს უარს. ის იმას ნიშნავს, რომ განაცხადი
      ბანკის მხარეს ჯერ არ არსებობს — კლიენტს გადამისამართების ბმული
      არ გაუხსნია. ასეთი შეკვეთა `pending`-ად რჩება და მას რეზერვის ვადა
      ხურავს (`OrderStock.reservedUntil`), და არა ეს პასუხი.
    */
    /*
      ⚠ პირადი ნომერი აქვე იჭრება — ჩვენს სისტემაში ის საერთოდ არ შემოდის.
      წარმატებული პასუხი `info.PersonalNumber`-ს შეიცავს, ისტორიაში კი
      ნედლ ტექსტს ვინახავთ.
    */
    const raw = redactPersonalNumber(response.raw);

    /*
      ⚠ თანხა თეთრიდან ლარში აქვე გადადის — კონვერტაცია მხოლოდ
      პროვაიდერის საზღვარზე ხდება (`lib/money.ts`). თეთრი თუ შიგნით
      გაიპარა, შედარება `subtotal`-თან ასჯერ აცდებოდა.
    */
    const amountTetri = readAmountTetri(response);
    const providerAmount = amountTetri === null ? null : fromTetri(amountTetri);

    const statusId = readStatusId(response);
    if (statusId === null) {
      return { status: "pending", providerStatus: null, providerAmount, raw };
    }

    return {
      status: toPaymentStatus(statusId),
      providerStatus: statusId,
      providerAmount,
      raw,
    };
  },
};
