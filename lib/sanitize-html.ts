/**
 * ბლოგის HTML-ის გაწმენდა გამოტანამდე.
 *
 * ⚠ რატომ, თუ `blog`-ში ჩაწერა მხოლოდ ადმინს შეუძლია: Firestore-ის წესები
 * იცავს იმისგან, რომ უცხომ ჩაწეროს, მაგრამ არა იმისგან, რომ მენეჯერის
 * ანგარიში მოიპაროს ან სადმე დაკოპირებული ტექსტი შემთხვევით ჩასვას
 * `<script>`-ით. საიტზე გამოტანილი HTML ბრაუზერში სრული უფლებით სრულდება,
 * ანუ ერთი ასეთი ჩასმა ვიზიტორების სესიებს დააზარალებდა.
 *
 * ეს არ არის სრული სანიტაიზერი და არც უნდა იყოს: ბლოგის რედაქტორი
 * მარტივ ფორმატირებას გულისხმობს. საშიში ელემენტები და ატრიბუტები იჭრება,
 * დანარჩენი უცვლელად რჩება.
 */

/** ტეგები, რომლებიც შიგთავსთან ერთად სრულად იშლება. */
const FORBIDDEN_TAGS = ["script", "style", "iframe", "object", "embed", "form", "link", "meta"];

export function sanitizeHtml(html: string): string {
  if (!html) return "";

  let out = html;

  // ტეგი შიგთავსითურთ
  for (const tag of FORBIDDEN_TAGS) {
    out = out.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, "gi"), "");
    // დაუხურავი ან თვითდახურვადი ვარიანტიც
    out = out.replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi"), "");
  }

  // on* დამმუშავებლები: onclick="...", onerror='...', onload=...
  out = out.replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "");
  out = out.replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "");
  out = out.replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "");

  // javascript: და data: სქემები ბმულებსა და სურათებში
  out = out.replace(/\s(href|src)\s*=\s*"\s*(javascript|data):[^"]*"/gi, "");
  out = out.replace(/\s(href|src)\s*=\s*'\s*(javascript|data):[^']*'/gi, "");

  return out;
}
