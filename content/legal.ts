// ⚠ ფარდობითი გზა და `.ts` განზრახაა: ამ ფაილს `scripts/build-legal-pdf.mts`-იც
// კითხულობს, node-ს კი `@/`-ის რუკა არ აქვს (იხ. tsconfig-ის კომენტარი)
import { DELIVERY_FACTS } from "./delivery-facts.ts";
import type { LocalizedString } from "@/types";

/**
 * იურიდიული გვერდების ტექსტები.
 *
 * ცალკე მოდულშია და არა ui-strings-ში: ესენი მრავალაბზაციანი დოკუმენტებია
 * და ინტერფეისის სტრიქონებს შორის მათი დაკარგვა ადვილია.
 *
 * ⚠ კომპანიის რეკვიზიტები (ტელეფონი, ელფოსტა, მისამართი) აქ არ წერია —
 * ისინი settings/general-იდან ჩაისმის §10.9-ის მიხედვით.
 *
 * ⚠ ტექსტი ეყრდნობა „მომხმარებლის უფლებების დაცვის შესახებ“ საქართველოს
 * კანონს (დისტანციური ხელშეკრულება, 14 დღიანი უპირობო დაბრუნება).
 * გაშვებამდე იურისტმა უნდა დაადასტუროს, განსაკუთრებით მიწოდების ვადები
 * და გარანტიის პირობები, რომლებიც კონკრეტულ მომწოდებლებზეა დამოკიდებული.
 */

export type LegalSection = {
  heading: LocalizedString;
  /** თითო ელემენტი, ერთი აბზაცი; "• "-ით დაწყებული ჩამონათვალია */
  body: LocalizedString[];
};

export type LegalDocument = {
  slug: "terms" | "returns" | "warranty" | "delivery" | "privacy";
  title: LocalizedString;
  intro: LocalizedString;
  sections: LegalSection[];
};

/** ბოლო განახლების თარიღი, ბანკის განაცხადში ხშირად ითხოვენ */
/*
  ⚠ თარიღის შეცვლა ორ რამეს იწვევს და ორივე განზრახია:
  1. ახალი ლიდები და შეკვეთები ამ ვერსიაზე დათანხმებულად ჩაიწერება
     (`Lead.termsVersion`, `OrderCustomer.termsVersion`) — ძველი ჩანაწერები
     ხელუხლებელი რჩება, ანუ ვინ რას დაეთანხმა, დგინდება;
  2. **`npm run build:legal` ხელახლა უნდა გაეშვას** — PDF-ები ტექსტს
     თავისთვის ინახავს და მათ გარეშე გვერდი და ჩამოსატვირთი დოკუმენტი
     ერთმანეთს დაშორდება.
*/
export const LEGAL_UPDATED_AT = "2026-11-13"; // პირადი ნომერი განვადების განაცხადში

