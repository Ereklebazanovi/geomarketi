"use client";

import { useCallback, useSyncExternalStore } from "react";
import { reconcileCart } from "@/lib/cart-rules";
import { MAX_CART_LINES, MAX_CART_QTY, type CartLine, type CartValidation } from "@/types";

/**
 * კალათა ბრაუზერში.
 *
 * ⚠ აქ მხოლოდ `{productId, qty}` ინახება — არც ფასი, არც დასახელება.
 * მიზეზები `types/index.ts` → `CartLine`-შია: localStorage მომხმარებლის
 * ხელშია, ჯამს ისედაც სერვერი ითვლის, ხოლო შენახული ფასი პროდუქტის
 * გაძვირებისთანავე ცრუვდება. ხილულ მონაცემს `POST /api/cart/validate`
 * აბრუნებს.
 *
 * ⚠ Provider განზრახ არ არსებობს.
 *
 * localStorage გარე საცავია და არა React-ის მდგომარეობა, ამიტომ მას
 * `useSyncExternalStore` ემსახურება. ეს ორ პრობლემას ერთად ხსნის:
 *
 * 1. **ჰიდრატაცია.** გვერდები პრერენდერდება — სერვერზე კალათა ყოველთვის
 *    ცარიელია. `getServerSnapshot` სწორედ ამას აბრუნებს, ანუ პირველი
 *    კლიენტური რენდერი სერვერისას ემთხვევა და მისმატჩი არ ჩნდება.
 * 2. **ჰიდრატაციის ღირებულება.** `docs/status.md`-ის მიხედვით TBT ამ
 *    საიტის ერთადერთი სუსტი წერტილია და მიზეზი ისაა, რომ დიდი client
 *    კომპონენტები ყველა გვერდზეა. კიდევ ერთი Provider მთელ ხეზე ამ
 *    ხარჯს გაზრდიდა; hook-ს კი მხოლოდ ის კომპონენტი იხდის, რომელიც
 *    კალათას რეალურად იყენებს.
 */

/** ⚠ სახელს პრეფიქსი `gm_` აქვს, როგორც `gm_locale`-ს — ერთი კონვენცია. */
const CART_KEY = "gm_cart";

/*
  ⚠ ზღვრები `types/index.ts`-იდან მოდის და აქ ლოკალურად არ იწერება:
  სერვერი იმავე რიცხვებით ამოწმებს და ორი ასლი ჩუმად დაშორდებოდა.
*/

/**
 * ცარიელი სია ერთი და იმავე ინსტანციით.
 *
 * ⚠ `useSyncExternalStore` მოითხოვს, რომ `getSnapshot`-მა უცვლელ
 * მდგომარეობაზე *იგივე* ბმული დააბრუნოს. ყოველ გამოძახებაზე ახალი `[]`
 * უსასრულო რენდერს იწვევს.
 */
const EMPTY: CartLine[] = [];

let cache: CartLine[] = EMPTY;
let loaded = false;

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function clampQty(qty: number): number {
  if (!Number.isFinite(qty)) return 1;
  return Math.min(MAX_CART_QTY, Math.max(1, Math.trunc(qty)));
}

/**
 * წაკითხვა დაცულად.
 *
 * ⚠ `localStorage`-თან წვდომა თავადაც აგდებს შეცდომას, როცა ბრაუზერს
 * საიტის მონაცემები დაბლოკილი აქვს (ინკოგნიტო, მკაცრი პარამეტრები) — ანუ
 * `try` მხოლოდ JSON-ის გამო არ არის. ასეთ დროს კალათა ცარიელია და საიტი
 * ჩვეულებრივ მუშაობს.
 */
function read(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return EMPTY;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;

    const seen = new Set<string>();
    const lines: CartLine[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const { productId, qty } = item as Record<string, unknown>;
      if (typeof productId !== "string" || !productId) continue;
      // ერთი პროდუქტი ორ ხაზად — ჯამი ორჯერ დაითვლებოდა
      if (seen.has(productId)) continue;

      seen.add(productId);
      lines.push({ productId, qty: clampQty(typeof qty === "number" ? qty : 1) });
      if (lines.length >= MAX_CART_LINES) break;
    }

    return lines.length > 0 ? lines : EMPTY;
  } catch {
    return EMPTY;
  }
}

function write(lines: CartLine[]): void {
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(lines));
  } catch {
    /*
      ჩაწერა ჩავარდა (კვოტა ამოიწურა ან მეხსიერება დაბლოკილია). ეს
      მომხმარებლისთვის შეცდომა არ არის: კალათა ამ სესიაში მეხსიერებაში
      მაინც მუშაობს, უბრალოდ ჩანართის დახურვის შემდეგ აღარ შენარჩუნდება.
    */
  }
}

/**
 * ⚠ localStorage ყოველ რენდერზე არ იკითხება: `getSnapshot` სინქრონულია და
 * ხშირად იძახება. ერთხელ ვკითხულობთ, შემდეგ კი მეხსიერების ასლს ვინახავთ —
 * მას ან ჩვენივე ცვლილება ანახლებს, ან სხვა ჩანართის `storage` მოვლენა.
 */
