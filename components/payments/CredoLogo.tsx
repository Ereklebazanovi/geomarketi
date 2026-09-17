import Image from "next/image";

/**
 * კრედო ბანკის ოფიციალური ლოგო.
 *
 * ⚠ ერთ ადგილას განზრახ: ლოგო სამ სხვადასხვა ეკრანზე ჩანს (checkout,
 * შეკვეთის საჯარო გვერდი, პანელი). ფაილის ან ზომების შეცვლისას ერთი
 * ფაილის რედაქტირება უნდა კმაროდეს.
 *
 * ⚠ პროპორცია ფაილის `viewBox`-იდანაა: 380.74 × 68.94 ≈ 5.52 : 1.
 * `width`/`height` ამ თანაფარდობას უნდა ინარჩუნებდეს, თორემ `next/image`
 * ლოგოს დაამახინჯებს — ბანკის სასაქონლო ნიშნის დამახინჯება კი
 * გამოყენების პირობების დარღვევაა.
 *
 * ⚠ `alt` ცარიელია, როცა გვერდზე ბანკის სახელი ისედაც წერია — მაშინ ლოგო
 * დეკორატიულია და ეკრანის წამკითხველს ორჯერ არ უნდა წაუკითხოს.
 */

/** ორიგინალის თანაფარდობა — `public/banks/credo.svg` → viewBox. */
const RATIO = 380.74 / 68.94;

export default function CredoLogo({
  height = 20,
  alt = "",
  className = "",
}: {
  /** სიმაღლე პიქსელებში; სიგანე პროპორციულად ითვლება */
  height?: number;
  alt?: string;
  className?: string;
}) {
  return (
    <Image
      src="/banks/credo.svg"
      alt={alt}
      width={Math.round(height * RATIO)}
      height={height}
      className={`w-auto ${className}`}
      style={{ height }}
    />
  );
}
