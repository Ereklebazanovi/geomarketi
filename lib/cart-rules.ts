import { toLocalizedString } from "./i18n.ts";
import { isValidDocId } from "./firestore-ids.ts";
import { roundGel } from "./money.ts";
import {
  MAX_CART_LINES,
  MAX_CART_QTY,
  type CartIssue,
  type CartLine,
  type CartLineView,
  type CartValidation,
  type CartValidationInput,
} from "../types/index.ts";

/**
 * კალათის წესები — **Firestore-ის გარეშე**.
 *
 * ⚠ რატომ არის ეს ცალკე ფაილი და არა route-ის შიგნით: ერთსა და იმავე
 * გადაწყვეტილებას ორი ადგილი იღებს — `/api/cart/validate` (ჩვეულებრივი
 * წაკითხვით) და `/api/orders` (ტრანზაქციის შიგნით, სადაც წაკითხვა სულ
 * სხვანაირად ხდება). თუ წესები ორჯერ დაიწერებოდა, კალათა ერთს აჩვენებდა
 * და შეკვეთა მეორეს ჩაწერდა — ეს კი ფულადი შეცდომაა.
 *
 * ⚠ აქ არც ბაზა შემოდის და არც ქსელი: ფუნქციები ნედლ `data()` ობიექტებს
 * იღებენ. ამიტომ მათი ტესტირება `node --test`-ით ხდება, ცოცხალ Firestore-ს
 * კვოტა არ ეხარჯება და საიტს არაფერი ემუქრება.
 *
 * ⚠ იმპორტები შედარებითი გზითაა (`./`, `../`) — Node `@/` მინიშნებას
 * ვერ ხსნის, ტესტები კი პირდაპირ Node-ით გაიშვება.
 */

/** უკიდურესად გრძელი იდენტიფიკატორი ვერც პროდუქტი იქნება, ვერც ექოში ჩაისმება. */
export const MAX_PRODUCT_ID_LENGTH = 200;

/** Firestore-ის დოკუმენტი მინიმალურ ფორმაში, რომელიც წესებს სჭირდება. */
export type DocRecord = { id: string; data: Record<string, unknown> | null };

export type ParsedCartInput = {
  lines: CartValidationInput[];
  /** იდენტიფიკატორები, რომლებიც ბაზამდე არც ღირს რომ მივიდნენ */
  invalid: string[];
};

/**
 * მოთხოვნის სხეულის `lines` → გასუფთავებული სია.
 *
 * ⚠ არც ერთი მნიშვნელობა არ არის სანდო: კალათა localStorage-შია და ხელით
 * რედაქტირებადია. რაოდენობა იჭრება, დუბლიკატები იშლება, სია იზღუდება.
 */
export function parseCartInput(value: unknown): ParsedCartInput {
  if (!Array.isArray(value)) return { lines: [], invalid: [] };

  const seen = new Set<string>();
  const lines: CartValidationInput[] = [];
  const invalid: string[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { productId, qty, expectedUnitPrice } = item as Record<string, unknown>;

    if (typeof productId !== "string" || !productId) continue;
    if (productId.length > MAX_PRODUCT_ID_LENGTH) continue;
    if (seen.has(productId)) continue;
    seen.add(productId);

    /*
      დაცული სახელი (`__foo__`, `a/b`) Firestore-ს ქსელამდე ააგდებინებს
      შეცდომას. ასეთს არ ვეკითხებით, მაგრამ პასუხში `not_found`-ად
      ვაბრუნებთ — თორემ კალათაში მოჩვენება სამუდამოდ დარჩებოდა.
    */
    if (!isValidDocId(productId)) {
      invalid.push(productId);
      continue;
    }

    const requested = typeof qty === "number" && Number.isFinite(qty) ? Math.trunc(qty) : 1;
    lines.push({
      productId,
      qty: Math.min(MAX_CART_QTY, Math.max(1, requested)),
      ...(typeof expectedUnitPrice === "number" && Number.isFinite(expectedUnitPrice)
        ? { expectedUnitPrice }
        : {}),
    });

    if (lines.length >= MAX_CART_LINES) break;
  }

  return { lines, invalid };
}

/**
 * კატეგორია კალათას უშვებს თუ არა.
 *
 * ⚠ **fail-closed.** ნებართვა დადასტურებას მოითხოვს: დოკუმენტი უნდა
 * არსებობდეს, ხილული იყოს და `quote` რეჟიმში არ იდგეს. საპირისპირო
 * მიდგომა („შევკრიბოთ აკრძალულები და დანარჩენი დავუშვათ") ორ ხვრელს
 * ხსნიდა — წაშლილ კატეგორიაზე მიმთითებელი პროდუქტი და დამალულ
 * კატეგორიაში მყოფი პროდუქტი ორივე გაივლიდა.
 *
 * ნაგულისხმევი `cart`-ია მხოლოდ *არსებულ* დოკუმენტზე — ზუსტად ის წესი,
 * რაც `lib/server-data.ts` → `mapCategory`-ს აქვს.
 */
