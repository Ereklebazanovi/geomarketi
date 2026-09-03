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
  slug: "terms" | "returns" | "delivery" | "privacy";
  title: LocalizedString;
  intro: LocalizedString;
  sections: LegalSection[];
};

/** ბოლო განახლების თარიღი, ბანკის განაცხადში ხშირად ითხოვენ */
export const LEGAL_UPDATED_AT = "2026-09-03"; // დაბრუნების ხარჯის განაწილება დაემატა returns-ში

const TERMS: LegalDocument = {
  slug: "terms",
  title: {
    ka: "წესები და პირობები",
    en: "Terms and Conditions",
    ru: "Правила и условия",
  },
  intro: {
    ka: "წინამდებარე წესები არეგულირებს ვებგვერდით სარგებლობასა და მასზე განთავსებული პროდუქციის შეძენას. საიტით სარგებლობით თქვენ ეთანხმებით აქ აღწერილ პირობებს.",
    en: "These terms govern the use of this website and the purchase of products offered on it. By using the site you agree to the conditions described here.",
    ru: "Настоящие правила регулируют использование сайта и приобретение размещённой на нём продукции. Используя сайт, вы соглашаетесь с описанными здесь условиями.",
  },
  sections: [
    {
      heading: { ka: "1. ზოგადი დებულებები", en: "1. General provisions", ru: "1. Общие положения" },
      body: [
        {
          ka: "ვებგვერდი geomarti.ge ეკუთვნის და მას ოპერირებს შპს „გეო გრუპი“ (საიდენტიფიკაციო კოდი 440891670), რომელიც რეგისტრირებულია საქართველოს კანონმდებლობის შესაბამისად.",
          en: "The website geomarti.ge is owned and operated by Geo Group LLC (ID 440891670), registered under the legislation of Georgia.",
          ru: "Сайт geomarti.ge принадлежит и управляется ООО «Гео Групи» (идентификационный код 440891670), зарегистрированному в соответствии с законодательством Грузии.",
        },
        {
          ka: "წესებში ცვლილების შეტანის უფლებას ვიტოვებთ. განახლებული ვერსია ძალაში შედის საიტზე გამოქვეყნების მომენტიდან, ხოლო უკვე გაფორმებულ შეკვეთებზე მოქმედებს შეკვეთის მომენტში მოქმედი რედაქცია.",
          en: "We reserve the right to amend these terms. An updated version takes effect upon publication on the site; orders already placed remain governed by the version in force at the time of the order.",
          ru: "Мы оставляем за собой право вносить изменения. Обновлённая версия вступает в силу с момента публикации на сайте; к уже оформленным заказам применяется редакция, действовавшая на момент заказа.",
        },
      ],
    },
    {
      heading: { ka: "2. პროდუქცია და ფასები", en: "2. Products and prices", ru: "2. Товары и цены" },
      body: [
        {
          ka: "ყველა ფასი მითითებულია საქართველოს ეროვნულ ვალუტაში, ლარში (₾) და მოიცავს დღგ-ს.",
          en: "All prices are shown in Georgian Lari (₾) and include VAT.",
          ru: "Все цены указаны в грузинских лари (₾) и включают НДС.",
        },
        {
          ka: "პროდუქციის ფოტოები საილუსტრაციოა. ფერი და დეტალები შეიძლება უმნიშვნელოდ განსხვავდებოდეს ეკრანის პარამეტრებიდან გამომდინარე. პროდუქტის ტექნიკური მახასიათებლები მითითებულია მისივე გვერდზე.",
          en: "Product photos are for illustration. Colour and details may differ slightly depending on screen settings. Technical specifications are listed on each product page.",
          ru: "Фотографии товаров являются иллюстративными. Цвет и детали могут незначительно отличаться в зависимости от настроек экрана. Технические характеристики указаны на странице товара.",
        },
        {
          ka: "ცალკეულ კატეგორიაში (კოტეჯები, აუზები, ინდუსტრიული დანადგარები, ავეჯი, აგროტექნიკა) ფასი ინდივიდუალურად განისაზღვრება. ასეთ შემთხვევაში საიტზე ხელმისაწვდომია შეთავაზების მოთხოვნის ფორმა.",
          en: "In certain categories (cottages, pools, industrial equipment, furniture, agricultural machinery) pricing is individual. For these, a quote request form is available on the site.",
          ru: "В отдельных категориях (коттеджи, бассейны, промышленное оборудование, мебель, сельхозтехника) цена определяется индивидуально. Для них на сайте доступна форма запроса предложения.",
        },
        {
          ka: "ვიტოვებთ უფლებას შევცვალოთ ფასი ან პროდუქტის ხელმისაწვდომობა. თუ შეკვეთის დადასტურების შემდეგ აღმოჩნდა, რომ პროდუქტი მარაგში არ არის, ჩვენ დაუყოვნებლივ დაგიკავშირდებით და შემოგთავაზებთ ალტერნატივას ან სრულად დაგიბრუნებთ თანხას.",
          en: "We reserve the right to change prices or availability. If, after confirmation, an item proves to be out of stock, we will contact you promptly and offer an alternative or a full refund.",
          ru: "Мы оставляем за собой право изменять цену или наличие товара. Если после подтверждения заказа товара не окажется в наличии, мы незамедлительно свяжемся с вами и предложим альтернативу либо полностью вернём оплату.",
        },
      ],
    },
    {
      heading: { ka: "3. შეკვეთა", en: "3. Placing an order", ru: "3. Оформление заказа" },
      body: [
        {
          ka: "შეკვეთის გასაფორმებლად აუცილებელია სახელისა და საკონტაქტო ტელეფონის მითითება. ოპერატორი დაგიკავშირდებათ შეკვეთის დასადასტურებლად, მიწოდების პირობებისა და საბოლოო ღირებულების შესათანხმებლად.",
          en: "To place an order you must provide your name and a contact phone number. An operator will contact you to confirm the order and agree delivery terms and the final amount.",
          ru: "Для оформления заказа необходимо указать имя и контактный телефон. Оператор свяжется с вами для подтверждения заказа, согласования условий доставки и итоговой суммы.",
        },
        {
          ka: "ხელშეკრულება დადებულად ითვლება შეკვეთის ჩვენ მიერ დადასტურების მომენტიდან.",
          en: "The contract is considered concluded from the moment we confirm the order.",
          ru: "Договор считается заключённым с момента подтверждения заказа с нашей стороны.",
        },
        {
          ka: "ამ ეტაპზე ანგარიშსწორება ხორციელდება ოპერატორთან შეთანხმებული წესით. საიტზე ონლაინ ბარათით გადახდისა და საბანკო განვადების ჩართვაზე მუშაობა მიმდინარეობს",
          en: "At this stage, payment is arranged in the manner agreed with the operator. Online card payment and bank installment options on the site are in development",
          ru: "На данном этапе оплата производится способом, согласованным с оператором. Онлайн-оплата картой и банковская рассрочка на сайте находятся в разработке",
        },
      ],
    },
    {
      heading: { ka: "4. გარანტია", en: "4. Warranty", ru: "4. Гарантия" },
      body: [
        {
          ka: "პროდუქციაზე ვრცელდება მწარმოებლის ან ოფიციალური დისტრიბუტორის მიერ დადგენილი საგარანტიო პირობები. საგარანტიო ვადა მითითებულია პროდუქტის გვერდზე ან თანდართულ საგარანტიო ტალონში.",
          en: "Products are covered by the warranty terms set by the manufacturer or official distributor. The warranty period is indicated on the product page or in the accompanying warranty card.",
          ru: "На продукцию распространяются гарантийные условия производителя или официального дистрибьютора. Гарантийный срок указан на странице товара либо в прилагаемом гарантийном талоне.",
        },
        {
          ka: "გარანტია არ ვრცელდება დაზიანებაზე, რომელიც გამოწვეულია არასწორი ექსპლუატაციით, თვითნებური შეკეთებით, ან ინსტრუქციის დარღვევით.",
          en: "The warranty does not cover damage caused by improper use, unauthorised repair, or failure to follow the instructions.",
          ru: "Гарантия не распространяется на повреждения, вызванные неправильной эксплуатацией, самостоятельным ремонтом или нарушением инструкции.",
        },
      ],
    },
    {
      heading: {
        ka: "5. პასუხისმგებლობის შეზღუდვა",
        en: "5. Limitation of liability",
        ru: "5. Ограничение ответственности",
      },
      body: [
        {
          ka: "ვიღებთ ყველა გონივრულ ზომას, რომ საიტზე განთავსებული ინფორმაცია იყოს ზუსტი და განახლებული, თუმცა არ ვიძლევით გარანტიას ტექნიკური შეცდომების სრულ არარსებობაზე. აშკარა ტექნიკური შეცდომა (მაგალითად, ფასის არასწორად მითითება) არ წარმოშობს ჩვენს ვალდებულებას ასეთი პირობით გაყიდვაზე.",
          en: "We take all reasonable steps to keep the information on the site accurate and up to date, but we do not warrant the complete absence of technical errors. An obvious technical error (for example, an incorrectly displayed price) does not oblige us to sell on those terms.",
          ru: "Мы принимаем все разумные меры для точности и актуальности информации на сайте, однако не гарантируем полного отсутствия технических ошибок. Очевидная техническая ошибка (например, неверно указанная цена) не обязывает нас продавать товар на таких условиях.",
        },
      ],
    },
    {
      heading: {
        ka: "6. მოქმედი კანონმდებლობა და დავები",
        en: "6. Governing law and disputes",
        ru: "6. Применимое право и споры",
      },
      body: [
        {
          ka: "წინამდებარე პირობებზე ვრცელდება საქართველოს კანონმდებლობა. მხარეები შეეცდებიან დავის მოგვარებას მოლაპარაკებით; შეთანხმების მიუღწევლობის შემთხვევაში დავა განიხილება საქართველოს სასამართლოში.",
          en: "These terms are governed by the legislation of Georgia. The parties will seek to resolve disputes through negotiation; failing agreement, the dispute will be heard by the courts of Georgia.",
          ru: "К настоящим условиям применяется законодательство Грузии. Стороны стремятся урегулировать споры путём переговоров; при недостижении согласия спор рассматривается судом Грузии.",
        },
      ],
    },
  ],
};

