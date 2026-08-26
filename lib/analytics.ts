/**
 * GA4-ისა და Search Console-ის იდენტიფიკატორები.
 *
 * ორივე გარემოს ცვლადიდან მოდის და ორივე **არასავალდებულოა**: სანამ
 * მნიშვნელობა არ არის, საიტი ზუსტად ისე იქცევა, როგორც აქამდე — არც
 * სკრიპტი იდება, არც მეტა-ტეგი. ანუ კოდი უკვე ადგილზეა და ზურაბის
 * იდენტიფიკატორების მოსვლისას მხოლოდ Vercel-ზე ცვლადის შევსება რჩება,
 * ხელახალი დეველოპმენტის გარეშე.
 *
 * ⚠ `??` აქ საკმარისი არ არის — იგივე ხაფანგი, რაც `lib/site.ts`-შია
 * აღწერილი: Vercel-ზე ცვლადი შეიძლება არსებობდეს ცარიელი მნიშვნელობით
 * (მაგ. თუ სახელები `.env.example`-იდან შეიქმნა). `?? "..."` ასეთს ვერ
 * დაიჭერს და შედეგად ცარიელი `<meta content="">` ან გატეხილი
 * `gtag/js?id=` მოთხოვნა წავიდოდა.
 */

/**
 * GA4-ის measurement ID ყოველთვის `G-` პრეფიქსით იწყება.
 *
 * ⚠ ფორმატს ვამოწმებთ განზრახ: აკრეფის შეცდომა ან შემთხვევით ჩასმული
 * სხვა იდენტიფიკატორი (მაგ. GTM-XXXX ან UA-XXXX) მდუმარედ გატეხილ
 * ანალიტიკას მოგვცემდა — სკრიპტი ჩაიდებოდა, მონაცემი კი არსად წავიდოდა
 * და ამას თვეობით ვერავინ შეამჩნევდა. სჯობს საერთოდ არ ჩაიდოს.
 */
const GA_ID_PATTERN = /^G-[A-Z0-9]{4,}$/i;

function resolveGaId(): string | null {
  const raw = process.env.NEXT_PUBLIC_GA_ID?.trim();
  if (!raw) return null;

  if (!GA_ID_PATTERN.test(raw)) {
    console.warn(`[analytics] NEXT_PUBLIC_GA_ID არასწორი ფორმატისაა (მოსალოდნელია G-XXXXXXXXXX): ${raw}`);
    return null;
  }

  return raw;
}

/**
 * Search Console-ის დამადასტურებელი კოდი.
 *
 * ⚠ Google-ი ამ კოდს მთელი `<meta>` ტეგის სახით აძლევს მომხმარებელს და
 * ცვლადში ხშირად სწორედ ტეგი ჩაისმება ხოლმე, და არა შიგთავსი. ასეთ
 * შემთხვევაში ტეგი ტეგში ჩაიდგმებოდა და დადასტურება ჩავარდებოდა.
 * ამიტომ `content="..."`-ს თვითონ ამოვიღებთ, თუ ის იქ არის.
 */
function resolveGscToken(): string | null {
  const raw = process.env.NEXT_PUBLIC_GSC_VERIFICATION?.trim();
  if (!raw) return null;

  const fromTag = raw.match(/content=["']([^"']+)["']/i);
  const token = (fromTag?.[1] ?? raw).trim();

  return token || null;
}

export const GA_ID = resolveGaId();
export const GSC_VERIFICATION = resolveGscToken();