export function categoryAllowsCart(data: Record<string, unknown> | null | undefined): boolean {
  if (!data) return false;
  return data.purchaseMode !== "quote" && data.isActive !== false;
}

/**
 * კატეგორია მსხვილგაბარიტიანია თუ არა.
 *
 * ⚠ ნაგულისხმევი `false`-ია და ეს განზრახაა: ველის არარსებობა („ჯერ
 * არავის მოუნიშნავს") ჩვეულებრივ ტექნიკას ნიშნავს. საპირისპირო
 * ნაგულისხმევი ყველა კატეგორიას ერთ ღამეში „დასაზუსტებელზე"
 * გადაიყვანდა და თბილისის უფასო მიწოდება გაქრებოდა.
 */
export function categoryIsBulky(data: Record<string, unknown> | null | undefined): boolean {
  return data?.isBulky === true;
}

/** კატეგორიების უნიკალური და ვალიდური იდენტიფიკატორები პროდუქტებიდან. */
export function collectCategoryIds(products: DocRecord[]): string[] {
  const ids = new Set<string>();
  for (const p of products) {
    const id = p.data?.categoryId;
    if (typeof id === "string" && isValidDocId(id)) ids.add(id);
  }
  return [...ids];
}

export type LineVerdict =
  | { ok: true; line: CartLineView }
  | { ok: false; issue: CartIssue };

/**
 * ერთი ხაზის შეფასება.
 *
 * `cartAllowed` — იმ კატეგორიების სიმრავლე, რომლებმაც `categoryAllowsCart`
 * გაიარეს.
 */
export function evaluateLine(
  requested: CartValidationInput,
  product: DocRecord,
  cartAllowed: ReadonlySet<string>,
): LineVerdict {
  const d = product.data;
  if (!d) return { ok: false, issue: "not_found" };
  if (d.isActive === false) return { ok: false, issue: "inactive" };

  const categoryId = typeof d.categoryId === "string" ? d.categoryId : "";

  /*
    რამდენიმე სხვადასხვა მიზეზი, ერთი შედეგი: კატეგორია `quote` რეჟიმშია
    (ან საერთოდ ვერ დადასტურდა), ან ნივთს ფასი არ აქვს. ყველა შემთხვევაში
    ონლაინ ყიდვა შეუძლებელია და მომხმარებელს ერთი და იგივე უნდა ეთქვას.
  */
  const price = typeof d.price === "number" ? d.price : null;
  if (!cartAllowed.has(categoryId) || price === null || d.isNegotiable === true) {
    return { ok: false, issue: "quote_only" };
  }

  /*
    მარაგი ორ ველზეა: `inStock` (ეტაპი I, ხელით) და `stockQty` (ეტაპი II).
    სანამ რიცხვი შევსებული არ არის, ზღვარს არ ვაწესებთ — `maxQty: null`.
  */
  const stockQty = typeof d.stockQty === "number" ? Math.trunc(d.stockQty) : null;
  const inStock = d.inStock !== false;

  if (!inStock || stockQty === 0) return { ok: false, issue: "out_of_stock" };
  if (stockQty !== null && stockQty < 0) return { ok: false, issue: "out_of_stock" };

  const issues: CartIssue[] = [];
  let qty = requested.qty;

  if (stockQty !== null && qty > stockQty) {
    qty = stockQty;
    issues.push("qty_reduced");
  }

  /*
    ფასის ცვლილება მხოლოდ მაშინ ვიცით, თუ კლიენტმა თქვა, რა ეწერა ეკრანზე.
    ეს `CartLine`-ის ნაწილი არ არის და localStorage-ში არ ინახება.
  */
  const unitPrice = roundGel(price);
  if (
    requested.expectedUnitPrice !== undefined &&
    roundGel(requested.expectedUnitPrice) !== unitPrice
  ) {
    issues.push("price_changed");
  }

  const images = Array.isArray(d.images) ? d.images.filter((i) => typeof i === "string") : [];

  return {
    ok: true,
    line: {
      productId: product.id,
      slug: typeof d.slug === "string" ? d.slug : product.id,
      title: toLocalizedString(d.title),
      imageUrl: images[0] ?? "",
      unitPrice,
      qty,
      lineTotal: roundGel(unitPrice * qty),
      maxQty: stockQty !== null && stockQty > 0 ? stockQty : null,
      categoryId,
      issues,
    },
  };
}

/**
 * მთელი კალათის შეფასება.
 *
 * `products` **იმავე თანმიმდევრობით** უნდა იყოს, რაც `input` — ასე
 * აბრუნებს `getAll` და ასე ვრჩებით ერთი გავლის ფარგლებში.
 */
