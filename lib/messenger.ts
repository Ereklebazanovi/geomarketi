/**
 * ფეისბუქ გვერდის მისამართიდან Messenger-ის ბმული (`m.me`).
 *
 * პანელში ჩაწერილი მნიშვნელობა სხვადასხვა ფორმით მოდის: ციფრული ID,
 * მომხმარებლის სახელი ან სრული ბმული ბრაუზერიდან. ყველას ერთ ფორმამდე
 * დავიყვანთ, რომ ადმინს ფორმატის მიგნება არ დასჭირდეს.
 *
 * ⚠ `facebook.com/share/...` ბმულებს ვერ ვკითხულობთ: ისინი სერვერზე
 * გადამისამართდება და ID ბმულშივე არ წერია. ასეთზე ცარიელი ბრუნდება და
 * პანელი ამას ველის ქვეშ წერს. თორემ m.me-ს ბმული ჩუმად გატყდებოდა.
 */

const USERNAME = /^[A-Za-z0-9.-]{2,100}$/;
const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "web.facebook.com",
  "fb.com",
]);

/** გვერდის იდენტიფიკატორი `m.me/<id>`-სთვის; ვერ ამოცნობისას `""`. */
export function messengerPageId(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^\d+$/.test(value)) return value;
  if (USERNAME.test(value) && !value.includes(".com")) return value;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return "";
  }

  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "m.me" || host === "www.m.me") {
    return segments[0] && USERNAME.test(segments[0]) ? segments[0] : "";
  }

  if (!FACEBOOK_HOSTS.has(host)) return "";

  if (url.pathname === "/profile.php") {
    const id = url.searchParams.get("id") ?? "";
    return /^\d+$/.test(id) ? id : "";
  }

  // facebook.com/people/<სახელი>/<ID>/ — ახალი გვერდების ფორმატი
  if (segments[0] === "people") {
    const id = segments.find((part) => /^\d+$/.test(part));
    return id ?? "";
  }

  if (segments[0] === "pages") {
    const id = segments.find((part) => /^\d+$/.test(part));
    return id ?? "";
  }

  if (segments[0] === "share" || segments[0] === "sharer.php") return "";

  return segments[0] && USERNAME.test(segments[0]) ? segments[0] : "";
}

/**
 * Messenger-ის ბმული წინასწარ ჩაწერილი ტექსტით.
 *
 * ⚠ `text` პარამეტრს Meta ოფიციალურად აღწერს, მაგრამ messenger.com-ზე
 * იგნორირდება: 2026-11-13-ის ცოცხალ ტესტზე ლეპტოპიდან ჩატი ცარიელი
 * გაიხსნა. ამიტომ ტექსტი ბმულამდე კოპირდება (`InstallmentRequestModal`)
 * და განაცხადი მანამდე პანელშიც იწერება (`/api/leads`).
 */
export function messengerHref(pageId: string, text: string): string {
  return `https://m.me/${encodeURIComponent(pageId)}?text=${encodeURIComponent(text)}`;
}
