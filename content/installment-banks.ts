import type { LocalizedString } from "@/types";

/**
 * განვადება ოპერატორის გავლით: ლიბერთი და სკაპი (ყოფილი სვის კაპიტალი).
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
  /**
   * ⚠ ბაზაში ინახება (`leads.bankId`) და არ იცვლება სახელის შეცვლისას:
   * ძველი განაცხადები პანელში უცნობ კომპანიად გამოჩნდებოდა.
   */
  id: string;
  name: LocalizedString;
  /**
   * `ka` ქართულ გვერდზე, `en` ინგლისურსა და რუსულზე.
   *
   * ⚠ `height` თითოეულს თავისი აქვს: ლიბერთის ლოგო ორსტრიქონიანია და
   * ერთნაირ სიმაღლეზე მეორის გვერდით თითქმის ორჯერ პატარა ჩანდა.
   */
  logo: { ka: LogoFile; en: LogoFile; height: number } | null;
};

/*
  ⚠ ლოგოების წყარო (2026-11-13), ორივე კომპანიის საიტის სათაურიდან, უცვლელად:
  - ლიბერთი: libertybank.ge → `/m/i/logo-{ka,en}@2x.png` (გამჭვირვალე ფონი).
  - სკაპი: scapp.ge → `/themes/scapp_theme/src/assets/images/logo-scapp-{ka,en}.svg`.
    სვის კაპიტალმა სახელი სკაპად (Scapp) შეცვალა. პირველ ვერსიაში ძველი
    „swisscapital“ ლოგო გაზიარების სურათიდან იყო ამოჭრილი, ეს ჩანაცვლდა.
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
    // ⚠ id ძველი სახელით რჩება, იხ. `id`-ის კომენტარი ზემოთ
    id: "swisscapital",
    // რუსული გვერდი scapp.ge-ს არ აქვს, ამიტომ ლათინური ბრენდი
    name: { ka: "სკაპი", en: "Scapp", ru: "Scapp" },
    logo: {
      // ორივე SVG-ის viewBox: 0 0 194 38.5
      ka: { src: "/banks/scapp-ka.svg", ratio: 194 / 38.5 },
      en: { src: "/banks/scapp-en.svg", ratio: 194 / 38.5 },
      height: 22,
    },
  },
];