export function buildValidation(
  input: CartValidationInput[],
  products: DocRecord[],
  cartAllowed: ReadonlySet<string>,
  invalid: string[] = [],
  /**
   * მსხვილგაბარიტიანი კატეგორიების იდენტიფიკატორები.
   *
   * ⚠ ცალკე სიმრავლეა და არა `cartAllowed`-ის ნაწილი: ეს ორი სხვადასხვა
   * კითხვაა („იყიდება თუ არა ონლაინ" და „როგორ მიდის"). გაერთიანება
   * იმას ნიშნავდა, რომ მსხვილგაბარიტიანი ნივთის ყიდვა აეკრძალა.
   *
   * ⚠ ნაგულისხმევად ცარიელია — გამომძახებელი, რომელიც მიწოდებას არ
   * ითვლის (მაგ. ტესტი), არაფერს კარგავს.
   */
  bulkyCategories: ReadonlySet<string> = new Set(),
): CartValidation {
  const removed: CartValidation["removed"] = invalid.map((productId) => ({
    productId,
    issue: "not_found" as CartIssue,
  }));

  const lines: CartLineView[] = [];
  let subtotal = 0;
  let hasBulky = false;

  for (const [index, requested] of input.entries()) {
    const product = products[index] ?? { id: requested.productId, data: null };
    const verdict = evaluateLine(requested, product, cartAllowed);

    if (!verdict.ok) {
      removed.push({ productId: requested.productId, issue: verdict.issue });
      continue;
    }

    lines.push(verdict.line);
    subtotal += verdict.line.lineTotal;

    /*
      ⚠ მხოლოდ დარჩენილი ხაზები ითვლება. ამოვარდნილი მაცივარი შეკვეთაში
      არ მიდის, ანუ მიწოდებასაც არ განსაზღვრავს — თორემ ერთხელ
      წაშლილი ნივთი მთელ კალათას სამუდამოდ „დასაზუსტებელზე" დატოვებდა.
    */
    if (bulkyCategories.has(verdict.line.categoryId)) hasBulky = true;
  }

  return { lines, removed, subtotal: roundGel(subtotal), hasBulky };
}

/**
 * კალათა უცვლელად გაიარა თუ არა.
 *
 * ⚠ შეკვეთის შექმნისას ეს გადამწყვეტია: თუ რამე შეიცვალა (ნივთი ამოვარდა,
 * რაოდენობა შემცირდა, ფასი გაიზარდა), შეკვეთა **არ უნდა შეიქმნას**.
 * მომხმარებელმა ჯერ უნდა დაინახოს, რა შეიცვალა.
 */
export function isCartUnchanged(result: CartValidation): boolean {
  return result.removed.length === 0 && result.lines.every((l) => l.issues.length === 0);
}

/**
 * ბრაუზერის კალათის მოყვანა სერვერის ვერდიქტთან.
 *
 * ⚠ **რატომ არსებობს.** ნიშნული ნავიგაციაში localStorage-ს ითვლის, ხილული
 * სია კი სერვერის პასუხს. ამოგდებული ხაზი (წაშლილი პროდუქტი, `quote`
 * კატეგორია, ამოწურული მარაგი) პასუხში აღარ არის, localStorage-ში კი
 * რჩება — და ეს ორი ციფრი სამუდამოდ შორდება: ხატულაზე „1" ეწერება,
 * პანელში კი არაფერი (2026-09-21, ცოცხალი საიტი).
 *
 * ⚠ ეს **კოსმეტიკა არ არის**. `/api/orders`-ს იგივე localStorage მიდის და
 * ჩარჩენილი ხაზი შეკვეთას 409-ით აგდებინებს (`isCartUnchanged`). სანამ
 * კალათა არ გასწორდება, ყოველი ხელახალი მცდელობა ზუსტად იმავე შედეგს
 * იძლევა — ანუ მყიდველი checkout-იდან ვერასოდეს გადის.
 *
 * ⚠ რატომ სუფთა ფუნქცია და არა hook-ის შიგნით: React-ის შიგნით დაწერილს
 * `node --test` ვერ ამოწმებს. აქ კი ზუსტად იმ წესების გვერდით დგას,
 * რომელთა პასუხსაც ასწორებს.
 *
 * @returns ახალი სია, ან `null` — თუ შესასწორებელი არაფერია
 */
export function reconcileCart(lines: CartLine[], result: CartValidation): CartLine[] | null {
  const removed = new Set(result.removed.map((r) => r.productId));

  const reduced = new Map(
    result.lines.filter((l) => l.issues.includes("qty_reduced")).map((l) => [l.productId, l.qty]),
  );

  /*
    ⚠ `null` და არა იგივე სია: გამომძახებელი ამით იგებს, რომ ჩაწერა არ
    სჭირდება. უპირობო ჩაწერა მსმენელებს ისვრის, ისინი ვალიდაციის ახალ
    რაუნდს იწვევენ და მარყუჟი აღარასოდეს ჩერდება.
  */
  if (removed.size === 0 && reduced.size === 0) return null;

  return lines
    .filter((l) => !removed.has(l.productId))
    .map((l) => {
      const qty = reduced.get(l.productId);
      if (qty === undefined) return l;
      return { ...l, qty: Math.min(MAX_CART_QTY, Math.max(1, Math.trunc(qty))) };
    });
}