const TERMS: LegalDocument = {
  slug: "terms",
  title: {
    ka: "წესები და პირობები",
    en: "Terms and Conditions",
    ru: "Правила и условия",
  },
  intro: {
    ka: "წინამდებარე დოკუმენტი წარმოადგენს geomarti.ge ვებგვერდით სარგებლობის წესებსა და პირობებს, რომელიც ორმხრივად მავალდებულებელი ხელშეკრულებაა მომხმარებელსა და შპს „გეო გრუპს“ შორის. ვებგვერდზე შეკვეთის გაფორმებით მომხმარებელი ადასტურებს, რომ სრულად ეთანხმება წინამდებარე პირობებს, კონფიდენციალურობის პოლიტიკასა და დაბრუნების წესებს.",
    en: "This document sets out the terms and conditions for using the geomarti.ge website and constitutes a mutually binding agreement between the customer and Geo Group LLC. By placing an order on the website, the customer confirms full acceptance of these terms, the privacy policy and the return policy.",
    ru: "Настоящий документ представляет собой правила и условия пользования сайтом geomarti.ge и является взаимно обязывающим соглашением между покупателем и ООО «Гео Групи». Оформляя заказ на сайте, покупатель подтверждает полное согласие с настоящими условиями, политикой конфиденциальности и правилами возврата.",
  },
  sections: [
    {
      heading: {
        ka: "1. ტერმინთა განმარტება",
        en: "1. Definitions",
        ru: "1. Определение терминов",
      },
      body: [
        {
          ka: "• კომპანია („ჩვენ“): შპს „გეო გრუპი“, საიდენტიფიკაციო კოდი 440891670. სრული იურიდიული რეკვიზიტები მოცემულია ამ გვერდის ბოლოს.",
          en: "• The Company (\"we\"): Geo Group LLC, identification code 440891670. Full legal details are given at the bottom of this page.",
          ru: "• Компания («мы»): ООО «Гео Групи», идентификационный код 440891670. Полные юридические реквизиты приведены внизу этой страницы.",
        },
        {
          ka: "• მომხმარებელი: 18 წელს მიღწეული ქმედუნარიანი ფიზიკური პირი ან იურიდიული პირი, რომელიც სარგებლობს ვებგვერდით.",
          en: "• The Customer: a legally capable individual aged 18 or over, or a legal entity, using the website.",
          ru: "• Покупатель: дееспособное физическое лицо, достигшее 18 лет, либо юридическое лицо, пользующееся сайтом.",
        },
        {
          ka: "• ვებგვერდი: ინტერნეტ-მაღაზია geomarti.ge.",
          en: "• The Website: the online store geomarti.ge.",
          ru: "• Сайт: интернет-магазин geomarti.ge.",
        },
      ],
    },
    {
      heading: {
        ka: "2. შეკვეთა და ხელშეკრულების დადება",
        en: "2. Orders and conclusion of the contract",
        ru: "2. Заказ и заключение договора",
      },
      body: [
        {
          ka: "შეკვეთის გაფორმებისას მომხმარებელი უთითებს სახელს, საკონტაქტო ტელეფონსა და მიწოდების მისამართს.",
          en: "When placing an order, the customer provides their name, contact phone number and delivery address.",
          ru: "При оформлении заказа покупатель указывает имя, контактный телефон и адрес доставки.",
        },
        {
          ka: "ნასყიდობის ხელშეკრულება დადებულად ითვლება შეკვეთის გაფორმებისა და კომპანიის მიერ მისი დადასტურების მომენტიდან.",
          en: "The contract of sale is considered concluded from the moment the order is placed and confirmed by the Company.",
          ru: "Договор купли-продажи считается заключённым с момента оформления заказа и его подтверждения Компанией.",
        },
        {
          ka: "მომხმარებელი პასუხისმგებელია მითითებული საკონტაქტო და მიწოდების მონაცემების სისწორეზე.",
          en: "The customer is responsible for the accuracy of the contact and delivery details provided.",
          ru: "Покупатель несёт ответственность за достоверность указанных контактных данных и адреса доставки.",
        },
      ],
    },
    {
      heading: {
        ka: "3. ფასები და ანგარიშსწორება",
        en: "3. Prices and payment",
        ru: "3. Цены и расчёты",
      },
      body: [
        {
          ka: "ვებგვერდზე ყველა ფასი მოცემულია საქართველოს ეროვნულ ვალუტაში (ლარი, ₾) და მოიცავს კანონმდებლობით გათვალისწინებულ ყველა გადასახადს, დღგ-ს ჩათვლით.",
          en: "All prices on the website are shown in the national currency of Georgia (Lari, ₾) and include all taxes required by law, including VAT.",
          ru: "Все цены на сайте указаны в национальной валюте Грузии (лари, ₾) и включают все предусмотренные законодательством налоги, в том числе НДС.",
        },
        {
          ka: "ცალკეულ კატეგორიაში (კოტეჯები, აუზები, ინდუსტრიული დანადგარები, ავეჯი, აგროტექნიკა) ფასი ინდივიდუალურად განისაზღვრება. ასეთ შემთხვევაში საიტზე ხელმისაწვდომია შეთავაზების მოთხოვნის ფორმა.",
          en: "In certain categories (cottages, pools, industrial equipment, furniture, agricultural machinery) pricing is individual. For these, a quote request form is available on the site.",
          ru: "В отдельных категориях (коттеджи, бассейны, промышленное оборудование, мебель, сельхозтехника) цена определяется индивидуально. Для них на сайте доступна форма запроса предложения.",
        },
        {
          ka: "პროდუქციის ფოტოები საილუსტრაციოა. ფერი და დეტალები შეიძლება უმნიშვნელოდ განსხვავდებოდეს ეკრანის პარამეტრებიდან გამომდინარე, ტექნიკური მახასიათებლები კი მითითებულია პროდუქტის გვერდზე.",
          en: "Product photos are for illustration. Colour and details may differ slightly depending on screen settings; technical specifications are listed on the product page.",
          ru: "Фотографии товаров являются иллюстративными. Цвет и детали могут незначительно отличаться в зависимости от настроек экрана, технические характеристики указаны на странице товара.",
        },
        {
          ka: "ანგარიშსწორება შესაძლებელია:",
          en: "Payment can be made:",
          ru: "Оплата возможна:",
        },
        {
          ka: "• უნაღდო ანგარიშსწორებით, საბანკო ბარათით (Visa, Mastercard)",
          en: "• By bank card (Visa, Mastercard)",
          ru: "• Безналичным расчётом, банковской картой (Visa, Mastercard)",
        },
        {
          ka: "• საბანკო განვადებით (საქართველოს ბანკი, თიბისი ბანკი, კრედო ბანკი)",
          en: "• By bank instalment plan (Bank of Georgia, TBC Bank, Credo Bank)",
          ru: "• Банковской рассрочкой (Банк Грузии, ТБС Банк, Кредо Банк)",
        },
        {
          ka: "• საბანკო გადარიცხვით, ინვოისის საფუძველზე",
          en: "• By bank transfer, on the basis of an invoice",
          ru: "• Банковским переводом, на основании инвойса",
        },
        {
          ka: "• ნაღდი ან უნაღდო ანგარიშსწორებით კურიერთან, ნივთის ჩაბარებისას",
          en: "• In cash or by card to the courier, on delivery of the item",
          ru: "• Наличным или безналичным расчётом курьеру при получении товара",
        },
        {
          ka: "ონლაინ გადახდისას ბარათის მონაცემები მუშავდება ბანკის დაცულ გვერდზე. კომპანიას საბანკო ბარათის სრულ მონაცემებზე წვდომა არ აქვს.",
          en: "For online payments, card details are processed on the bank's secure page. The Company has no access to full bank card details.",
          ru: "При онлайн-оплате данные карты обрабатываются на защищённой странице банка. Компания не имеет доступа к полным данным банковской карты.",
        },
      ],
    },
    {
      heading: {
        ka: "4. პასუხისმგებლობის შეზღუდვა",
        en: "4. Limitation of liability",
        ru: "4. Ограничение ответственности",
      },
      body: [
        {
          ka: "კომპანია არ აგებს პასუხს შეფერხებაზე, რომელიც გამოწვეულია მესამე პირების, მათ შორის ინტერნეტ-პროვაიდერებისა და საბანკო სისტემების, გაუმართავი მუშაობით.",
          en: "The Company is not liable for disruptions caused by the malfunctioning of third parties, including internet providers and banking systems.",
          ru: "Компания не несёт ответственности за сбои, вызванные неисправной работой третьих лиц, включая интернет-провайдеров и банковские системы.",
        },
        {
          ka: "აშკარა ტექნიკური შეცდომის შემთხვევაში (მაგალითად, ფასის აშკარა უზუსტობა პროგრამული ხარვეზის გამო) კომპანია იტოვებს უფლებას გააუქმოს შეკვეთა და დაუყოვნებლივ დაუბრუნოს მომხმარებელს გადახდილი თანხა.",
          en: "In the event of an obvious technical error (for example, a clearly incorrect price caused by a software fault), the Company reserves the right to cancel the order and immediately refund the amount paid.",
          ru: "В случае очевидной технической ошибки (например, явно неверная цена из-за программного сбоя) Компания оставляет за собой право отменить заказ и незамедлительно вернуть покупателю уплаченную сумму.",
        },
        {
          ka: "თუ შეკვეთის დადასტურების შემდეგ აღმოჩნდა, რომ პროდუქტი მარაგში არ არის, დაუყოვნებლივ დაგიკავშირდებით და შემოგთავაზებთ ალტერნატივას ან სრულად დაგიბრუნებთ გადახდილ თანხას.",
          en: "If, after confirmation, an item proves to be out of stock, we will contact you promptly and offer an alternative or a full refund.",
          ru: "Если после подтверждения заказа товара не окажется в наличии, мы незамедлительно свяжемся с вами и предложим альтернативу либо полностью вернём уплаченную сумму.",
        },
      ],
    },
    {
      heading: {
        ka: "5. დავების გადაწყვეტა",
        en: "5. Dispute resolution",
        ru: "5. Разрешение споров",
      },
      body: [
        {
          ka: "მხარეები შეეცდებიან ნებისმიერი უთანხმოება მოლაპარაკებით გადაწყვიტონ. შეთანხმების მიუღწევლობის შემთხვევაში დავას განიხილავს საქართველოს სასამართლო მოქმედი კანონმდებლობის შესაბამისად.",
          en: "The parties will seek to resolve any disagreement through negotiation. Failing agreement, the dispute will be heard by the courts of Georgia in accordance with applicable law.",
          ru: "Стороны стремятся урегулировать любые разногласия путём переговоров. При недостижении согласия спор рассматривается судом Грузии в соответствии с действующим законодательством.",
        },
      ],
    },
    {
      heading: {
        ka: "6. წესებში ცვლილება",
        en: "6. Amendments to these terms",
        ru: "6. Изменение условий",
      },
      body: [
        {
          ka: "წესებში ცვლილების შეტანის უფლებას ვიტოვებთ. განახლებული ვერსია ძალაში შედის საიტზე გამოქვეყნების მომენტიდან, ხოლო უკვე გაფორმებულ შეკვეთებზე მოქმედებს შეკვეთის მომენტში მოქმედი რედაქცია.",
          en: "We reserve the right to amend these terms. An updated version takes effect upon publication on the site; orders already placed remain governed by the version in force at the time of the order.",
          ru: "Мы оставляем за собой право вносить изменения. Обновлённая версия вступает в силу с момента публикации на сайте; к уже оформленным заказам применяется редакция, действовавшая на момент заказа.",
        },
      ],
    },
  ],
};

