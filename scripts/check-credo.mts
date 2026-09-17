/**
 * კრედოს ჰეშისა და UTF-8-ის ცოცხალი ვალიდაცია — ფაზა 3, ნაბიჯი 1.
 *
 * გაშვება:
 *   npm run check:credo            — მშრალი გაშვება, ბანკს არაფერი ეგზავნება
 *   npm run check:credo -- --send  — ნამდვილი მოთხოვნა კრედოს სერვერზე
 *
 * რას პასუხობს:
 *   1. სწორად ვითვლით თუ არა `check` და `hash` ჰეშებს (ოფლაინ, დოკუმენტის
 *      მაგალითებზე). თუ ეს ჩავარდა, ბანკამდე მისვლას აზრი არ აქვს
 *   2. იღებს თუ არა ბანკი **ქართულ** დასახელებას. ეს მთელი ინტეგრაციის
 *      ყველაზე დიდი ტექნიკური რისკია: `check` პროდუქტის დასახელებაზეც
 *      გადის, ბანკი კი მას JSON-ის დაპარსვის შემდეგ თავად გადაითვლის —
 *      კოდირების ოდნავი სხვაობაც ყველა შეკვეთას ჩააგდებდა
 *   3. `amount` ერთეულის ფასია თუ ხაზის ჯამი. დოკუმენტში ყველა მაგალითს
 *      `amount: 1` აქვს, ანუ ორაზროვნება არსად ჩანს; აქ განზრახ ვგზავნით
 *      `amount: 2`-ს, რომ ბანკის გვერდზე ჯამი თვალით წაიკითხოს ადამიანმა
 *
 * ⚠ ეს სკრიპტი საკრედიტო განაცხადს **არ** ქმნის. `order.php` მხოლოდ
 * ბმულს აბრუნებს; განაცხადი მაშინ იბადება, როცა ადამიანი ბმულს გახსნის და
 * ფორმას შეავსებს. ჩვენ ბმულს არ ვავსებთ.
 *
 * ⚠ მაგრამ ჩანაწერი მერჩანტის კაბინეტში მაინც ჩნდება. ამიტომ orderCode-ს
 * `GMTEST` პრეფიქსი აქვს — რომ ცოცხალ შეკვეთებში არ აგვერიოს. `orderCode`
 * ბანკის მხარეს სამუდამოდ უნიკალურია, ანუ სატესტო კოდი პროდაქშენისას
 * არასოდეს უნდა განმეორდეს.
 *
 * ⚠ ქართული ტექსტი განზრახ Node-ის `fetch`-ით იგზავნება და არა curl-ით:
 * კონსოლის კოდირება ქართულს „?????"-ად აქცევს და შედეგი ცრუ-უარყოფითი
 * იქნებოდა — ვიფიქრებდით, ბანკმა ვერ მიიღო, სინამდვილეში კი ვერ გავაგზავნეთ.
 */

/*
  ⚠ ფორმულები და მისამართები აღარ დუბლირდება: ისინი `lib/payments/credo/`-ში
  ცხოვრობს და პროდაქშენის კოდიც ზუსტად იმავეს იყენებს.

  ადრე ამ სკრიპტს საკუთარი ასლი ჰქონდა — ანუ ის შეიძლება გამართულიყო
  მაშინაც, როცა ნამდვილი ინტეგრაცია გატეხილია. ტესტი, რომელიც სხვა კოდს
  ამოწმებს, ვიდრე პროდაქშენში მუშაობს, ცრუ სიმშვიდეს იძლევა.
*/
import {
  CREDO_ORDER_URL as ORDER_URL,
  CREDO_STATUS_URL as STATUS_URL,
  CREDO_TIMEOUT_MS as TIMEOUT_MS,
} from "../lib/payments/credo/config.ts";
import {
  buildCheckString,
  orderCheck,
  statusHash as buildStatusHash,
  type CredoProduct,
} from "../lib/payments/credo/hash.ts";

/**
 * ოფლაინ თვითშემოწმება დოკუმენტის მაგალითებზე.
 * თუ ეს ჩავარდა, პრობლემა ჩვენს ფორმულაშია და არა ბანკში.
 */
function selfTest(): boolean {
  const docProducts: CredoProduct[] = [
    { id: "112233", title: "TEST PRODUCT 1", amount: 1, price: 35000, type: 0 },
    { id: "112234", title: "TEST PRODUCT 2", amount: 1, price: 20000, type: 0 },
  ];
  const docSecret = "secret!@#";

  const check = orderCheck(docProducts, docSecret);
  const hash = buildStatusHash("999999999999", "ORDER_001", docSecret);

  const checkOk = check === "22f7cc3a9f04efa5731b524e812f8e10";
  const hashOk = hash === "8bcb8d7ac37f7ef5a02a166401568677";

  console.log("\n1. ფორმულების თვითშემოწმება (დოკუმენტის მაგალითები)");
  console.log(`   check: ${check} ${checkOk ? "✓" : "✗ მოსალოდნელი 22f7cc3a...e10"}`);
  console.log(`   hash:  ${hash} ${hashOk ? "✓" : "✗ მოსალოდნელი 8bcb8d7a...677"}`);

  return checkOk && hashOk;
}

/** ბაიტების დონეზე ჩვენება — კოდირების ეჭვი მხოლოდ ასე იხურება. */
function describeEncoding(text: string): string {
  const bytes = Buffer.from(text, "utf8");
  const head = [...bytes.subarray(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join(" ");
  return `${text.length} სიმბოლო, ${bytes.length} ბაიტი, პირველი ბაიტები: ${head}`;
}

async function post(url: string, body: unknown): Promise<{ status: number; text: string }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { status: res.status, text: await res.text() };
}

async function get(url: string): Promise<{ status: number; text: string }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: res.status, text: await res.text() };
}

