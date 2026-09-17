import { CREDO_ORDER_URL, CREDO_STATUS_URL, CREDO_TIMEOUT_MS } from "./config.ts";
import type { CredoProduct } from "./hash.ts";

/**
 * კრედოს HTTP ფენა.
 *
 * ⚠ ნედლი პასუხი **ყოველთვის** ბრუნდება და არ იკარგება. ის ერთადერთი
 * მტკიცებულებაა, თუ ოდესმე ბანკთან დავა წამოიჭრა („ჩვენ ეს მივიღეთ, ამ
 * დროს"), და სწორედ ის იწერება `payment.events[].raw`-ში.
 *
 * ⚠ არც ერთი ფუნქცია არ აგდებს შეცდომას არა-200-ზე: ბანკის უარიც ისეთივე
 * ლეგიტიმური პასუხია, როგორც თანხმობა, და მისი დამუშავება პროვაიდერის
 * საქმეა და არა ქსელის ფენის.
 *
 * ⚠ ქართული ტექსტი JSON-ით იგზავნება UTF-8-ში. კონსოლის კოდირებაზე
 * დამოკიდებული ხელსაწყოები (curl) ქართულს „?????"-ად აგზავნიან — ამიტომ
 * ყველგან `fetch` გამოიყენება.
 */

export type CredoResponse = {
  ok: boolean;
  httpStatus: number;
  /** ნედლი ტექსტი ისე, როგორც მოვიდა */
  raw: string;
  /** დაპარსული JSON, თუ პასუხი JSON იყო */
  json: Record<string, unknown> | null;
};

async function request(url: string, init?: RequestInit): Promise<CredoResponse> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(CREDO_TIMEOUT_MS) });
  const raw = await res.text();

  let json: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") json = parsed as Record<string, unknown>;
  } catch {
    // არა-JSON პასუხი შესაძლებელია (მაგ. PHP-ის შეცდომა) — `raw` მაინც გვაქვს
  }

  return { ok: res.ok, httpStatus: res.status, raw, json };
}

export type CreateOrderPayload = {
  merchantId: number;
  orderCode: string;
  check: string;
  products: CredoProduct[];
};

/** შეკვეთის რეგისტრაცია — `POST /widget_api/order.php`. */
export function postOrder(payload: CreateOrderPayload): Promise<CredoResponse> {
  return request(CREDO_ORDER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
}

/**
 * სტატუსის შემოწმება — `GET /widget/api.php`.
 *
 * ⚠ ჰეში query-ში ზის, ანუ სრული URL ლოგებში არ უნდა მოხვდეს.
 * გამართვისას `orderCode` ჩაწერე და არა მისამართი.
 */
export function getStatus(
  merchantId: string,
  orderCode: string,
  hash: string,
): Promise<CredoResponse> {
  const url =
    `${CREDO_STATUS_URL}?merchantId=${encodeURIComponent(merchantId)}` +
    `&orderCode=${encodeURIComponent(orderCode)}&hash=${encodeURIComponent(hash)}`;

  return request(url);
}

/**
 * გადამისამართების ბმული პასუხიდან.
 *
 * ცოცხალი პასუხის ფორმა (2026-09-16), რომელიც დოკუმენტაციაში **არ წერია**:
 * `{"status":200,"status_message":"REDIRECT_URL",
 *   "data":{"URL":"https://...","OrderHash":4224134},"errors":[]}`
 */
export function readRedirectUrl(res: CredoResponse): string | null {
  const data = res.json?.data;
  if (!data || typeof data !== "object") return null;
  const url = (data as Record<string, unknown>).URL;
  return typeof url === "string" && url ? url : null;
}

/** ბანკის შიდა იდენტიფიკატორი — დოკუმენტაციაში არ არის, ბმულის ბოლო სეგმენტს ემთხვევა. */
export function readOrderHash(res: CredoResponse): number | null {
  const data = res.json?.data;
  if (!data || typeof data !== "object") return null;
  const hash = (data as Record<string, unknown>).OrderHash;
  return typeof hash === "number" ? hash : null;
}

/**
 * სტატუსის კოდი პასუხიდან.
 *
 * ⚠ დოკუმენტაციით წარმატებული პასუხი ასეთია:
 * `{"status":200,"message":"success","data":2,...}` — ანუ **`data` თავად
 * არის სტატუსის კოდი**, და არა ობიექტი. `404 no data` კი იმას ნიშნავს,
 * რომ განაცხადი ჯერ არ არსებობს (კლიენტს ბმული არ გაუხსნია).
 */
export function readStatusId(res: CredoResponse): number | null {
  const data = res.json?.data;
  return typeof data === "number" ? data : null;
}

/**
 * ბანკის მხარეს დარეგისტრირებული თანხა — **თეთრში**.
 *
 * ⚠ `info.Amount` დოკუმენტაციაში არ არსებობს; ცოცხალ პასუხში აღმოჩნდა
 * (2026-09-17). სწორედ ის იძლევა საშუალებას, რომ ჩვენი `subtotal` ბანკის
 * ციფრს შევადაროთ და payload-ის სემანტიკის რეგრესია საქონლის გაგზავნამდე
 * დავიჭიროთ.
 *
 * ⚠ არარსებობა ხარვეზი არ არის: ველი დოკუმენტირებული არ არის და ბანკს
 * ნებისმიერ დღეს შეუძლია მისი მოხსნა. `null` უბრალოდ ნიშნავს, რომ
 * შედარება ამჯერად ვერ მოხერხდა.
 */
export function readAmountTetri(res: CredoResponse): number | null {
  const info = res.json?.info;
  if (!info || typeof info !== "object") return null;

  const amount = (info as Record<string, unknown>).Amount;
  return typeof amount === "number" && Number.isFinite(amount) ? amount : null;
}