const RETURNS: LegalDocument = {
  slug: "returns",
  title: {
    ka: "დაბრუნებისა და გაცვლის პოლიტიკა",
    en: "Return and Exchange Policy",
    ru: "Политика возврата и обмена",
  },
  intro: {
    ka: "„მომხმარებლის უფლებების დაცვის შესახებ“ საქართველოს კანონის შესაბამისად, მომხმარებელს უფლება აქვს ყოველგვარი საფუძვლის მითითების გარეშე თქვას უარი დისტანციურ ხელშეკრულებაზე და დააბრუნოს შეძენილი ნივთი 14 კალენდარული დღის განმავლობაში.",
    en: "Under the Law of Georgia on Protection of Consumer Rights, a customer may withdraw from a distance contract without giving any reason and return the purchased item within 14 calendar days.",
    ru: "В соответствии с Законом Грузии «О защите прав потребителей» покупатель вправе без объяснения причин отказаться от договора дистанционной продажи и вернуть приобретённый товар в течение 14 календарных дней.",
  },
  sections: [
    {
      heading: {
        ka: "1. 14-დღიანი უპირობო დაბრუნების წესი",
        en: "1. The 14-day right of withdrawal",
        ru: "1. Правило безусловного возврата в течение 14 дней",
      },
      body: [
        {
          ka: "• 14-დღიანი ვადა აითვლება მომხმარებლის მიერ საქონლის მფლობელობაში მიღების დღიდან.",
          en: "• The 14-day period runs from the day the customer takes possession of the goods.",
          ru: "• 14-дневный срок исчисляется со дня получения товара покупателем во владение.",
        },
        {
          ka: "• დაბრუნების უფლების გამოსაყენებლად მომხმარებელმა 14 დღის ვადაში უნდა აცნობოს კომპანიას წერილობით, ელფოსტით ან ტელეფონით. საკონტაქტო მონაცემები მოცემულია ამ გვერდის ბოლოს, რეკვიზიტებში.",
          en: "• To exercise this right, the customer must notify the Company within 14 days in writing, by email or by phone. Contact details are given in the company details at the bottom of this page.",
          ru: "• Чтобы воспользоваться этим правом, покупатель должен в течение 14 дней уведомить Компанию письменно, по электронной почте или по телефону. Контактные данные приведены в реквизитах внизу этой страницы.",
        },
        {
          ka: "• ტრანსპორტირების ხარჯი: ნივთის უპირობოდ დაბრუნების შემთხვევაში პროდუქტის უკან დაბრუნების პირდაპირი ტრანსპორტირების ხარჯი ეკისრება მომხმარებელს.",
          en: "• Transport costs: where an item is returned under the no-reason right of withdrawal, the direct cost of shipping the product back is borne by the customer.",
          ru: "• Расходы на транспортировку: при возврате товара без объяснения причин прямые расходы на пересылку товара обратно несёт покупатель.",
        },
      ],
    },
    {
      heading: {
        ka: "2. დაბრუნების პირობები",
        en: "2. Condition of returned goods",
        ru: "2. Условия возврата",
      },
      body: [
        {
          ka: "დასაბრუნებელი ნივთი უნდა იყოს გამოუყენებელი, პირვანდელი სასაქონლო იერსახით, სრული კომპლექტაციით, დაუზიანებელი ქარხნული შეფუთვითა და თანდართული დოკუმენტაციით (საგარანტიო ტალონი, ინსტრუქცია).",
          en: "The returned item must be unused, in its original saleable condition, complete, in undamaged factory packaging and with the accompanying documentation (warranty card, instructions).",
          ru: "Возвращаемый товар должен быть неиспользованным, в первоначальном товарном виде, в полной комплектации, в неповреждённой заводской упаковке и с прилагаемой документацией (гарантийный талон, инструкция).",
        },
      ],
    },
    {
      heading: {
        ka: "3. გამონაკლისები: როდის არ მოქმედებს 14-დღიანი დაბრუნება",
        en: "3. Exceptions: when the 14-day right does not apply",
        ru: "3. Исключения: когда 14-дневный возврат не действует",
      },
      body: [
        {
          ka: "დაბრუნება არ ვრცელდება:",
          en: "The right of return does not apply to:",
          ru: "Возврат не распространяется на:",
        },
        {
          ka: "• მომხმარებლის ინდივიდუალური შეკვეთით დამზადებულ ნივთებზე (კოტეჯები, არასტანდარტული კონსტრუქციები)",
          en: "• Items made to the customer's individual order (cottages, non-standard constructions)",
          ru: "• Товары, изготовленные по индивидуальному заказу покупателя (коттеджи, нестандартные конструкции)",
        },
        {
          ka: "• ჰერმეტულად დაცულ ჰიგიენურ ნივთებზე, რომელთა ლუქიც დარღვეულია მიწოდების შემდეგ",
          en: "• Sealed hygiene products whose seal has been broken after delivery",
          ru: "• Герметично упакованные гигиенические товары, пломба которых нарушена после доставки",
        },
        {
          ka: "• დალუქულ აუდიო- და ვიდეოჩანაწერებზე ან პროგრამულ უზრუნველყოფაზე, თუ ლუქი გახსნილია",
          en: "• Sealed audio or video recordings or software, if the seal has been opened",
          ru: "• Запечатанные аудио- и видеозаписи или программное обеспечение, если пломба вскрыта",
        },
        {
          ka: "• ნივთებზე, რომელთა ღირებულებაც არ აღემატება 30 ლარს",
          en: "• Items costing no more than 30 GEL",
          ru: "• Товары стоимостью не более 30 лари",
        },
        {
          ka: "• ნივთებზე, რომლებიც დაზიანებულია მომხმარებლის მიერ არასწორი გამოყენების შედეგად",
          en: "• Items damaged as a result of improper use by the customer",
          ru: "• Товары, повреждённые в результате неправильного использования покупателем",
        },
      ],
    },
    {
      heading: {
        ka: "4. თანხის ანაზღაურება",
        en: "4. Refunds",
        ru: "4. Возврат средств",
      },
      body: [
        {
          ka: "მომხმარებლის მიერ დაბრუნებული საქონლის შემოწმების შემდეგ თანხა დაბრუნდება არაუგვიანეს 14 კალენდარული დღისა, იმავე გადახდის მეთოდით, რომლითაც განხორციელდა ანგარიშსწორება.",
          en: "After the returned goods have been inspected, the amount is refunded no later than 14 calendar days, using the same payment method as the original transaction.",
          ru: "После проверки возвращённого товара средства возвращаются не позднее 14 календарных дней тем же способом оплаты, которым был произведён расчёт.",
        },
      ],
    },
    {
      heading: {
        ka: "5. ქარხნული წუნი",
        en: "5. Manufacturing defects",
        ru: "5. Заводской брак",
      },
      body: [
        {
          ka: "ქარხნული წუნის შემთხვევაში ნივთის დაბრუნების ტრანსპორტირების ხარჯს სრულად ვფარავთ ჩვენ. ნაკლიანი პროდუქტის შეკეთების, შეცვლისა და თანხის დაბრუნების პირობები დეტალურად აღწერილია საგარანტიო მომსახურების გვერდზე.",
          en: "In the case of a manufacturing defect, we cover the cost of returning the item in full. The conditions for repair, replacement and refund of a defective product are set out in detail on the warranty service page.",
          ru: "В случае заводского брака расходы на возврат товара мы покрываем полностью. Условия ремонта, замены и возврата средств за дефектный товар подробно описаны на странице гарантийного обслуживания.",
        },
      ],
    },
  ],
};