const RETURNS: LegalDocument = {
  slug: "returns",
  title: {
    ka: "დაბრუნების პოლიტიკა",
    en: "Return Policy",
    ru: "Политика возврата",
  },
  intro: {
    ka: "მომხმარებელს უფლება აქვს დისტანციურად შეძენილი პროდუქტი დააბრუნოს მიღებიდან 14 კალენდარული დღის განმავლობაში, მიზეზის მითითების გარეშე.",
    en: "You have the right to return a product purchased remotely within 14 calendar days of receipt, without giving a reason.",
    ru: "Вы вправе вернуть приобретённый дистанционно товар в течение 14 календарных дней с момента получения, без объяснения причин.",
  },
  sections: [
    {
      heading: {
        ka: "1. 14-დღიანი უპირობო დაბრუნება",
        en: "1. 14-day right of withdrawal",
        ru: "1. 14-дневный безусловный возврат",
      },
      body: [
        {
          ka: "„მომხმარებლის უფლებების დაცვის შესახებ“ საქართველოს კანონის შესაბამისად, დისტანციური ხელშეკრულებით შეძენილი პროდუქტის დაბრუნება შესაძლებელია მიღებიდან 14 კალენდარული დღის განმავლობაში, მიზეზის დასაბუთების გარეშე.",
          en: "In accordance with the Law of Georgia on Protection of Consumer Rights, a product bought under a distance contract may be returned within 14 calendar days of receipt without stating a reason.",
          ru: "В соответствии с Законом Грузии «О защите прав потребителей» товар, приобретённый по договору дистанционной продажи, может быть возвращён в течение 14 календарных дней с момента получения без обоснования причины.",
        },
        {
          ka: "დაბრუნებისთვის პროდუქტი უნდა იყოს გამოუყენებელი, სასაქონლო იერსახის შენარჩუნებით, სრული კომპლექტაციითა და ორიგინალი შეფუთვით.",
          en: "For a return, the product must be unused, in saleable condition, complete, and in its original packaging.",
          ru: "Для возврата товар должен быть неиспользованным, в товарном виде, в полной комплектации и в оригинальной упаковке.",
        },
      ],
    },
    {
      heading: {
        ka: "2. როგორ დავიწყოთ დაბრუნება",
        en: "2. How to start a return",
        ru: "2. Как оформить возврат",
      },
      body: [
        {
          ka: "• დაგვიკავშირდით ტელეფონით ან ელფოსტით და მიუთითეთ შეკვეთის ნომერი",
          en: "• Contact us by phone or email and provide your order number",
          ru: "• Свяжитесь с нами по телефону или электронной почте и укажите номер заказа",
        },
        {
          ka: "• აღწერეთ დაბრუნების მიზეზი (სასურველია, თუმცა 14 დღის ვადაში სავალდებულო არ არის)",
          en: "• Describe the reason for the return (helpful, though not required within the 14-day period)",
          ru: "• Опишите причину возврата (желательно, но в течение 14 дней не обязательно)",
        },
        {
          ka: "• ოპერატორი შეგითანხმებთ პროდუქტის დაბრუნების ხერხსა და ვადას",
          en: "• Our operator will agree the return method and timing with you",
          ru: "• Оператор согласует с вами способ и сроки возврата товара",
        },
        {
          ka: "• უმიზეზო დაბრუნებისას (14 დღის ვადაში) ნივთის უკან გამოგზავნის ხარჯი ეკისრება მომხმარებელს. ქარხნული წუნის შემთხვევაში ამ ხარჯს სრულად ვფარავთ ჩვენ (იხ. მე-5 პუნქტი)",
          en: "• For a no-reason return within the 14-day period, the cost of shipping the item back is borne by the customer. For a manufacturing defect, we cover this cost in full (see section 5)",
          ru: "• При возврате без объяснения причин (в течение 14 дней) расходы на пересылку товара обратно несёт покупатель. В случае заводского брака эти расходы полностью несём мы (см. пункт 5)",
        },
      ],
    },
    {
      heading: { ka: "3. თანხის დაბრუნება", en: "3. Refunds", ru: "3. Возврат средств" },
      body: [
        {
          ka: "თანხა დაბრუნდება პროდუქტის მიღებისა და მდგომარეობის შემოწმებიდან არაუგვიანეს 14 კალენდარული დღისა, იმავე ხერხით, რომლითაც განხორციელდა გადახდა.",
          en: "Refunds are issued no later than 14 calendar days after we receive the product and verify its condition, using the same payment method as the original transaction.",
          ru: "Средства возвращаются не позднее 14 календарных дней после получения товара и проверки его состояния, тем же способом, которым была произведена оплата.",
        },
      ],
    },
    {
      heading: {
        ka: "4. როდის არ ვრცელდება დაბრუნება",
        en: "4. When returns do not apply",
        ru: "4. Когда возврат не применяется",
      },
      body: [
        {
          ka: "• ინდივიდუალური შეკვეთით დამზადებული ან მომხმარებლის პარამეტრებზე მორგებული ნაწარმი",
          en: "• Goods made to order or customised to the customer's specification",
          ru: "• Товары, изготовленные на заказ или адаптированные под параметры покупателя",
        },
        {
          ka: "• ჰიგიენური დანიშნულების პროდუქცია, რომლის დალუქვაც დარღვეულია",
          en: "• Hygiene-related products whose seal has been broken",
          ru: "• Товары гигиенического назначения с нарушенной упаковкой",
        },
        {
          ka: "• პროდუქტი, რომელიც დაზიანებულია მომხმარებლის მიერ არასწორი გამოყენების შედეგად",
          en: "• Products damaged as a result of improper use by the customer",
          ru: "• Товары, повреждённые в результате неправильного использования покупателем",
        },
      ],
    },
    {
      heading: {
        ka: "5. დეფექტური პროდუქტი",
        en: "5. Defective products",
        ru: "5. Дефектный товар",
      },
      body: [
        {
          ka: "თუ პროდუქტს აღმოაჩნდა ქარხნული წუნი, გთხოვთ დაგვიკავშირდეთ დაუყოვნებლივ. ასეთ შემთხვევაში პროდუქტი შეიცვლება, შეკეთდება ან თანხა დაბრუნდება, არჩევანი კანონმდებლობით დადგენილი წესით განისაზღვრება. დეფექტური პროდუქტის დაბრუნების ხარჯს ვანაზღაურებთ ჩვენ.",
          en: "If a product has a manufacturing defect, please contact us immediately. In that case the product will be replaced, repaired, or refunded, as determined under applicable law. We cover the cost of returning a defective product.",
          ru: "Если у товара обнаружен заводской дефект, пожалуйста, свяжитесь с нами незамедлительно. В этом случае товар будет заменён, отремонтирован либо средства будут возвращены в порядке, установленном законодательством. Расходы на возврат дефектного товара несём мы.",
        },
      ],
    },
  ],
};

