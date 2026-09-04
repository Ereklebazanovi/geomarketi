/**
 * პროდუქტის ვიდეოს ბმულის ამოცნობა და embed-ის მისამართად გადაქცევა.
 *
 * ორი წყარო: YouTube და Facebook. Facebook განზრახ არის აქ და არა მხოლოდ
 * YouTube: საქართველოში მცირე ბიზნესის ვიდეო ჩვეულებრივ FB-ის გვერდზეა
 * და არა YouTube-ის არხზე.
 *
 * ⚠ ფუნქცია სუფთაა (ქსელს არ ეკითხება), რომ იგივე შემოწმება მუშაობდეს
 * ორივე მხარეს: ადმინში ბმულის აკრეფისთანავე და საჯარო გვერდზე
 * რენდერისას. ამოუცნობ ბმულზე `null` ბრუნდება და გვერდი ვიდეოს ბლოკს
 * საერთოდ არ ხატავს, გატეხილი iframe-ის ნაცვლად.
 */

export type VideoEmbed = {
  provider: "youtube" | "facebook";
  /** iframe-ის `src` */
  src: string;
};

/** YouTube-ის ვიდეოს იდენტიფიკატორი ყოველთვის 11 სიმბოლოა. */
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "web.facebook.com",
  "fb.watch",
  "www.fb.watch",
]);

/** `youtu.be/ID`, `/watch?v=ID`, `/shorts/ID`, `/embed/ID` — ოთხივე ფორმა. */
function youtubeId(url: URL): string | null {
  if (url.hostname === "youtu.be" || url.hostname === "www.youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return YT_ID.test(id) ? id : null;
  }

  const fromQuery = url.searchParams.get("v");
  if (fromQuery && YT_ID.test(fromQuery)) return fromQuery;

  const segments = url.pathname.split("/").filter(Boolean);
  const marker = segments.findIndex((s) => s === "shorts" || s === "embed" || s === "live");
  if (marker !== -1) {
    const id = segments[marker + 1];
    if (id && YT_ID.test(id)) return id;
  }

  return null;
}

export function videoEmbed(raw: string | undefined | null): VideoEmbed | null {
  const value = raw?.trim();
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase();

  if (YOUTUBE_HOSTS.has(host)) {
    const id = youtubeId(url);
    return id ? { provider: "youtube", src: `https://www.youtube.com/embed/${id}` } : null;
  }

  if (FACEBOOK_HOSTS.has(host)) {
    /*
      FB-ის ვიდეოს ბმულები მრავალფეროვანია (`/watch/?v=`, `/USER/videos/ID`,
      `fb.watch/XXX`), ამიტომ იდენტიფიკატორს არ ვშლით: plugin თვითონ იღებს
      სრულ მისამართს `href`-ში. `show_text=false` მხოლოდ ვიდეოს ტოვებს,
      აღწერისა და კომენტარების გარეშე.
    */
    const href = encodeURIComponent(url.toString());
    return {
      provider: "facebook",
      src: `https://www.facebook.com/plugins/video.php?href=${href}&show_text=false`,
    };
  }

  return null;
}