/**
 * მიწოდების პირობები.
 *
 * ⚠ ვადები და ტარიფი ბაზრის სტანდარტული პირობებია (2026-09-05) და
 * ფაუნდერს **არ დაუდასტურებია**. აქამდე გვერდი „უმოკლეს ვადაში"-ს წერდა,
 * რაც არაფერს ჰპირდებოდა მყიდველს; ესეც პირობაა, ოღონდ შესამოწმებელი.
 * ეტაპი II-ის კალათასთან ერთად უნდა დაზუსტდეს: სწორედ იქ გამოითვლება
 * მიწოდების ფასი და ეს ციფრები კოდში გადავა.
 */
const DELIVERY: LegalDocument = {
  slug: "delivery",
  title: {
    ka: "მიწოდების პირობები",
    en: "Delivery Terms",
    ru: "Условия доставки",
  },
  /*
    ⚠ ვადები და ტარიფი `content/delivery-facts.ts`-იდან ჩაისმის: იმავე ციფრებს
    პროდუქტის გვერდის ზოლიც ხატავს და ორ ადგილას ხელით წერისას ისინი დაშორდებოდა.
  */
  intro: {
    ka: `მიწოდებას ვახორციელებთ საქართველოს მასშტაბით: თბილისში ${DELIVERY_FACTS.tbilisiDays} სამუშაო დღეში, რეგიონებში ${DELIVERY_FACTS.regionDays} სამუშაო დღეში. მსხვილგაბარიტიანი ტექნიკის პირობებს ოპერატორი შეკვეთის დადასტურებისას გაცნობებთ.`,
    en: `We deliver across Georgia: ${DELIVERY_FACTS.tbilisiDays} working days in Tbilisi and ${DELIVERY_FACTS.regionDays} working days in the regions. Terms for large appliances are confirmed by our operator when your order is accepted.`,
    ru: `Мы осуществляем доставку по всей Грузии: ${DELIVERY_FACTS.tbilisiDays} рабочих дня по Тбилиси и ${DELIVERY_FACTS.regionDays} рабочих дня по регионам. Условия для крупногабаритной техники оператор сообщает при подтверждении заказа.`,
  },
  sections: [
    {
      heading: { ka: "1. მიწოდების არეალი", en: "1. Delivery area", ru: "1. Зона доставки" },
      body: [
        {
          ka: "მიწოდება ხორციელდება საქართველოს ტერიტორიაზე. მსხვილგაბარიტიანი ტექნიკის (მაცივარი, სარეცხი მანქანა, ავეჯი, აუზი) მიწოდების პირობები ინდივიდუალურად თანხმდება.",
          en: "Delivery is carried out within the territory of Georgia. Terms for large items (refrigerators, washing machines, furniture, pools) are agreed individually.",
          ru: "Доставка осуществляется по территории Грузии. Условия доставки крупногабаритной техники (холодильники, стиральные машины, мебель, бассейны) согласуются индивидуально.",
        },
      ],
    },
    {
      heading: { ka: "2. ვადები", en: "2. Timeframes", ru: "2. Сроки" },
      body: [
        {
          ka: `მარაგში არსებული პროდუქცია იგზავნება შეკვეთის დადასტურების შემდეგ. თბილისში მიწოდება ხორციელდება ${DELIVERY_FACTS.tbilisiDays} სამუშაო დღეში, საქართველოს რეგიონებში ${DELIVERY_FACTS.regionDays} სამუშაო დღეში. მსხვილგაბარიტიანი ტექნიკისა და სპეციალური კონსტრუქციების ვადა ინდივიდუალურად თანხმდება.`,
          en: `Items in stock are dispatched once the order is confirmed. Delivery takes ${DELIVERY_FACTS.tbilisiDays} working days in Tbilisi and ${DELIVERY_FACTS.regionDays} working days in the regions of Georgia. Timeframes for large appliances and custom constructions are agreed individually.`,
          ru: `Товары в наличии отправляются после подтверждения заказа. Доставка по Тбилиси занимает ${DELIVERY_FACTS.tbilisiDays} рабочих дня, по регионам Грузии ${DELIVERY_FACTS.regionDays} рабочих дня. Сроки доставки крупногабаритной техники и специальных конструкций согласуются индивидуально.`,
        },
      ],
    },
    {
      heading: { ka: "3. ღირებულება", en: "3. Cost", ru: "3. Стоимость" },
      body: [
        {
          ka: `თბილისში სტანდარტული მიწოდება ${DELIVERY_FACTS.tbilisiCost} ₾ ღირს, ${DELIVERY_FACTS.freeFrom} ₾-დან კი უფასოა. რეგიონებში, მსხვილგაბარიტიან ტექნიკასა და სპეციალურ კონსტრუქციებზე ღირებულება რეგიონისა და წონა-გაბარიტების მიხედვით განისაზღვრება: საბოლოო თანხას ოპერატორი შეკვეთის დადასტურებამდე გაცნობებთ. დამატებითი, წინასწარ შეუთანხმებელი გადასახადი არ დაგერიცხებათ.`,
          en: `Standard delivery in Tbilisi costs ${DELIVERY_FACTS.tbilisiCost} ₾ and is free for orders from ${DELIVERY_FACTS.freeFrom} ₾. For the regions, large appliances and custom constructions the cost depends on the region and on the weight and dimensions of the item: the operator informs you of the final amount before the order is confirmed. No additional, unagreed charges are applied.`,
          ru: `Стандартная доставка по Тбилиси стоит ${DELIVERY_FACTS.tbilisiCost} ₾, а при заказе от ${DELIVERY_FACTS.freeFrom} ₾ она бесплатна. Для регионов, крупногабаритной техники и специальных конструкций стоимость зависит от региона, веса и габаритов товара: итоговую сумму оператор сообщает до подтверждения заказа. Дополнительные несогласованные платежи не начисляются.`,
        },
      ],
    },
    {
      heading: {
        ka: "4. პროდუქტის მიღება",
        en: "4. Receiving your order",
        ru: "4. Получение заказа",
      },
      body: [
        {
          ka: "გთხოვთ, პროდუქტი შეამოწმოთ კურიერის თანდასწრებით: შეფუთვის მთლიანობა, გარეგნული დაზიანება და კომპლექტაცია. ტრანსპორტირებისას მიღებული დაზიანება უნდა დაფიქსირდეს მიღების მომენტშივე.",
          en: "Please inspect the product in the courier's presence: packaging integrity, visible damage and completeness. Any transport damage must be reported at the moment of receipt.",
          ru: "Пожалуйста, проверьте товар в присутствии курьера: целостность упаковки, видимые повреждения и комплектацию. О повреждениях при транспортировке необходимо заявить в момент получения.",
        },
      ],
    },
  ],
};