const DELIVERY: LegalDocument = {
  slug: "delivery",
  title: {
    ka: "მიწოდების პირობები",
    en: "Delivery Terms",
    ru: "Условия доставки",
  },
  intro: {
    ka: "მიწოდებას ვახორციელებთ საქართველოს მასშტაბით. ზუსტ ვადასა და ღირებულებას ოპერატორი შეკვეთის დადასტურებისას გაცნობებთ.",
    en: "We deliver across Georgia. Exact timing and cost are confirmed by our operator when your order is accepted.",
    ru: "Мы осуществляем доставку по всей Грузии. Точные сроки и стоимость сообщает оператор при подтверждении заказа.",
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
          ka: "მარაგში არსებული პროდუქცია იგზავნება შეკვეთის დადასტურებიდან უმოკლეს ვადაში. მიწოდების ზუსტი დღე შეთანხმდება ოპერატორთან, რადგან ის დამოკიდებულია რეგიონსა და პროდუქტის გაბარიტებზე.",
          en: "Items in stock are dispatched as soon as possible after the order is confirmed. The exact delivery day is agreed with the operator, as it depends on the region and the size of the item.",
          ru: "Товары в наличии отправляются в кратчайшие сроки после подтверждения заказа. Точный день доставки согласуется с оператором, поскольку зависит от региона и габаритов товара.",
        },
      ],
    },
    {
      heading: { ka: "3. ღირებულება", en: "3. Cost", ru: "3. Стоимость" },
      body: [
        {
          ka: "მიწოდების ღირებულება დამოკიდებულია რეგიონსა და პროდუქტის წონა-გაბარიტებზე. საბოლოო თანხას ოპერატორი გაცნობებთ შეკვეთის დადასტურებამდე, დამატებითი, წინასწარ შეუთანხმებელი გადასახადი არ დაგერიცხებათ.",
          en: "Delivery cost depends on the region and the weight and dimensions of the item. The operator informs you of the final amount before the order is confirmed, no additional, unagreed charges are applied.",
          ru: "Стоимость доставки зависит от региона, веса и габаритов товара. Итоговую сумму оператор сообщает до подтверждения заказа, дополнительные несогласованные платежи не начисляются.",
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

export const LEGAL_DOCUMENTS: Record<LegalDocument["slug"], LegalDocument> = {
  terms: TERMS,
  returns: RETURNS,
  delivery: DELIVERY,
  privacy: PRIVACY,
};
