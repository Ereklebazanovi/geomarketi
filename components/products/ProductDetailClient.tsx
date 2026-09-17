"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { DELIVERY_FACTS } from "@/content/delivery-facts";
import { useCart } from "@/lib/cart-context";
import { MAX_CART_QTY } from "@/types";
import { displayCase, formatPrice, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import ProductLeadModal from "@/components/products/ProductLeadModal";
import SpecSheet from "@/components/products/SpecSheet";
import { ViberIcon } from "@/components/icons/SocialIcons";
import { videoEmbed } from "@/lib/video-embed";
import type { Locale, Product, PurchaseMode, SiteSettings } from "@/types";

/**
 * პროდუქტის ინტერაქციული ნაწილი: გალერეა და CTA.
 *
 * CTA კატეგორიის `purchaseMode`-ს ემორჩილება (§5):
 *   quote → მხოლოდ ლიდ-ფორმა
 *   cart  → „კალათაში დამატება" მთავარ ღილაკად, ლიდ-ფორმა მეორეხარისხოვნად
 *
 * ⚠ 2026-09-17-მდე `cart` რეჟიმზეც ლიდ-ფორმა იხსნებოდა და მხოლოდ კალათის
 * ხატულა ემატებოდა CTA-ს. ეს იმას ნიშნავდა, რომ კალათა, checkout და
 * შეკვეთები აშენებული იყო, ნივთის ჩადება კი შეუძლებელი — მთელ საიტზე
 * არც ერთი ღილაკი არ არსებობდა, რომელიც კალათაში რამეს დებდა.
 */
export default function ProductDetailClient({
  product,
  locale,
  purchaseMode,
  settings,
}: {
  product: Product;
  locale: Locale;
  purchaseMode: PurchaseMode;
  settings: SiteSettings;
}) {
  const s = strings(locale);
  const video = videoEmbed(product.videoUrl);
  const [activeImage, setActiveImage] = useState(0);
  const [leadOpen, setLeadOpen] = useState(false);

  const { add, lines, setQty } = useCart();

  /*
    ⚠ **მდგომარეობა კალათიდან მოდის და არა ლოკალური `useState`-იდან.**

    ადრე აქ `added` იდო და მხოლოდ ამ სესიაში დაჭერას ახსოვდა. შედეგი
    2026-09-17-ს ცოცხალ ტესტზე გამოჩნდა: მყიდველი კალათიდან პროდუქტზე
    გადადიოდა, იქ ისევ „კალათაში დამატებას" ხედავდა, აჭერდა — და
    კალათაში ორი ცალი ხვდებოდა. ახლა ღილაკი იმას ამბობს, რაც მართლა ხდება.
  */
  const inCart = lines.find((l) => l.productId === product.id)?.qty ?? 0;

  /*
    ზედა ზღვარი: თუ მარაგის ციფრი ცნობილია, ის; თუ არა — კალათის საერთო
    ზღვარი. ზუსტ შემოწმებას მაინც სერვერი აკეთებს (`/api/cart/validate`),
    აქ მხოლოდ იმისთვისაა, რომ „+" უაზროდ არ ირთვებოდეს.
  */
  const maxQty =
    typeof product.stockQty === "number" && product.stockQty > 0
      ? Math.min(product.stockQty, MAX_CART_QTY)
      : MAX_CART_QTY;

  const title = t(product.title, locale);
  const images = product.images;

  /*
    ⚠ იგივე პირობები, რაც სერვერს აქვს (`lib/cart-rules.ts` → `evaluateLine`).
    ღილაკი მხოლოდ მაშინ ჩნდება, როცა ნივთი კალათაში ნამდვილად ჩაჯდება —
    თორემ `/api/cart/validate` მას მაშინვე ამოაგდებდა და მომხმარებელი
    ვერ მიხვდებოდა, რატომ.
  */
  const canAddToCart =
    purchaseMode === "cart" &&
    product.price !== null &&
    !product.isNegotiable &&
    product.inStock;

  function handleAddToCart() {
    add(product.id, 1);
  }

  const hasDiscount =
    product.price !== null &&
    product.oldPrice !== null &&
    product.oldPrice !== undefined &&
    product.oldPrice > product.price;

  const whatsappHref = settings.phoneWhatsapp
    ? `https://wa.me/${settings.phoneWhatsapp}?text=${encodeURIComponent(`${title}. ${s.product.requestQuote}`)}`
    : "";

  /*
    ⚠ Viber-ს WhatsApp-ისგან განსხვავებით წინასწარი ტექსტი არ გადაეცემა:
    `viber://chat` მხოლოდ ნომერს იღებს. ამიტომ პროდუქტის დასახელება აქ
    ვერ ჩაიდება და მენეჯერს ვიზიტორი თვითონ ეტყვის.

    ღილაკი მხოლოდ მაშინ ჩნდება, როცა პანელში ნომერი შევსებულია (§10.9:
    კონტაქტები კოდში არასოდეს).
  */
  const viberHref = settings.phoneViber ? `viber://chat?number=%2B${settings.phoneViber}` : "";

  /*
    ── მიწოდებისა და გარანტიის ზოლი ──

    ყიდვის გადაწყვეტილება აქ მიიღება, პირობები კი მხოლოდ /delivery-ზე ეწერა.
    სამი მოკლე ფაქტი CTA-ს ქვეშ დგას და მთელი ზოლი სრულ პირობებზე გადაჰყავს.

    ⚠ ციფრები `content/delivery-facts.ts`-იდან მოდის: იმავე მნიშვნელობებს
    მიწოდების იურიდიული დოკუმენტი (გვერდი და PDF) ხატავს. აქ ხელით ჩაწერისას
    ერთის შეცვლა მეორეს ჩუმად გააცრუებდა.
  */
  const assurances = [
    s.product.deliveryDays.replace("{days}", DELIVERY_FACTS.tbilisiDays),
    s.product.freeDelivery.replace("{amount}", formatPrice(DELIVERY_FACTS.freeFrom, locale)),
    s.product.officialWarranty,
  ];

  return (
    <>
      {/*
        ⚠ სვეტი განზრახ არ არის ორ მესამედზე გაფართოებული. ერთხელ 3:2-ად
        გავაკეთე („ფოტო პატარაა"), შემდეგ კი გავზომე ატვირთული ფაილები:
        ორიგინალები 550-640px-ია (მომწოდებლის საიტის მინიატიურები), ანუ
        730px-იან ჩარჩოში ბრაუზერი მათ ჭიმავს და ფოტო ბუნდოვანდება.
        608px თანაბარ სვეტში სურათი პრაქტიკულად 1:1-ია.

        ⚠ ეს ზღვარი მონაცემშია და არა განლაგებაში: როცა ბაზაში 1200px-ზე
        დიდი ფოტოები აიტვირთება, სვეტის გაფართოება ერთხაზიანი ცვლილებაა.
      */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* ── გალერეა ── */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-lg border border-border bg-surface">
            {images[activeImage] ? (
              <Image
                src={images[activeImage]}
                alt={title}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-contain p-2 sm:p-3"
                /*
                  ⚠ q_auto:good ატვირთულ ფაილს კიდევ ერთხელ კუმშავს (30 KB
                  JPEG → 3.3 KB WebP). ორიგინალები ისედაც პატარაა, ამიტომ
                  მთავარ ფოტოზე ხარისხს ვწევთ: 4.9 KB, ანუ 1.6 KB-ით მეტი.
                */
                quality={90}
                priority
              />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-muted">
                <ImageOff className="h-10 w-10" />
              </span>
            )}

            {hasDiscount && (
              <span className="absolute left-3 top-3 rounded-sm bg-danger px-2 py-1 text-xs font-semibold text-white">
                -{Math.round((1 - product.price! / product.oldPrice!) * 100)}%
              </span>
            )}

            {/*
              ისრები თავად ფოტოზე. მინიატიურების ზოლი რჩება, მაგრამ ის
              მთავარ ფოტოს ქვემოთაა და მობილურზე ვიზიტორს ხელი ისედაც
              სურათზე უდევს: გადაფურცვლა იქვე უნდა შეეძლოს.
              ბოლო ფოტოს შემდეგ პირველზე ბრუნდება, ანუ ღილაკი არასოდეს
              „კვდება" და მდგომარეობის ახსნა არ სჭირდება.
            */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveImage((i) => (i - 1 + images.length) % images.length)}
                  aria-label={s.product.prevImage}
                  className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/90 text-body shadow-sm transition-colors hover:border-accent hover:text-accent"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImage((i) => (i + 1) % images.length)}
                  aria-label={s.product.nextImage}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/90 text-body shadow-sm transition-colors hover:border-accent hover:text-accent"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="absolute bottom-3 right-3 rounded-full bg-surface/90 px-2 py-0.5 text-xs text-muted">
                  {activeImage + 1}/{images.length}
                </span>
              </>
            )}
          </div>

          {/*
            ერთფოტოიან პროდუქტზე ზოლი საერთოდ არ იხატება: ერთი მინიატიურა
            იმავე სურათისა უაზროა. კატალოგის ნახევარი სწორედ ასეთია
            (37 პროდუქტიდან 14-ს თითო ფოტო აქვს).

            ⚠ ოთხი სვეტი და არა ხუთი: მაქსიმუმი დღეს სამი ფოტოა, ანუ ხუთი
            სვეტი ორ ცარიელ უჯრას და საჭიროზე პატარა მინიატიურებს ტოვებდა.
          */}
          {images.length > 1 && (
            <ul className="mt-3 grid grid-cols-4 gap-2">
              {images.map((url, index) => (
                <li key={url}>
                  <button
                    onClick={() => setActiveImage(index)}
                    className={`relative block aspect-square w-full overflow-hidden rounded-md border bg-surface transition-colors ${
                      index === activeImage ? "border-accent" : "border-border hover:border-border-strong"
                    }`}
                    aria-label={`${title} · ${index + 1}`}
                    aria-current={index === activeImage}
                  >
                    <Image
                      src={url}
                      alt=""
                      fill
                      sizes="(max-width: 1024px) 25vw, 180px"
                      className="object-contain p-1"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── ინფორმაცია ── */}
        <div>
          {product.brand && (
            <p className="text-xs uppercase tracking-wide text-muted">{product.brand}</p>
          )}

          <h1 className="font-display mt-1 text-2xl text-ink lg:text-3xl">{displayCase(title)}</h1>

          <div className="mt-3 flex items-center gap-3">
            <span className={`text-sm ${product.inStock ? "text-success" : "text-muted"}`}>
              {product.inStock ? s.product.inStock : s.product.outOfStock}
            </span>
            {product.sku && (
              <span className="text-xs text-muted">
                {s.product.sku}: {product.sku}
              </span>
            )}
          </div>

          <div className="mt-5 flex items-baseline gap-3">
            {product.isNegotiable || product.price === null ? (
              <span className="text-xl font-semibold text-ink">{s.product.priceOnRequest}</span>
            ) : (
              <>
                <span className="text-3xl font-semibold text-ink">
                  {formatPrice(product.price, locale)}
                </span>
                {hasDiscount && (
                  <span className="text-base text-muted line-through">
                    {formatPrice(product.oldPrice!, locale)}
                  </span>
                )}
              </>
            )}
          </div>

          {/* ── CTA ── */}
          <div className="mt-6 space-y-2.5">
            {/*
              ⚠ ეს არის კალათის **ერთადერთი შესასვლელი** მთელ საიტზე.

              2026-09-17-მდე აქ ორივე რეჟიმზე ლიდ-ფორმა იხსნებოდა და
              `cart`-ზე მხოლოდ ხატულა ემატებოდა — ანუ კალათა, checkout და
              შეკვეთები აშენებული იყო, მაგრამ ნივთის ჩადება შეუძლებელი.

              ⚠ პირობები სერვერის წესებს იმეორებს (`lib/cart-rules.ts`):
              კატეგორია `cart` რეჟიმში, ფასი არსებობს, „შეთანხმებით" არ
              არის და მარაგშია. თუ რომელიმე არ სრულდება, ლიდ-ფორმა რჩება —
              თორემ ღილაკი ისეთ ნივთს დაამატებდა, რომელსაც სერვერი მაშინვე
              ამოაგდებდა.
            */}
            {canAddToCart ? (
              <>
                {inCart === 0 ? (
                  <button
                    onClick={handleAddToCart}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3.5 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
                  >
                    <ShoppingCart className="h-5 w-5" />
                    {s.product.addToCart}
                  </button>
                ) : (
                  <>
                    {/*
                      ⚠ როცა ნივთი უკვე კალათაშია, „დამატების" ღილაკი
                      **აღარ არსებობს** — მის ადგილს მრიცხველი იკავებს.
                      სწორედ ეს ღილაკი იწვევდა შემთხვევით დუბლირებას:
                      მყიდველი კალათიდან ბრუნდებოდა, იმავე წარწერას
                      ხედავდა და მეორედ აჭერდა.
                    */}
                    <div className="flex items-center justify-between gap-3 rounded-md border border-success bg-success-soft px-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-ink">
                        <Check className="h-4 w-4 shrink-0 text-success-strong" />
                        {s.product.inCartQty.replace("{n}", String(inCart))}
                      </span>

                      <span className="flex shrink-0 items-center overflow-hidden rounded-md border border-border bg-surface">
                        <button
                          type="button"
                          aria-label={`${s.cart.qty} −`}
                          onClick={() => setQty(product.id, inCart - 1)}
                          className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:bg-surface-alt hover:text-accent"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-9 px-1 text-center text-sm font-semibold text-ink">
                          {inCart}
                        </span>
                        <button
                          type="button"
                          aria-label={`${s.cart.qty} +`}
                          disabled={inCart >= maxQty}
                          onClick={() => setQty(product.id, inCart + 1)}
                          className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:bg-surface-alt hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </span>
                    </div>

                    <Link
                      href={`/${locale}/cart`}
                      className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3.5 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
                    >
                      <ShoppingCart className="h-5 w-5" />
                      {s.product.goToCart}
                    </Link>
                  </>
                )}

                {/*
                  შეთავაზების ფორმა `cart` რეჟიმზეც რჩება, მეორეხარისხოვნად:
                  ფასიან ნივთზეც ჩნდება კითხვები და ზარის ან ფორმის გზა
                  ყოველთვის უნდა იყოს ღია.
                */}
                <button
                  onClick={() => setLeadOpen(true)}
                  className="w-full rounded-md border border-border bg-surface px-6 py-3 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent"
                >
                  {s.product.requestQuote}
                </button>
              </>
            ) : (
              <button
                onClick={() => setLeadOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-6 py-3.5 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                {s.product.requestQuote}
              </button>
            )}

            {/*
              სამი არხი ერთ რიგში ვიწრო ეკრანზე არ ეტევა, ამიტომ `flex-wrap`
              და `basis` — ღილაკი ტექსტს არ ჭრის, საჭიროებისას ახალ ხაზზე გადადის.
            */}
            <div className="flex flex-wrap gap-2.5">
              {settings.phonePrimary && (
                <a
                  href={`tel:${settings.phonePrimary}`}
                  className="flex flex-1 basis-28 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 py-3 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent"
                >
                  <Phone className="h-4 w-4 shrink-0" />
                  {s.product.call}
                </a>
              )}
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-1 basis-28 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 py-3 text-sm font-medium text-body transition-colors hover:border-success hover:text-success"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  WhatsApp
                </a>
              )}
              {viberHref && (
                <a
                  href={viberHref}
                  className="flex flex-1 basis-28 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 py-3 text-sm font-medium text-body transition-colors hover:border-viber hover:text-viber"
                >
                  <ViberIcon className="h-4 w-4 shrink-0" />
                  Viber
                </a>
              )}
            </div>

            {/*
              ზოლი მთლიანად ბმულია: მობილურზე სამი ცალკე ბმული ერთმანეთს
              მიწებდებოდა და თითოეული შეხების სამიზნე პატარა იქნებოდა.

              ⚠ ფაქტები ერთ მდინარე ტექსტად წერია და არა სამ ცალკე ბლოკად:
              გაზომვით (390px) თითო ფაქტი 180-206px-ია, ანუ `flex-wrap` მათ
              სამ ცალკე ხაზზე დებდა. წერტილებით გაყოფილი ტექსტი ხაზს ბოლომდე
              ავსებს და ორ ხაზში თავსდება.
            */}
            <Link
              href={`/${locale}/delivery`}
              className="flex items-start gap-2 rounded-md border border-border bg-surface-alt px-3 py-2.5 text-xs leading-relaxed text-body transition-colors hover:border-accent"
            >
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span>{assurances.join(" · ")}</span>
            </Link>
          </div>

          {/* ── მახასიათებლები ── */}
          {product.specs && product.specs.length > 0 && (
            <div className="mt-8">
              <h2 className="text-base font-semibold text-ink">{s.product.specs}</h2>
              <div className="mt-3">
                <SpecSheet
                  blocks={product.specs.map((spec) => ({
                    kind: "row" as const,
                    label: t(spec.key, locale),
                    value: t(spec.value, locale),
                  }))}
                />
              </div>
            </div>
          )}

          {/*
            ── ვიდეო ──
            ჩნდება მხოლოდ მაშინ, თუ ბმული ამოცნობილია (იხ. lib/video-embed.ts):
            ამოუცნობ მისამართზე ცარიელი, გატეხილი iframe-ის ნაცვლად არაფერი იხატება.
            `loading="lazy"` განზრახაა — ვიდეო გვერდის ბოლოშია და პირველ ეკრანს
            არ უნდა დააყოვნოს.
          */}
          {video && (
            <div className="mt-8">
              <h2 className="text-base font-semibold text-ink">{s.product.video}</h2>
              <div className="mt-3 aspect-video overflow-hidden rounded-md border border-border bg-surface-alt">
                <iframe
                  src={video.src}
                  title={s.product.video}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="h-full w-full border-0"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {leadOpen && (
        <ProductLeadModal
          productId={product.id}
          productTitle={title}
          locale={locale}
          onClose={() => setLeadOpen(false)}
        />
      )}
    </>
  );
}
