import type { LocalizedString } from "@/types";

/**
 * განვადება ოპერატორის გავლით: ლიბერთი და სვის კაპიტალი.
 *
 * ⚠ Credo-სგან განსხვავებით ამ კომპანიებს ონლაინ პლატფორმა არ აქვთ:
 * ოპერატორი ინვოისს ხელით ავსებს და მყიდველს უგზავნის (ზურაბის ვოისი,
 * 2026-11-12). ამიტომ ლოგოზე დაჭერით checkout-ზე კი არ გადავდივართ,
 * არამედ მოკლე განაცხადი იხსნება (`InstallmentRequestModal`). ის პანელში
 * იწერება და ოპერატორთან Messenger-ს ხსნის ყველა მონაცემით.
 *
 * ⚠ ფორმა ზურაბის მოთხოვნაა (2026-11-13): პირადი ნომერი და სახელი-გვარი
 * წინასწარ უნდა მოვიდეს, რომ ოპერატორს ცალკე გამოკითხვა არ დასჭირდეს.
 */

type LogoFile = {
  src: string;
  /** სიგანე / სიმაღლე ფაილიდან. გარეშე `next/image` ლოგოს დაამახინჯებდა */
  ratio: number;
};

export type OperatorInstallmentBank = {
  id: string;
  name: LocalizedString;
  /**
   * `ka` ქართულ გვერდზე, `en` ინგლისურსა და რუსულზე.
   *
   * ⚠ `height` თითოეულს თავისი აქვს: ლიბერთის ლოგო ორსტრიქონიანია და
   * ერთნაირ სიმაღლეზე სვის კაპიტალის გვერდით თითქმის ორჯერ პატარა ჩანდა.
   * სიმაღლეები ისეა შერჩეული, რომ ორივე ღილაკში სიგანე ~90px იყოს.
   */
  logo: { ka: LogoFile; en: LogoFile; height: number } | null;
};

/*
  ⚠ ლოგოების წყარო (2026-11-13):
  - ლიბერთი: libertybank.ge-ს სათაურის ფაილები (`/m/i/logo-{ka,en}@2x.png`),
    უცვლელად, გამჭვირვალე ფონით.
  - სვის კაპიტალი: მათი საიტის სათაურში დღეს „scapp“ წერია (აპლიკაციის
    ბრენდი), მყიდველი და ზურაბი კი კომპანიას „სვის კაპიტალს“ ეძახიან.
    „swisscapital“ ლოგო მხოლოდ მათ გაზიარების სურათშია
    (`scapp.ge/.../og-swisscap.png`), ნაცრისფერ ფონზე. ფონი მოშორებულია და
    ლოგო ამოჭრილია, ფერები არ შეცვლილა.
  ბანკებისგან ოფიციალური ფაილები თუ მოვა, აქ მხოლოდ `src`/`ratio` იცვლება.
*/
export const OPERATOR_INSTALLMENT_BANKS: OperatorInstallmentBank[] = [
  {
    id: "liberty",
    name: { ka: "ლიბერთი ბანკი", en: "Liberty Bank", ru: "Либерти Банк" },
    logo: {
      ka: { src: "/banks/liberty-ka.png", ratio: 290 / 86 },
      en: { src: "/banks/liberty-en.png", ratio: 293 / 86 },
      height: 26,
    },
  },
  {
    id: "swisscapital",
    name: { ka: "სვის კაპიტალი", en: "Swiss Capital", ru: "Свисс Капитал" },
    logo: {
      ka: { src: "/banks/swiss-capital.png", ratio: 818 / 160 },
      en: { src: "/banks/swiss-capital.png", ratio: 818 / 160 },
      height: 18,
    },
  },
];