const PRIVACY: LegalDocument = {
  slug: "privacy",
  title: {
    ka: "კონფიდენციალურობის პოლიტიკა",
    en: "Privacy Policy",
    ru: "Политика конфиденциальности",
  },
  intro: {
    ka: "ჩვენთვის მნიშვნელოვანია თქვენი პერსონალური მონაცემების დაცვა. ეს დოკუმენტი განმარტავს, რა მონაცემებს ვაგროვებთ, რა მიზნით და როგორ ვიცავთ მათ.",
    en: "Protecting your personal data matters to us. This document explains what data we collect, why, and how we protect it.",
    ru: "Защита ваших персональных данных важна для нас. Этот документ объясняет, какие данные мы собираем, с какой целью и как их защищаем.",
  },
  sections: [
    {
      heading: {
        ka: "1. რა მონაცემებს ვაგროვებთ",
        en: "1. What data we collect",
        ru: "1. Какие данные мы собираем",
      },
      body: [
        {
          ka: "• სახელი და საკონტაქტო ტელეფონი, შეკვეთის ან შეთავაზების მოთხოვნის გაფორმებისას",
          en: "• Name and contact phone number, when placing an order or requesting a quote",
          ru: "• Имя и контактный телефон, при оформлении заказа или запроса предложения",
        },
        /*
          ⚠ პირადი ნომერი განვადების განაცხადში (ლიბერთი, სვის კაპიტალი) გროვდება:
          ოპერატორს ინვოისისთვის სჭირდება. პოლიტიკაში მისი გამოტოვება ნიშნავდა,
          რომ დოკუმენტი იმას ვერ ასახავდა, რასაც საიტი რეალურად აგროვებს.
        */
        {
          ka: "• პირადი ნომერი, მხოლოდ განვადების განაცხადის გაგზავნისას, საფინანსო ორგანიზაციის ინვოისის მოსამზადებლად",
          en: "• Personal ID number, only when you submit an instalment application, to prepare the lender's invoice",
          ru: "• Личный номер, только при отправке заявки на рассрочку, для подготовки счёта финансовой организации",
        },
        {
          ka: "• ელფოსტა და მიწოდების მისამართი, თუ თქვენ თავად მიუთითებთ",
          en: "• Email and delivery address, if you provide them",
          ru: "• Электронная почта и адрес доставки, если вы их указываете",
        },
        {
          ka: "• ვებგვერდით სარგებლობის ანონიმური სტატისტიკა (ნანახი გვერდები, მოწყობილობის ტიპი), ანალიტიკის სისტემის მეშვეობით",
          en: "• Anonymous usage statistics (pages viewed, device type), via our analytics system",
          ru: "• Анонимная статистика использования сайта (просмотренные страницы, тип устройства), через систему аналитики",
        },
        {
          ka: "ბარათის მონაცემებს ჩვენ არ ვაგროვებთ და არ ვინახავთ, ონლაინ გადახდა მუშავდება ბანკის მხარეს, დაცული არხით.",
          en: "We do not collect or store card details, online payments are processed on the bank's side over a secure channel.",
          ru: "Мы не собираем и не храним данные карт, онлайн-оплата обрабатывается на стороне банка по защищённому каналу.",
        },
      ],
    },
    {
      heading: {
        ka: "2. რა მიზნით ვიყენებთ",
        en: "2. How we use the data",
        ru: "2. С какой целью используем",
      },
      body: [
        {
          ka: "მონაცემებს ვიყენებთ მხოლოდ შეკვეთის დამუშავების, მიწოდების ორგანიზების, თქვენთან დაკავშირებისა და მომსახურების ხარისხის გაუმჯობესებისთვის.",
          en: "We use the data solely to process orders, arrange delivery, contact you, and improve the quality of our service.",
          ru: "Мы используем данные исключительно для обработки заказа, организации доставки, связи с вами и улучшения качества обслуживания.",
        },
      ],
    },
    {
      heading: {
        ka: "3. მონაცემების გაზიარება",
        en: "3. Sharing of data",
        ru: "3. Передача данных",
      },
      body: [
        {
          ka: "თქვენს მონაცემებს არ ვყიდით და არ გადავცემთ მესამე პირებს მარკეტინგული მიზნით. მონაცემები შეიძლება გადაეცეს მხოლოდ საკურიერო სამსახურს, მიწოდების შესასრულებლად, ან უფლებამოსილ ორგანოს, კანონით გათვალისწინებულ შემთხვევაში.",
          en: "We do not sell your data or pass it to third parties for marketing. Data may be shared only with the courier service, to fulfil delivery, or with an authorised authority where required by law.",
          ru: "Мы не продаём ваши данные и не передаём их третьим лицам в маркетинговых целях. Данные могут быть переданы только курьерской службе, для осуществления доставки, либо уполномоченному органу, в случаях, предусмотренных законом.",
        },
        /*
          ⚠ განვადების არჩევისას შეკვეთის მონაცემები ბანკს რეალურად გადაეცემა
          (`/widget_api/order.php`). ამის დაფარვა კონფიდენციალურობის
          პოლიტიკაში ნიშნავდა, რომ დოკუმენტი სიმართლეს არ ამბობს.

          ⚠ მეორე წინადადება ისეთივე მნიშვნელოვანია: საკრედიტო განაცხადს
          ბანკი ამუშავებს და მასზე მისი პირობები ვრცელდება — ჩვენ არც
          გადაწყვეტილებას ვიღებთ და არც პასუხს ვაგებთ მასზე.
        */
        {
          ka: "თუ ანგარიშსწორების მეთოდად განვადებას აირჩევთ, შეკვეთის მონაცემები (სახელი, საკონტაქტო ინფორმაცია, განვადების განაცხადისას პირადი ნომერი, შეკვეთილი პროდუქცია და მისი ღირებულება) გადაეცემა შესაბამის საფინანსო ორგანიზაციას განაცხადის განსახილველად. საკრედიტო გადაწყვეტილებას იღებს ბანკი და მასზე ბანკის პირობები და კონფიდენციალურობის პოლიტიკა ვრცელდება.",
          en: "If you choose an installment plan as the payment method, your order details (name, contact information, for instalment applications your personal ID number, the ordered products and their value) are passed to the relevant financial institution to process the application. The credit decision is made by the bank, and the bank's own terms and privacy policy apply to it.",
          ru: "Если вы выбираете рассрочку в качестве способа оплаты, данные заказа (имя, контактная информация, при заявке на рассрочку личный номер, заказанные товары и их стоимость) передаются соответствующей финансовой организации для рассмотрения заявки. Кредитное решение принимает банк, и на него распространяются условия и политика конфиденциальности банка.",
        },
      ],
    },
    {
      heading: {
        ka: "4. შენახვის ვადა",
        en: "4. Retention period",
        ru: "4. Срок хранения",
      },
      body: [
        {
          ka: "მონაცემებს ვინახავთ იმ ვადით, რაც აუცილებელია შეკვეთის შესრულების, საგარანტიო მომსახურებისა და კანონმდებლობით დადგენილი ვალდებულებების შესასრულებლად.",
          en: "We retain data for as long as necessary to fulfil the order, provide warranty service, and meet obligations imposed by law.",
          ru: "Мы храним данные в течение срока, необходимого для исполнения заказа, гарантийного обслуживания и выполнения обязательств, установленных законодательством.",
        },
      ],
    },
    {
      heading: {
        ka: "5. თქვენი უფლებები",
        en: "5. Your rights",
        ru: "5. Ваши права",
      },
      body: [
        {
          ka: "თქვენ გაქვთ უფლება მოითხოვოთ ინფორმაცია თქვენს შესახებ დამუშავებული მონაცემების თაობაზე, მოითხოვოთ მათი შესწორება, განახლება ან წაშლა. მოთხოვნის შემთხვევაში დაგვიკავშირდით კონტაქტის გვერდზე მითითებული ელფოსტით.",
          en: "You have the right to request information about the data processed about you, and to request its correction, updating, or deletion. To make a request, contact us at the email address shown on the contact page.",
          ru: "Вы вправе запросить информацию об обрабатываемых о вас данных, потребовать их исправления, обновления или удаления. Для этого свяжитесь с нами по адресу электронной почты, указанному на странице контактов.",
        },
      ],
    },
    {
      heading: { ka: "6. Cookie-ფაილები", en: "6. Cookies", ru: "6. Файлы cookie" },
      body: [
        {
          ka: "საიტი იყენებს cookie-ფაილებს ენის არჩევანის დასამახსოვრებლად და ანონიმური სტატისტიკის შესაგროვებლად. cookie-ების გამორთვა შესაძლებელია ბრაუზერის პარამეტრებიდან, თუმცა ამან შეიძლება შეზღუდოს საიტის ცალკეული ფუნქცია.",
          en: "The site uses cookies to remember your language preference and to collect anonymous statistics. Cookies can be disabled in your browser settings, though this may limit some site functionality.",
          ru: "Сайт использует файлы cookie для запоминания выбранного языка и сбора анонимной статистики. Cookie можно отключить в настройках браузера, однако это может ограничить отдельные функции сайта.",
        },
      ],
    },
  ],
};