function snapshot(): CartLine[] {
  if (!loaded) {
    cache = read();
    loaded = true;
  }
  return cache;
}

function serverSnapshot(): CartLine[] {
  return EMPTY;
}

function commit(next: CartLine[]): void {
  cache = next.length > 0 ? next : EMPTY;
  write(cache);
  emit();
}

/*
  სხვა ჩანართის სინქრონიზაცია. ორ ჩანართში გახსნილი მაღაზია ჩვეულებრივი
  სცენარია; მათი დივერგენცია იმას ნიშნავს, რომ ბოლო ჩაწერა მეორის
  ცვლილებას ჩუმად წაშლის.

  `storage` მხოლოდ *სხვა* ჩანართში ისვრება, ანუ მარყუჟი არ იქმნება.
  `event.key === null` მაშინ მოდის, როცა საცავი მთლიანად გაიწმინდა.
*/
function onStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== CART_KEY) return;
  cache = read();
  loaded = true;
  emit();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** ჰიდრატაცია დასრულდა თუ არა — `subscribe` აქ არაფერს აკეთებს. */
const noopSubscribe = () => () => {};

export type UseCart = {
  lines: CartLine[];
  /** ერთეულების ჯამი — ნიშნულისთვის ნავიგაციაში */
  count: number;
  /**
   * `false` პირველ რენდერზე.
   *
   * ⚠ ნიშნულმა „0" არ უნდა დახატოს მანამ, სანამ ნამდვილი რიცხვი არ ვიცით:
   * სერვერზე კალათა ყოველთვის ცარიელია, ანუ ციმციმს ყველა ვიზიტორი
   * ნახავდა. `ready === false`-ზე ნიშნული საერთოდ არ იხატება.
   */
  ready: boolean;
  add: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  /**
   * სერვერის ვერდიქტის მოყვანა კალათაზე — ამოვარდნილი ხაზები ქრება,
   * შემცირებული რაოდენობა სწორდება.
   *
   * ⚠ **ეს არ არის მოხერხებულობა, ეს გამოსწორებაა.** ნიშნული (`count`)
   * localStorage-ს ითვლის, ხილული სია კი — სერვერის პასუხს. თუ კალათაში
   * ისეთი ნივთი დარჩა, რომელსაც სერვერი აგდებს (წაიშალა, დაიმალა,
   * კატეგორია `quote`-ზე გადავიდა, მარაგი ამოიწურა), ეს ორი ციფრი
   * სამუდამოდ დაშორდებოდა: ხატულაზე „1" ეწერებოდა, პანელში კი არაფერი.
   * უარესი — `/api/orders` ასეთ კალათას **409-ით აბრუნებს**
   * (`isCartUnchanged`), ანუ მყიდველი შეკვეთას ვერასოდეს გააფორმებდა
   * და ვერც მიზეზს დაინახავდა.
   *
   * ⚠ ერთი `commit` და არა ხაზზე თითო: ყოველი ჩაწერა მსმენელებს ისვრის,
   * ანუ N ამოვარდნილი ხაზი N ხელახალ დახატვას და ვალიდაციის N რაუნდს
   * ნიშნავდა.
   *
   * ⚠ ციკლი ერთ ბრუნზე ჩერდება: გასწორებული კალათა იმავე პასუხს მეორედ
   * აღარ იღებს, ანუ შემდეგი ვალიდაცია უკვე სუფთაა.
   */
  applyValidation: (result: CartValidation) => void;
};

export function useCart(): UseCart {
  const lines = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const add = useCallback((productId: string, qty = 1) => {
    if (!productId) return;

    const current = snapshot();
    const existing = current.find((l) => l.productId === productId);

    /*
      უკვე დამატებულს რაოდენობა ემატება და არ ინაცვლებს: „კალათაში
      დამატებაზე" ორჯერ დაწკაპუნებისას მომხმარებელი ორ ცალს ელოდება.
    */
    if (existing) {
      commit(
        current.map((l) => (l.productId === productId ? { ...l, qty: clampQty(l.qty + qty) } : l)),
      );
      return;
    }

    if (current.length >= MAX_CART_LINES) return;
    commit([...current, { productId, qty: clampQty(qty) }]);
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    const current = snapshot();

    // ნულამდე დაყვანა = ამოღება; ცალკე ღილაკი ამისთვის არ არის საჭირო
    commit(
      qty <= 0
        ? current.filter((l) => l.productId !== productId)
        : current.map((l) => (l.productId === productId ? { ...l, qty: clampQty(qty) } : l)),
    );
  }, []);

  const remove = useCallback((productId: string) => {
    commit(snapshot().filter((l) => l.productId !== productId));
  }, []);

  const clear = useCallback(() => commit(EMPTY), []);

  const applyValidation = useCallback((result: CartValidation) => {
    const next = reconcileCart(snapshot(), result);
    if (next !== null) commit(next);
  }, []);

  return {
    lines,
    count: lines.reduce((sum, l) => sum + l.qty, 0),
    ready,
    add,
    setQty,
    remove,
    clear,
    applyValidation,
  };
}

/* ზღვრები განზრახ აქედან არ რეექსპორტდება — მათი ერთადერთი მისამართი `@/types`-ია. */
export { CART_KEY };
