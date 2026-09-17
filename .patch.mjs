import fs from "node:fs";
export function patch(file, edits) {
  const original = fs.readFileSync(file, "utf8");
  const crlf = original.includes("\r\n");
  let s = crlf ? original.replace(/\r\n/g, "\n") : original;
  for (const [from, to] of edits) {
    const hit = from instanceof RegExp ? from.test(s) : s.includes(from);
    if (!hit) throw new Error(`${file}: ღუზა ვერ მოიძებნა →\n${String(from).slice(0, 160)}`);
    s = s.replace(from, to);
  }
  fs.writeFileSync(file, crlf ? s.replace(/\n/g, "\r\n") : s);
  console.log(`✓ ${file} — ${edits.length} ცვლილება`);
}