const WARRANTY: LegalDocument = {
  slug: "warranty",
  title: {
    ka: "საგარანტიო მომსახურება",
    en: "Warranty Service",
    ru: "Гарантийное обслуживание",
  },
  intro: {
    ka: "geomarti.ge-ზე წარმოდგენილ ტექნიკაზე ვრცელდება როგორც საქართველოს კანონმდებლობით დადგენილი კანონისმიერი გარანტია, ასევე მწარმოებლის კომერციული გარანტია.",
    en: "The appliances offered on geomarti.ge are covered both by the statutory guarantee provided under the legislation of Georgia and by the manufacturer's commercial warranty.",
    ru: "На технику, представленную на geomarti.ge, распространяется как законная гарантия, установленная законодательством Грузии, так и коммерческая гарантия производителя.",
  },
  sections: [
    {
      heading: {
        ka: "1. კანონისმიერი გარანტია",
        en: "1. Statutory guarantee",
        ru: "1. Законная гарантия",
      },
      body: [
        {
          ka: "თუ საქონელი ნაკლის მქონე აღმოჩნდა, მომხმარებელს უფლება აქვს მოითხოვოს ნაკლის უსასყიდლოდ აღმოფხვრა (შეკეთება ან შეცვლა), ფასის შემცირება ან ხელშეკრულებიდან გასვლა კანონმდებლობით დადგენილი წესით.",
          en: "If goods prove to be defective, the customer has the right to request that the defect be remedied free of charge (repair or replacement), a reduction in price, or withdrawal from the contract, in the manner established by law.",
          ru: "Если товар оказался с недостатком, покупатель вправе потребовать безвозмездного устранения недостатка (ремонт или замена), уменьшения цены либо отказа от договора в порядке, установленном законодательством.",
        },
        {
          ka: "საქონლის შეკეთება ან შეცვლა ხორციელდება გონივრულ ვადაში, მაქსიმუმ 30 კალენდარულ დღეში.",
          en: "Repair or replacement is carried out within a reasonable period, no longer than 30 calendar days.",
          ru: "Ремонт или замена товара осуществляется в разумный срок, максимум в течение 30 календарных дней.",
        },
        {
          ka: "თუ ნაკლი აღმოჩნდა საქონლის მიღებიდან 6 თვის განმავლობაში, ივარაუდება, რომ ნაკლი არსებობდა მიწოდების მომენტში, გარდა იმ შემთხვევისა, როდესაც ეს საქონლის ბუნებიდან გამომდინარე შეუთავსებელია. 6 თვის შემდეგ ნაკლის არსებობის მტკიცების ტვირთი ეკისრება მომხმარებელს.",
          en: "If a defect appears within 6 months of receipt, it is presumed to have existed at the time of delivery, unless this is incompatible with the nature of the goods. After 6 months, the burden of proving the defect lies with the customer.",
          ru: "Если недостаток обнаружен в течение 6 месяцев с момента получения товара, предполагается, что он существовал на момент поставки, кроме случаев, когда это несовместимо с природой товара. По истечении 6 месяцев бремя доказывания наличия недостатка возлагается на покупателя.",
        },
      ],
    },
    {
      heading: {
        ka: "2. საგარანტიო მომსახურების მიღება",
        en: "2. Obtaining warranty service",
        ru: "2. Получение гарантийного обслуживания",
      },
      body: [
        {
          ka: "საგარანტიო ვადა მითითებულია პროდუქტის გვერდზე ან თანდართულ საგარანტიო ტალონში.",
          en: "The warranty period is indicated on the product page or in the accompanying warranty card.",
          ru: "Гарантийный срок указан на странице товара либо в прилагаемом гарантийном талоне.",
        },
        {
          ka: "საგარანტიო მომსახურებას ახორციელებს მწარმოებლის ოფიციალური, ავტორიზებული სერვის-ცენტრი.",
          en: "Warranty service is provided by the manufacturer's official authorised service centre.",
          ru: "Гарантийное обслуживание осуществляет официальный авторизованный сервисный центр производителя.",
        },
        {
          ka: "საგარანტიო მომსახურების მისაღებად მომხმარებელმა უნდა წარმოადგინოს ნივთი, საგარანტიო ტალონი და შეძენის დამადასტურებელი დოკუმენტი.",
          en: "To obtain warranty service, the customer must present the item, the warranty card and proof of purchase.",
          ru: "Для получения гарантийного обслуживания покупатель должен предъявить товар, гарантийный талон и документ, подтверждающий покупку.",
        },
      ],
    },
    {
      heading: {
        ka: "3. როდის არ ვრცელდება გარანტია",
        en: "3. When the warranty does not apply",
        ru: "3. Когда гарантия не действует",
      },
      body: [
        {
          ka: "გარანტია არ ვრცელდება:",
          en: "The warranty does not apply:",
          ru: "Гарантия не распространяется:",
        },
        {
          ka: "• საგარანტიო ვადის გასვლის შემდეგ",
          en: "• After the warranty period has expired",
          ru: "• После истечения гарантийного срока",
        },
        {
          ka: "• თუ დაზიანება გამოწვეულია მექანიკური ზემოქმედებით, დავარდნით, სითხის ან უცხო სხეულის შეღწევით",
          en: "• If the damage is caused by mechanical impact, dropping, or the ingress of liquid or foreign objects",
          ru: "• Если повреждение вызвано механическим воздействием, падением, попаданием жидкости или посторонних предметов",
        },
        {
          ka: "• არასწორი ექსპლუატაციის, შენახვის წესების ან საექსპლუატაციო ინსტრუქციის დარღვევის შემთხვევაში",
          en: "• In the case of improper use, or breach of the storage rules or operating instructions",
          ru: "• При неправильной эксплуатации, нарушении правил хранения или инструкции по эксплуатации",
        },
        {
          ka: "• ელექტროქსელის გაუმართაობით ან ძაბვის მკვეთრი ცვალებადობით გამოწვეულ დაზიანებაზე",
          en: "• To damage caused by faults in the electrical network or sharp voltage fluctuations",
          ru: "• На повреждения, вызванные неисправностью электросети или резкими перепадами напряжения",
        },
        {
          ka: "• თუ ნივთზე შეცვლილი ან წაშლილია ქარხნული სერიული ნომერი",
          en: "• If the factory serial number on the item has been altered or removed",
          ru: "• Если заводской серийный номер на товаре изменён или удалён",
        },
        {
          ka: "• თუ შეკეთება განხორციელდა არაავტორიზებული პირის ან სახელოსნოს მიერ",
          en: "• If repairs have been carried out by an unauthorised person or workshop",
          ru: "• Если ремонт был выполнен неавторизованным лицом или мастерской",
        },
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS: Record<LegalDocument["slug"], LegalDocument> = {
  terms: TERMS,
  returns: RETURNS,
  warranty: WARRANTY,
  delivery: DELIVERY,
  privacy: PRIVACY,
};
