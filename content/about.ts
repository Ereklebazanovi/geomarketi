import type { LocalizedString } from "@/types";

/**
 * „ჩვენს შესახებ“ გვერდის ტექსტი.
 *
 * ბანკის განაცხადისთვის ეს გვერდი მნიშვნელოვანია: ის ადასტურებს, რომ საიტს
 * უდგას რეალური კომპანია. კონკრეტული რიცხვები (დაარსების წელი, ფილიალები)
 * განზრახ არ წერია, ისინი კლიენტმა უნდა დაადასტუროს, თორემ განაცხადში
 * გადამოწმებისას შეუსაბამობა გამოვლინდება.
 */

export type AboutBlock = {
  heading: LocalizedString;
  body: LocalizedString;
};

export const ABOUT_INTRO: LocalizedString = {
  ka: "Geo Marti არის საყოფაცხოვრებო და ციფრული ტექნიკის ონლაინ მაღაზია. ჩვენი მიზანია, ხარისხიანი ტექნიკა ხელმისაწვდომი გავხადოთ საქართველოს ნებისმიერ კუთხეში, გასაგები ფასით, გარკვეული პირობებით და რეალური მხარდაჭერით ყიდვის შემდეგაც.",
  en: "Geo Marti is an online store for home and digital appliances. Our aim is to make quality appliances available anywhere in Georgia, at a clear price, on clear terms, with real support after the sale.",
  ru: "Geo Marti является интернет-магазином бытовой и цифровой техники. Мы стремимся сделать качественную технику доступной в любом уголке Грузии: с понятной ценой, ясными условиями и реальной поддержкой после покупки.",
};

export const ABOUT_BLOCKS: AboutBlock[] = [
  {
    heading: { ka: "რას ვთავაზობთ", en: "What we offer", ru: "Что мы предлагаем" },
    body: {
      ka: "ჩვენს კატალოგში წარმოდგენილია მობილური ტელეფონები, კომპიუტერები, ტელევიზორები, სარეცხი მანქანები, სამზარეულოს და საყოფაცხოვრებო ტექნიკა, გათბობა-გაგრილების სისტემები, ბაღისა და ეზოს ინვენტარი, საბავშვო და ავტოსაქონელი. ცალკე მიმართულებაა კოტეჯები, აუზები, ავეჯი და აგროტექნიკა, სადაც პროექტი ინდივიდუალურად თანხმდება.",
      en: "Our catalogue covers mobile phones, computers, TVs, washing machines, kitchen and household appliances, heating and cooling, garden and yard equipment, kids' and car products. A separate line of business covers cottages, pools, furniture and agricultural machinery, where each project is agreed individually.",
      ru: "В нашем каталоге представлены мобильные телефоны, компьютеры, телевизоры, стиральные машины, кухонная и бытовая техника, системы отопления и охлаждения, садовый инвентарь, детские и автотовары. Отдельное направление, коттеджи, бассейны, мебель и сельхозтехника, где проект согласуется индивидуально.",
    },
  },
  {
    heading: { ka: "როგორ ვმუშაობთ", en: "How we work", ru: "Как мы работаем" },
    body: {
      ka: "შეკვეთის გაფორმების შემდეგ ოპერატორი დაგიკავშირდებათ, დაგიდასტურებთ პროდუქტის ხელმისაწვდომობას და შეგითანხმებთ მიწოდების ვადასა და ღირებულებას. ფასს წინასწარ გეტყვით, დამატებითი, შეუთანხმებელი გადასახადი არ დაგერიცხებათ.",
      en: "After you place an order, an operator contacts you, confirms availability and agrees the delivery time and cost. You are told the price in advance, no additional, unagreed charges are applied.",
      ru: "После оформления заказа оператор свяжется с вами, подтвердит наличие товара и согласует срок и стоимость доставки. Цену вы узнаёте заранее, дополнительные несогласованные платежи не начисляются.",
    },
  },
  {
    heading: { ka: "გარანტია და სერვისი", en: "Warranty and service", ru: "Гарантия и сервис" },
    body: {
      ka: "ტექნიკაზე ვრცელდება მწარმოებლის საგარანტიო პირობები. თუ პროდუქტს ქარხნული წუნი აღმოაჩნდა, ჩვენ ვიღებთ პასუხისმგებლობას მის შეცვლაზე, შეკეთებაზე ან თანხის დაბრუნებაზე. დისტანციურად შეძენილი პროდუქტის დაბრუნება შესაძლებელია მიღებიდან 14 დღის განმავლობაში.",
      en: "Products are covered by the manufacturer's warranty. If an item has a manufacturing defect, we take responsibility for replacing it, repairing it, or refunding you. Products bought remotely can be returned within 14 days of receipt.",
      ru: "На технику распространяется гарантия производителя. Если у товара обнаружен заводской дефект, мы берём на себя ответственность за замену, ремонт или возврат средств. Товар, приобретённый дистанционно, можно вернуть в течение 14 дней с момента получения.",
    },
  },
];
