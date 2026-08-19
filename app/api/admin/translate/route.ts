import { verifyAdmin } from "@/lib/firebase-admin";

/**
 * ავტო-თარგმანი MyMemory API-ით.
 *
 * ლოგიკა (chunking + entity-ების დეკოდირება) გატესტილია ძველ პროექტში.
 * ერთი განსხვავებაა: აქ ადმინობა მოწმდება — თორემ route უფასო თარგმანის
 * საჯარო პროქსია და კვოტას სხვა დაგვიხარჯავს.
 */

const MAX_CHARS = 450;

/** ტექსტს ჭრის ≤ MAX_CHARS ნაწილებად აბზაცების სტრუქტურის შენარჩუნებით. */
function splitIntoChunks(text: string): Array<{ chunk: string; sep: string }> {
  const result: Array<{ chunk: string; sep: string }> = [];
  const paragraphs = text.split(/(\n\n+)/);

  let current = "";
  let currentSep = "";

  const flush = (sep: string) => {
    if (current) result.push({ chunk: current, sep });
    current = "";
    currentSep = sep;
  };

  for (const part of paragraphs) {
    // გამყოფი — არ ითარგმნება, უცვლელად ინახება
    if (/^\n\n+$/.test(part)) {
      flush(part);
      continue;
    }

    // ზედმეტად გრძელი ხაზი — ვჭრით წინადადებების საზღვრებზე
    if (part.length > MAX_CHARS) {
      flush(currentSep);
      const sentences = part.split(/(?<=[.!?])\s+/);
      let buf = "";
      for (const s of sentences) {
        const candidate = buf ? `${buf} ${s}` : s;
        if (candidate.length > MAX_CHARS) {
          if (buf) result.push({ chunk: buf, sep: "" });
          // ერთი წინადადებაც კი > MAX_CHARS: ვჭრით სიტყვის საზღვარზე
          if (s.length > MAX_CHARS) {
            let rem = s;
            while (rem.length > MAX_CHARS) {
              const cut = rem.lastIndexOf(" ", MAX_CHARS);
              const at = cut > 0 ? cut : MAX_CHARS;
              result.push({ chunk: rem.slice(0, at), sep: "" });
              rem = rem.slice(at).trimStart();
            }
            buf = rem;
          } else {
            buf = s;
          }
        } else {
          buf = candidate;
        }
      }
      if (buf) current = buf;
      continue;
    }

    const candidate = current ? `${current}\n${part}` : part;
    if (candidate.length > MAX_CHARS) {
      flush(currentSep);
      current = part;
    } else {
      current = candidate;
    }
  }

  if (current) result.push({ chunk: current, sep: "" });
  return result.filter((r) => r.chunk.trim().length > 0);
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#10;/g, "\n")
    .replace(/&#13;/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

const MYMEMORY_WARNING_RE = /^MYMEMORY\.COM[^.]*?\.\s*/i;

async function translateChunk(text: string, langpair: string, email: string): Promise<string> {
  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", text);
  url.searchParams.set("langpair", langpair);
  if (email) url.searchParams.set("de", email);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);

  const data = await res.json();
  const raw: string = data.responseData?.translatedText ?? "";
  if (!raw) throw new Error("Empty translation response");
  return decodeHtmlEntities(raw.replace(MYMEMORY_WARNING_RE, ""));
}

export async function POST(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const { text, from, to } = body ?? {};

  if (typeof text !== "string" || !text.trim() || !from || !to) {
    return Response.json({ error: "პარამეტრები აკლია" }, { status: 400 });
  }

  const email = process.env.MYMEMORY_EMAIL ?? "";
  const langpair = `${from}|${to}`;
  const parts = splitIntoChunks(text);

  try {
    const translated = await Promise.all(
      parts.map(({ chunk }) => translateChunk(chunk, langpair, email)),
    );
    // ვაერთებთ ორიგინალი გამყოფებით (აბზაცები რჩება)
    const result = parts.map(({ sep }, i) => translated[i] + sep).join("");
    return Response.json({ translated: result });
  } catch (err) {
    console.error("[translate]", err);
    return Response.json({ error: "თარგმანის სერვისი მიუწვდომელია" }, { status: 502 });
  }
}