async function main() {
  const send = process.argv.includes("--send");

  const merchantId = process.env.CREDO_MERCHANT_ID?.trim();
  const secret = process.env.CREDO_SECRET;

  if (!merchantId || !secret) {
    console.error("❌ CREDO_MERCHANT_ID / CREDO_SECRET არ არის .env.local-ში");
    process.exit(1);
  }

  if (!selfTest()) {
    console.error("\n❌ ფორმულა არ ემთხვევა დოკუმენტის მაგალითს. ბანკამდე არ მივდივართ.");
    process.exit(1);
  }

  /*
    ორი პროდუქტი განზრახ: `check` რამდენიმე პროდუქტის მიწებებაზე გადის და
    ერთპროდუქტიანი ტესტი ამ ნაწილს საერთოდ ვერ შეამოწმებდა.

    რაოდენობა 2 განზრახ: ბანკის გვერდზე ჯამი უნდა იყოს 145 ₾, თუ `price`
    ერთეულის ფასია (2 × 60 + 25). თუ 85 ₾ წერია, მაშინ `price` ხაზის ჯამია
    და ჩვენი გამოთვლა უნდა შეიცვალოს.
  */
  const products: CredoProduct[] = [
    { id: "GMTEST1", title: "სატესტო პროდუქტი ქართულად", amount: 2, price: 6000, type: 0 },
    { id: "GMTEST2", title: "მეორე ნივთი", amount: 1, price: 2500, type: 0 },
  ];

  const orderCode = `GMTEST${Date.now()}`;
  const checkString = buildCheckString(products, secret);
  const check = orderCheck(products, secret);

  const payload = {
    merchantId: Number(merchantId),
    orderCode,
    check,
    products,
  };

  console.log("\n2. სატესტო მოთხოვნა");
  console.log(`   orderCode:   ${orderCode} (${orderCode.length} სიმბოლო, alpha-numeric)`);
  console.log(`   merchantId:  ${payload.merchantId} (${typeof payload.merchantId})`);
  console.log(`   ჯამი თეთრში: ${products.reduce((s, p) => s + p.amount * p.price, 0)}`);
  console.log(`   check:       ${check}`);

  console.log("\n3. კოდირება");
  for (const p of products) {
    console.log(`   "${p.title}" → ${describeEncoding(p.title)}`);
  }
  console.log(`   ჰეშირებული სტრიქონი: ${describeEncoding(checkString).split(",").slice(0, 2).join(",")}`);

  if (!send) {
    console.log("\n⏸  მშრალი გაშვება — ბანკს არაფერი გაეგზავნა.");
    console.log("   ნამდვილი მოთხოვნისთვის:  npm run check:credo -- --send\n");
    return;
  }

  console.log("\n4. იგზავნება კრედოს სერვერზე…");
  const order = await post(ORDER_URL, payload);
  console.log(`   HTTP ${order.status}`);
  console.log(`   ნედლი პასუხი: ${order.text}`);

  let redirectUrl = "";
  try {
    const parsed = JSON.parse(order.text) as { data?: { URL?: string } | string };
    if (parsed.data && typeof parsed.data === "object" && parsed.data.URL) {
      redirectUrl = parsed.data.URL;
    }
  } catch {
    console.log("   ⚠ პასუხი JSON არ არის — ზემოთ ნედლი ტექსტია");
  }

  if (redirectUrl) {
    console.log(`\n   ✓ check მიღებულია, ქართული დასახელება გავიდა.`);
    console.log(`   ბმული: ${redirectUrl}`);
    console.log(`   ⚠ გახსენი მხოლოდ იმისთვის, რომ ჯამი წაიკითხო: მოსალოდნელია 145 ₾.`);
    console.log(`      85 ₾ ნიშნავს, რომ price ხაზის ჯამია და გამოთვლა უნდა შეიცვალოს.`);
    console.log(`   ⚠ ფორმას ნუ შეავსებ — შევსება ნამდვილ საკრედიტო განაცხადს ქმნის.`);
  } else {
    console.log(`\n   ✗ ბმული არ დაბრუნდა. სავარაუდო მიზეზები: check არ დაემთხვა,`);
    console.log(`     merchantId-ის ტიპი არ მოეწონა, ან თანხა ზღვრებს გარეთაა.`);
  }

  /*
    სტატუსის ფორმულის შემოწმება არარსებულ კოდზე: დოკუმენტირებული
    `404 no data` იმას ნიშნავს, რომ მოთხოვნა თავად მიღებულია და ჰეშის
    ფორმატი სწორია. ეს არაფერს ქმნის და არაფერს ცვლის.
  */
  const probeCode = `GMPROBE${Date.now()}`;
  const probeHash = buildStatusHash(merchantId, probeCode, secret);
  const statusUrl = `${STATUS_URL}?merchantId=${encodeURIComponent(merchantId)}&orderCode=${encodeURIComponent(probeCode)}&hash=${probeHash}`;

  console.log("\n5. სტატუსის endpoint არარსებულ კოდზე (ფორმატის შემოწმება)");
  const status = await get(statusUrl);
  console.log(`   HTTP ${status.status}`);
  console.log(`   ნედლი პასუხი: ${status.text}`);
  console.log(`   ⓘ "no data" აქ მოსალოდნელია და კარგი ნიშანია: მოთხოვნა მიღებულია.`);
  console.log("");
}

main().catch((err) => {
  console.error("\n❌ ვერ შესრულდა:", err);
  process.exit(1);
});
