/**
 * პროდუქტის ვიდეოს ბმულის ამოცნობა.
 *
 * ორი წყარო: YouTube და Facebook. Facebook განზრახ არის აქ და არა მხოლოდ
 * YouTube: საქართველოში მცირე ბიზნესის ვიდეო ჩვეულებრივ FB-ის გვერდზეა
 * და არა YouTube-ის არხზე.
 *
 * ⚠ **YouTube ჩაშენდება, Facebook ღილაკად ჩანს** (2026-11-13).
 * ადრე FB-საც iframe-ით ვაშენებდით (`plugins/video.php`) და ცოცხალ
 * საიტზე ყველა FB ვიდეოს ადგილას „Video Unavailable“ ეწერა. ორი მიზეზი:
 *   1. პანელში ვიდეოს კი არა, პროფილის ბმულები იყო ჩაწერილი
 *      (`profile.php?id=…`), და ძველი ამომცნობი ნებისმიერ FB ბმულს
 *      „ვიდეოდ“ თვლიდა;
 *   2. ნამდვილი FB ვიდეოც მხოლოდ საჯარო **გვერდის** ვიდეოა ჩასმადი.
 *      პროფილის, პირადი ან შეზღუდული ვიდეო იგივე შეცდომას აჩვენებს, ჩვენ
 *      კი ამას წინასწარ ვერ ვიგებთ (iframe სხვა დომენიდანაა).
 * ღილაკი არასოდეს აჩვენებს შეცდომას: FB ბმულს მომხმარებლის ბრაუზერი
 * ხსნის, სადაც ის ფეისბუქზე უკვე შესულია.
 *
 * ⚠ ფუნქცია სუფთაა (ქსელს არ ეკითხება), რომ იგივე შემოწმება მუშაობდეს
 * ორივე მხარეს: ადმინში ბმულის აკრეფისთანავე და საჯარო გვერდზე
 * რენდერისას. ამოუცნობ ბმულზე `null` ბრუნდება და გვერდი ვიდეოს ბლოკს
 * საერთოდ არ ხატავს. FB-ის პროფილი/გვერდი ამოუცნობი არ არის: ის ღილაკს
 * იძლევა სხვა წარწერით (`target: "page"`).
 */

export type VideoEmbed =
  | {
      provider: "youtube";
      kind: "embed";
      /** iframe-ის `src` */
      src: string;
    }
  | {
      provider: "facebook";
      kind: "link";
      /** ბმული ახალ ჩანართში გასახსნელად */
      href: string;
      /**
       * `video` — კონკრეტული ვიდეო; `page` — პროფილი/გვერდი/პოსტი.
       * ღილაკის წარწერა ამაზეა დამოკიდებული, რომ მყიდველს ის დახვდეს,
       * რასაც წარწერა ჰპირდება.
       */
      target: "video" | "page";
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

/**
 * FB ბმული ვიდეოსია თუ არა.
 *
 * ვიდეო:   `/watch?v=ID`, `/video.php?v=ID`, `/USER/videos/ID`, `/reel/ID`,
 *          `/share/v/…` და `/share/r/…` (ვიდეოს/რილსის გაზიარება), `fb.watch/…`.
 * არა:     `profile.php?id=…`, გვერდის მისამართი, `/share/…` ტიპის გარეშე
 *          (პროფილის გაზიარება) და `/share/p/…` (პოსტი).
 *
 * ⚠ `/share/v|r/` გადამისამართებაა და ID-ს არ შეიცავს. ბრაუზერი მას თვითონ
 * გახსნის, ამიტომ ღილაკისთვის საკმარისია.
 */
function isFacebookVideo(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "fb.watch" || host === "www.fb.watch") return segments.length > 0;

  const first = segments[0]?.toLowerCase() ?? "";
  if (first === "watch" || first === "video.php") return Boolean(url.searchParams.get("v"));
  if (first === "reel" || first === "reels") return Boolean(segments[1]);
  if (first === "share") {
    const type = segments[1]?.toLowerCase();
    return (type === "v" || type === "r") && Boolean(segments[2]);
  }

  // /USER/videos/ID ან /USER/videos/სათაური/ID
  const videos = segments.findIndex((s) => s.toLowerCase() === "videos");
  return videos > 0 && segments.slice(videos + 1).some((s) => /^\d+$/.test(s));
}

function parse(raw: string | undefined | null): URL | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

export function videoEmbed(raw: string | undefined | null): VideoEmbed | null {
  const url = parse(raw);
  if (!url) return null;

  const host = url.hostname.toLowerCase();

  if (YOUTUBE_HOSTS.has(host)) {
    const id = youtubeId(url);
    return id ? { provider: "youtube", kind: "embed", src: `https://www.youtube.com/embed/${id}` } : null;
  }

  if (FACEBOOK_HOSTS.has(host)) {
    /*
      ⚠ პროფილის/გვერდის ბმულიც ღილაკს იძლევა („ვიდეოები Facebook-ზე“).
      პირველ ვერსიაში ასეთზე `null` ბრუნდებოდა და 7 პროდუქტს ვიდეოს ბლოკი
      საერთოდ გაუქრა, ფაუნდერს კი ბმული მაინც უნდოდა (2026-11-13).
    */
    // https-ზე გადაყვანა: http ბმული ბრაუზერში გაფრთხილებას აჩვენებდა
    url.protocol = "https:";
    return {
      provider: "facebook",
      kind: "link",
      href: url.toString(),
      target: isFacebookVideo(url) ? "video" : "page",
    };
  }

  return null;
}

/**
 * FB-ის ბმულია, მაგრამ არა ვიდეოსი (პროფილი, გვერდი, პოსტი).
 *
 * პანელისთვის: ადმინს ვეუბნებით, რომ ბმული იმუშავებს, მაგრამ მყიდველს
 * გვერდს გაუხსნის და არა ვიდეოს, და საიდან აიღოს კონკრეტული ვიდეოს ბმული.
 * სწორედ ასეთი ბმულები იდო 7 პროდუქტზე (2026-11-13).
 */
export function isFacebookNonVideo(raw: string | undefined | null): boolean {
  const url = parse(raw);
  return url !== null && FACEBOOK_HOSTS.has(url.hostname.toLowerCase()) && !isFacebookVideo(url);
}
