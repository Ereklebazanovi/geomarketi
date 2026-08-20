/**
 * სატესტო კატალოგის მონაცემები.
 *
 * ⚠ ეს არ არის კლიენტის პროდუქცია. შეთავაზების §7 ცხადად ამბობს, რომ
 * ფოტოგრაფია და ტექსტების წერა სამუშაოს მოცულობაში არ შედის. ეს ჩანაწერები
 * მხოლოდ იმისთვისაა, რომ დიზაინი, ფილტრაცია და ძებნა ცარიელ ბადეზე კი არა,
 * რეალურ მოცულობაზე შევაფასოთ. გაშვებამდე წასაშლელია:
 *
 *   npm run seed:demo -- --remove
 *
 * სტრუქტურა:
 * - `LABELS` — მახასიათებლების სახელები ერთხელ ითარგმნება და მრავალჯერ იხმარება
 * - `u()` — მნიშვნელობა, რომელიც სამივე ენაზე ერთნაირია (რიცხვები, ერთეულები)
 * - `PHOTOS` — Unsplash-ის იდენტიფიკატორები. ნაწილი შეიძლება არ არსებობდეს,
 *   ამიტომ სკრიპტი ამოწმებს და ჩავარდნილს კატეგორიის ფოტოთი ანაცვლებს
 */

export type Loc = { ka: string; en: string; ru: string };

/** მნიშვნელობა, რომელიც სამივე ენაზე ერთნაირად იწერება. */
export function u(value: string): Loc {
  return { ka: value, en: value, ru: value };
}

/** მახასიათებლების სახელები — ერთხელ ითარგმნება, ბევრჯერ გამოიყენება. */
export const LABELS = {
  screen: { ka: "ეკრანი", en: "Display", ru: "Экран" },
  memory: { ka: "მეხსიერება", en: "Storage", ru: "Память" },
  ram: { ka: "ოპერატიული", en: "RAM", ru: "Оперативная память" },
  camera: { ka: "კამერა", en: "Camera", ru: "Камера" },
  battery: { ka: "ბატარეა", en: "Battery", ru: "Аккумулятор" },
  processor: { ka: "პროცესორი", en: "Processor", ru: "Процессор" },
  diagonal: { ka: "დიაგონალი", en: "Screen size", ru: "Диагональ" },
  resolution: { ka: "გარჩევადობა", en: "Resolution", ru: "Разрешение" },
  capacity: { ka: "მოცულობა", en: "Capacity", ru: "Объём" },
  power: { ka: "სიმძლავრე", en: "Power", ru: "Мощность" },
  warranty: { ka: "გარანტია", en: "Warranty", ru: "Гарантия" },
  energy: { ka: "ენერგოკლასი", en: "Energy class", ru: "Класс энергопотребления" },
  material: { ka: "მასალა", en: "Material", ru: "Материал" },
  size: { ka: "ზომა", en: "Dimensions", ru: "Размеры" },
  weight: { ka: "წონა", en: "Weight", ru: "Вес" },
  os: { ka: "ოპერაციული სისტემა", en: "Operating system", ru: "Операционная система" },
  spin: { ka: "ბრუნვა", en: "Spin speed", ru: "Отжим" },
  area: { ka: "ფართობი", en: "Coverage", ru: "Площадь" },
} satisfies Record<string, Loc>;

export type LabelKey = keyof typeof LABELS;

export type DemoProduct = {
  /** დოკუმენტის id და slug. ყოველთვის "demo-"-ით იწყება, რომ წაშლა მარტივი იყოს. */
  id: string;
  categoryId: string;
  title: Loc;
  description: Loc;
  brand: string;
  sku: string;
  /** ლარი. `null` = შეთანხმებით */
  price: number | null;
  oldPrice?: number | null;
  inStock?: boolean;
  /** Unsplash-ის იდენტიფიკატორები; პირველი მთავარი ფოტოა */
  photos: string[];
  specs: Array<{ k: LabelKey; v: Loc }>;
};

/*
  ── მობილური ტელეფონები ──
  ყველაზე დიდი კატეგორია: ფილტრაცია ბრენდით და ფასის დიაპაზონით სწორედ
  აქ უნდა გამოჩნდეს დამაჯერებლად.
*/
const MOBILE: DemoProduct[] = [
  {
    id: "demo-phone-samsung-s24-ultra",
    categoryId: "mobiluri-telefonebi",
    title: u("Samsung Galaxy S24 Ultra 256GB"),
    description: {
      ka: "ტიტანის კორპუსი, ჩაშენებული S Pen და 200 მეგაპიქსელიანი მთავარი კამერა. ეკრანი მზეზეც კარგად იკითხება.",
      en: "Titanium body, built-in S Pen and a 200 MP main camera. The display stays readable in direct sunlight.",
      ru: "Титановый корпус, встроенный S Pen и основная камера 200 Мп. Экран читается даже на солнце.",
    },
    brand: "Samsung",
    sku: "SM-S928B",
    price: 3299,
    oldPrice: 3699,
    photos: ["photo-1610945415295-d9bbf067e59c", "photo-1592890288564-76628a30a657"],
    specs: [
      { k: "screen", v: u('6.8" QHD+ AMOLED 120Hz') },
      { k: "memory", v: u("256 GB") },
      { k: "ram", v: u("12 GB") },
      { k: "camera", v: u("200 MP + 12 MP + 50 MP") },
      { k: "battery", v: u("5000 mAh") },
      { k: "warranty", v: { ka: "24 თვე", en: "24 months", ru: "24 месяца" } },
    ],
  },
  {
    id: "demo-phone-iphone-15-pro",
    categoryId: "mobiluri-telefonebi",
    title: u("Apple iPhone 15 Pro 128GB"),
    description: {
      ka: "A17 Pro პროცესორი და ტიტანის კორპუსი. USB-C პორტი და მოქმედების ღილაკი, რომელსაც თავად აკონფიგურირებ.",
      en: "A17 Pro chip in a titanium body. USB-C port and a configurable Action button.",
      ru: "Процессор A17 Pro и титановый корпус. Порт USB-C и настраиваемая кнопка «Действие».",
    },
    brand: "Apple",
    sku: "MTUW3",
    price: 3450,
    photos: ["photo-1695048133142-1a20484d2569", "photo-1592286927505-1def25115558"],
    specs: [
      { k: "screen", v: u('6.1" Super Retina XDR') },
      { k: "memory", v: u("128 GB") },
      { k: "camera", v: u("48 MP + 12 MP + 12 MP") },
      { k: "processor", v: u("Apple A17 Pro") },
      { k: "os", v: u("iOS 17") },
    ],
  },
  {
    id: "demo-phone-xiaomi-redmi-note-13",
    categoryId: "mobiluri-telefonebi",
    title: u("Xiaomi Redmi Note 13 Pro 256GB"),
    description: {
      ka: "საშუალო ფასის სეგმენტის ერთ-ერთი ყველაზე გაწონასწორებული მოდელი. 67 ვატიანი დატენვა ნახევარ საათში ავსებს ბატარეას.",
      en: "One of the best balanced models in the mid range. 67 W charging fills the battery in about half an hour.",
      ru: "Одна из самых сбалансированных моделей среднего сегмента. Зарядка 67 Вт заполняет батарею примерно за полчаса.",
    },
    brand: "Xiaomi",
    sku: "2312DRA50G",
    price: 899,
    oldPrice: 1049,
    photos: ["photo-1598327105666-5b89351aff97", "photo-1511707171634-5f897ff02aa9"],
    specs: [
      { k: "screen", v: u('6.67" AMOLED 120Hz') },
      { k: "memory", v: u("256 GB") },
      { k: "ram", v: u("8 GB") },
      { k: "battery", v: u("5100 mAh") },
    ],
  },
  {
    id: "demo-phone-samsung-a55",
    categoryId: "mobiluri-telefonebi",
    title: u("Samsung Galaxy A55 128GB"),
    description: {
      ka: "ლითონის ჩარჩო და ოთხწლიანი სისტემური განახლებები. ყოველდღიური გამოყენებისთვის გათვლილი მოდელი.",
      en: "Metal frame and four years of system updates. Built for everyday use.",
      ru: "Металлическая рамка и четыре года обновлений системы. Модель для повседневного использования.",
    },
    brand: "Samsung",
    sku: "SM-A556E",
    price: 1149,
    photos: ["photo-1523206489230-c012c64b2b48", "photo-1580910051074-3eb694886505"],
    specs: [
      { k: "screen", v: u('6.6" Super AMOLED') },
      { k: "memory", v: u("128 GB") },
      { k: "ram", v: u("8 GB") },
      { k: "battery", v: u("5000 mAh") },
    ],
  },
  {
    id: "demo-phone-iphone-13",
    categoryId: "mobiluri-telefonebi",
    title: u("Apple iPhone 13 128GB"),
    description: {
      ka: "ჯერ კიდევ აქტუალური მოდელი, რომელიც ახალ iOS-ს იღებს. კომპაქტური კორპუსი და სტაბილური კამერა.",
      en: "Still a current model that receives new iOS versions. Compact body and a dependable camera.",
      ru: "По-прежнему актуальная модель, получающая новые версии iOS. Компактный корпус и стабильная камера.",
    },
    brand: "Apple",
    sku: "MLPF3",
    price: 1890,
    oldPrice: 2190,
    photos: ["photo-1632633728024-e1fd4bef561a", "photo-1591337676887-a217a6970a8a"],
    specs: [
      { k: "screen", v: u('6.1" Super Retina XDR') },
      { k: "memory", v: u("128 GB") },
      { k: "processor", v: u("Apple A15 Bionic") },
      { k: "os", v: u("iOS 17") },
    ],
  },
  {
    id: "demo-phone-xiaomi-14",
    categoryId: "mobiluri-telefonebi",
    title: u("Xiaomi 14 512GB"),
    description: {
      ka: "Leica-სთან ერთად შემუშავებული ოპტიკა და Snapdragon 8 Gen 3. კომპაქტური კორპუსი დროშისეული მახასიათებლებით.",
      en: "Optics co-engineered with Leica and a Snapdragon 8 Gen 3. Flagship specs in a compact body.",
      ru: "Оптика, разработанная с Leica, и Snapdragon 8 Gen 3. Флагманские характеристики в компактном корпусе.",
    },
    brand: "Xiaomi",
    sku: "23127PN0CG",
    price: 2450,
    photos: ["photo-1567581935884-3349723552ca", "photo-1616348436168-de43ad0db179"],
    specs: [
      { k: "screen", v: u('6.36" LTPO AMOLED') },
      { k: "memory", v: u("512 GB") },
      { k: "ram", v: u("12 GB") },
      { k: "processor", v: u("Snapdragon 8 Gen 3") },
    ],
  },
  {
    id: "demo-phone-honor-x9b",
    categoryId: "mobiluri-telefonebi",
    title: u("Honor X9b 256GB"),
    description: {
      ka: "გამაგრებული ეკრანი და დიდი ბატარეა. მოდელი მათთვის, ვისაც ტელეფონი ხშირად უვარდება.",
      en: "Reinforced display and a large battery. A model for people who drop their phone often.",
      ru: "Усиленный экран и большой аккумулятор. Модель для тех, кто часто роняет телефон.",
    },
    brand: "Honor",
    sku: "ALI-NX1",
    price: 949,
    photos: ["photo-1546054454-aa26e2b734c7", "photo-1512499617640-c74ae3a79d37"],
    specs: [
      { k: "screen", v: u('6.78" AMOLED') },
      { k: "memory", v: u("256 GB") },
      { k: "battery", v: u("5800 mAh") },
    ],
  },
  {
    id: "demo-phone-samsung-a15",
    categoryId: "mobiluri-telefonebi",
    title: u("Samsung Galaxy A15 128GB"),
    description: {
      ka: "საბაზისო მოდელი, რომელიც ყოველდღიურ ამოცანებს დამაჯერებლად ართმევს თავს. კარგი არჩევანი პირველ სმარტფონად.",
      en: "An entry level model that handles everyday tasks well. A solid choice for a first smartphone.",
      ru: "Базовая модель, которая уверенно справляется с повседневными задачами. Хороший выбор для первого смартфона.",
    },
    brand: "Samsung",
    sku: "SM-A155F",
    price: 549,
    oldPrice: 649,
    photos: ["photo-1574944985070-8f3ebc6b79d2", "photo-1585060544812-6b45742d762f"],
    specs: [
      { k: "screen", v: u('6.5" Super AMOLED') },
      { k: "memory", v: u("128 GB") },
      { k: "battery", v: u("5000 mAh") },
    ],
  },
  {
    id: "demo-phone-google-pixel-8",
    categoryId: "mobiluri-telefonebi",
    title: u("Google Pixel 8 128GB"),
    description: {
      ka: "სუფთა Android და შვიდწლიანი განახლებები. კამერის დამუშავება პროგრამულად ხდება და შედეგი მკვეთრად გამოირჩევა.",
      en: "Clean Android with seven years of updates. Camera processing is done in software and the results stand out.",
      ru: "Чистый Android и семь лет обновлений. Обработка камеры выполняется программно, и результат заметно выделяется.",
    },
    brand: "Google",
    sku: "GA04803",
    price: 2190,
    photos: ["photo-1598965402089-897ce52e8355", "photo-1580910051074-3eb694886505"],
    specs: [
      { k: "screen", v: u('6.2" Actua OLED') },
      { k: "memory", v: u("128 GB") },
      { k: "processor", v: u("Google Tensor G3") },
      { k: "camera", v: u("50 MP + 12 MP") },
    ],
  },
  {
    id: "demo-phone-nokia-g42",
    categoryId: "mobiluri-telefonebi",
    title: u("Nokia G42 5G 128GB"),
    description: {
      ka: "შესაკეთებლად გათვლილი კორპუსი: უკანა პანელი და ბატარეა ხელით იცვლება. სამწლიანი უსაფრთხოების განახლებები.",
      en: "Designed to be repaired: the back panel and battery can be replaced by hand. Three years of security updates.",
      ru: "Корпус рассчитан на ремонт: заднюю панель и аккумулятор можно заменить вручную. Три года обновлений безопасности.",
    },
    brand: "Nokia",
    sku: "TA-1581",
    price: 629,
    inStock: false,
    photos: ["photo-1511707171634-5f897ff02aa9", "photo-1512499617640-c74ae3a79d37"],
    specs: [
      { k: "screen", v: u('6.56" HD+') },
      { k: "memory", v: u("128 GB") },
      { k: "battery", v: u("5000 mAh") },
    ],
  },
];

/* ── კომპიუტერები ── */
const COMPUTERS: DemoProduct[] = [
  {
    id: "demo-pc-macbook-air-m3",
    categoryId: "kompiuterebi",
    title: u("Apple MacBook Air 13 M3 256GB"),
    description: {
      ka: "უვენტილატორო კორპუსი, ანუ სრული სიჩუმე. ბატარეა სამუშაო დღეს ბოლომდე უძლებს.",
      en: "Fanless body, which means complete silence. The battery lasts a full working day.",
      ru: "Корпус без вентилятора, то есть полная тишина. Батареи хватает на весь рабочий день.",
    },
    brand: "Apple",
    sku: "MRXN3",
    price: 3190,
    photos: ["photo-1517336714731-489689fd1ca8", "photo-1541807084-5c52b6b3adef"],
    specs: [
      { k: "processor", v: u("Apple M3, 8 cores") },
      { k: "memory", v: u("256 GB SSD") },
      { k: "ram", v: u("8 GB") },
      { k: "screen", v: u('13.6" Liquid Retina') },
    ],
  },
  {
    id: "demo-pc-lenovo-ideapad-3",
    categoryId: "kompiuterebi",
    title: u("Lenovo IdeaPad 3 15 i5 512GB"),
    description: {
      ka: "საოფისე და სასწავლო ამოცანების სამუშაო ცხენი. ოპერატიული მეხსიერება ხელით იზრდება.",
      en: "A workhorse for office and study tasks. The RAM can be upgraded by hand.",
      ru: "Рабочая лошадка для офисных и учебных задач. Оперативную память можно увеличить вручную.",
    },
    brand: "Lenovo",
    sku: "82RK00",
    price: 1749,
    oldPrice: 1990,
    photos: ["photo-1525547719571-a2d4ac8945e2", "photo-1496181133206-80ce9b88a853"],
    specs: [
      { k: "processor", v: u("Intel Core i5-1235U") },
      { k: "memory", v: u("512 GB SSD") },
      { k: "ram", v: u("16 GB") },
      { k: "screen", v: u('15.6" FHD') },
    ],
  },
  {
    id: "demo-pc-asus-tuf-gaming",
    categoryId: "kompiuterebi",
    title: u("ASUS TUF Gaming F15 RTX 4060"),
    description: {
      ka: "სათამაშო ლეპტოპი გამაგრებული კორპუსით. გაგრილების სისტემა დატვირთვის ქვეშაც ინარჩუნებს სტაბილურ სიხშირეს.",
      en: "A gaming laptop with a reinforced chassis. The cooling system holds stable clocks under load.",
      ru: "Игровой ноутбук с усиленным корпусом. Система охлаждения удерживает стабильные частоты под нагрузкой.",
    },
    brand: "ASUS",
    sku: "FX507VV",
    price: 4290,
    photos: ["photo-1603302576837-37561b2e2302", "photo-1593640408182-31c70c8268f5"],
    specs: [
      { k: "processor", v: u("Intel Core i7-13620H") },
      { k: "memory", v: u("1 TB SSD") },
      { k: "ram", v: u("16 GB DDR5") },
      { k: "screen", v: u('15.6" FHD 144Hz') },
    ],
  },
  {
    id: "demo-pc-hp-pavilion-aio",
    categoryId: "kompiuterebi",
    title: u("HP Pavilion All-in-One 24"),
    description: {
      ka: "მონობლოკი, რომელშიც სისტემური ბლოკი ეკრანშივეა ჩაშენებული. მაგიდაზე მხოლოდ ერთი კაბელი რჩება.",
      en: "An all-in-one where the system unit is built into the display. Only one cable stays on the desk.",
      ru: "Моноблок, в котором системный блок встроен в экран. На столе остаётся только один кабель.",
    },
    brand: "HP",
    sku: "24-CA2010",
    price: 2890,
    photos: ["photo-1547082299-de196ea013d6", "photo-1531297484001-80022131f5a1"],
    specs: [
      { k: "screen", v: u('23.8" FHD') },
      { k: "processor", v: u("Intel Core i5-1335U") },
      { k: "ram", v: u("8 GB") },
      { k: "memory", v: u("512 GB SSD") },
    ],
  },
  {
    id: "demo-pc-dell-monitor-27",
    categoryId: "kompiuterebi",
    title: u("Dell S2721DS 27 QHD მონიტორი"),
    description: {
      ka: "IPS მატრიცა და სიმაღლეში რეგულირებადი საყრდენი. თვალის დაღლილობის შემცირების რეჟიმით.",
      en: "IPS panel with a height adjustable stand. Includes an eye comfort mode.",
      ru: "IPS-матрица и подставка с регулировкой по высоте. Есть режим снижения нагрузки на глаза.",
    },
    brand: "Dell",
    sku: "S2721DS",
    price: 899,
    oldPrice: 1090,
    photos: ["photo-1527443224154-c4a3942d3acf", "photo-1616763355603-9755a640a287"],
    specs: [
      { k: "diagonal", v: u('27"') },
      { k: "resolution", v: u("2560 x 1440") },
      { k: "screen", v: u("IPS, 75Hz") },
    ],
  },
  {
    id: "demo-pc-logitech-mk270",
    categoryId: "kompiuterebi",
    title: u("Logitech MK270 კლავიატურა და მაუსი"),
    description: {
      ka: "უსადენო კომპლექტი ერთი მიმღებით. ბატარეა კლავიატურაზე ორ წელს უძლებს.",
      en: "A wireless set that uses a single receiver. The keyboard battery lasts up to two years.",
      ru: "Беспроводной комплект с одним приёмником. Батареи клавиатуры хватает до двух лет.",
    },
    brand: "Logitech",
    sku: "920-004509",
    price: 149,
    photos: ["photo-1587829741301-dc798b83add3", "photo-1541140532154-b024d705b90a"],
    specs: [{ k: "power", v: { ka: "უსადენო, 2.4 GHz", en: "Wireless, 2.4 GHz", ru: "Беспроводной, 2.4 ГГц" } }],
  },
  {
    id: "demo-pc-samsung-ssd-t7",
    categoryId: "kompiuterebi",
    title: u("Samsung Portable SSD T7 1TB"),
    description: {
      ka: "ჯიბის ზომის გარე დისკი, რომელიც წამში 1050 მეგაბაიტს კითხულობს. ლითონის კორპუსი დარტყმას უძლებს.",
      en: "A pocket sized external drive reading at 1050 MB/s. The metal body withstands drops.",
      ru: "Внешний диск карманного размера со скоростью чтения 1050 МБ/с. Металлический корпус выдерживает падения.",
    },
    brand: "Samsung",
    sku: "MU-PC1T0T",
    price: 399,
    photos: ["photo-1531492746076-161ca9bcad58", "photo-1597872200969-2b65d56bd16b"],
    specs: [
      { k: "capacity", v: u("1 TB") },
      { k: "weight", v: u("58 g") },
    ],
  },
  {
    id: "demo-pc-canon-pixma",
    categoryId: "kompiuterebi",
    title: u("Canon PIXMA G3430 პრინტერი"),
    description: {
      ka: "ჩასასხმელი მელნის სისტემა, ანუ ბეჭდვის თვითღირებულება მკვეთრად დაბალია. სკანერი და Wi-Fi ჩაშენებულია.",
      en: "Refillable ink system, so the cost per page is much lower. Scanner and Wi-Fi are built in.",
      ru: "Система с заправляемыми чернилами, поэтому себестоимость печати значительно ниже. Сканер и Wi-Fi встроены.",
    },
    brand: "Canon",
    sku: "G3430",
    price: 749,
    inStock: false,
    photos: ["photo-1612815154858-60aa4c59eaa6", "photo-1531297484001-80022131f5a1"],
    specs: [{ k: "power", v: { ka: "Wi-Fi, USB", en: "Wi-Fi, USB", ru: "Wi-Fi, USB" } }],
  },
];

/* ── ტელევიზორები ── */
const TVS: DemoProduct[] = [
  {
    id: "demo-tv-lg-55-oled",
    categoryId: "televizorebi",
    title: u("LG OLED55C4 55 4K"),
    description: {
      ka: "OLED პანელი, სადაც შავი ნამდვილად შავია, რადგან პიქსელი მთლიანად ითიშება. ოთახის განათებას არ სჭირდება ჩაბნელება.",
      en: "An OLED panel where black is truly black because the pixel switches off completely. No need to dim the room.",
      ru: "OLED-панель, где чёрный по-настоящему чёрный, потому что пиксель полностью выключается. Затемнять комнату не нужно.",
    },
    brand: "LG",
    sku: "OLED55C4",
    price: 4890,
    oldPrice: 5590,
    photos: ["photo-1593784991095-a205069470b6", "photo-1461151304267-38535e780c79"],
    specs: [
      { k: "diagonal", v: u('55"') },
      { k: "resolution", v: u("3840 x 2160") },
      { k: "os", v: u("webOS") },
    ],
  },
  {
    id: "demo-tv-samsung-65-qled",
    categoryId: "televizorebi",
    title: u("Samsung QE65Q60D 65 QLED"),
    description: {
      ka: "დიდი ეკრანი ნათელი ოთახისთვის: QLED ანარეკლს კარგად უმკლავდება. სამი HDMI პორტი.",
      en: "A large screen for a bright room: QLED handles reflections well. Three HDMI ports.",
      ru: "Большой экран для светлой комнаты: QLED хорошо справляется с отражениями. Три порта HDMI.",
    },
    brand: "Samsung",
    sku: "QE65Q60D",
    price: 3690,
    photos: ["photo-1509281373149-e957c6296406", "photo-1552975084-6e027cd345c2"],
    specs: [
      { k: "diagonal", v: u('65"') },
      { k: "resolution", v: u("3840 x 2160") },
      { k: "os", v: u("Tizen") },
    ],
  },
  {
    id: "demo-tv-xiaomi-43",
    categoryId: "televizorebi",
    title: u("Xiaomi TV A2 43 4K"),
    description: {
      ka: "სამზარეულოსთვის ან საძინებლისთვის გათვლილი ზომა. Google TV ჩაშენებულია, ცალკე მოწყობილობა არ სჭირდება.",
      en: "A size aimed at a kitchen or bedroom. Google TV is built in, no extra box needed.",
      ru: "Размер, рассчитанный на кухню или спальню. Google TV встроен, отдельная приставка не нужна.",
    },
    brand: "Xiaomi",
    sku: "L43M7-EAEU",
    price: 999,
    photos: ["photo-1601944177325-f8867652837f", "photo-1567690187548-f07b1d7bf5a9"],
    specs: [
      { k: "diagonal", v: u('43"') },
      { k: "resolution", v: u("3840 x 2160") },
      { k: "os", v: u("Google TV") },
    ],
  },
  {
    id: "demo-tv-tcl-50",
    categoryId: "televizorebi",
    title: u("TCL 50P755 50 4K"),
    description: {
      ka: "გაწონასწორებული მოდელი მისაღები ოთახისთვის. HDR მხარდაჭერით და თხელი ჩარჩოთი.",
      en: "A balanced model for the living room. HDR support and a slim bezel.",
      ru: "Сбалансированная модель для гостиной. Поддержка HDR и тонкая рамка.",
    },
    brand: "TCL",
    sku: "50P755",
    price: 1290,
    oldPrice: 1490,
    photos: ["photo-1522869635100-9f4c5e86aa37", "photo-1567690187548-f07b1d7bf5a9"],
    specs: [
      { k: "diagonal", v: u('50"') },
      { k: "resolution", v: u("3840 x 2160") },
    ],
  },
  {
    id: "demo-tv-sony-75",
    categoryId: "televizorebi",
    title: u("Sony BRAVIA KD-75X80L 75 4K"),
    description: {
      ka: "დიდი დარბაზისთვის გათვლილი დიაგონალი. სურათის დამუშავების პროცესორი დაბალი ხარისხის სიგნალსაც აუმჯობესებს.",
      en: "A diagonal meant for a large room. The picture processor improves even low quality sources.",
      ru: "Диагональ, рассчитанная на большой зал. Процессор обработки улучшает даже сигнал низкого качества.",
    },
    brand: "Sony",
    sku: "KD-75X80L",
    price: 5990,
    photos: ["photo-1467293622093-9f15c96be70f", "photo-1552975084-6e027cd345c2"],
    specs: [
      { k: "diagonal", v: u('75"') },
      { k: "resolution", v: u("3840 x 2160") },
      { k: "os", v: u("Google TV") },
    ],
  },
  {
    id: "demo-tv-lg-32-hd",
    categoryId: "televizorebi",
    title: u("LG 32LQ630B 32 HD"),
    description: {
      ka: "კომპაქტური მოდელი პატარა ოთახისთვის ან სამზარეულოსთვის. კედელზე დასამაგრებელი სტანდარტული სამაგრით.",
      en: "A compact model for a small room or kitchen. Wall mountable with a standard bracket.",
      ru: "Компактная модель для небольшой комнаты или кухни. Крепится на стену стандартным кронштейном.",
    },
    brand: "LG",
    sku: "32LQ630B",
    price: 649,
    photos: ["photo-1558888401-3cc1de77652d", "photo-1584824486509-112e4181ff6b"],
    specs: [
      { k: "diagonal", v: u('32"') },
      { k: "resolution", v: u("1366 x 768") },
    ],
  },
];

/* ── სარეცხი მანქანები ── */
const WASHING: DemoProduct[] = [
  {
    id: "demo-wash-samsung-ww70",
    categoryId: "saretskhi-mankanebi",
    title: u("Samsung WW70AGAS21A 7კგ"),
    description: {
      ka: "ორთქლის რეჟიმი ალერგენებს ხსნის დამატებითი საშუალებების გარეშე. ჩქარი რეცხვა 15 წუთში.",
      en: "A steam cycle removes allergens without extra detergents. Quick wash in 15 minutes.",
      ru: "Паровой режим удаляет аллергены без дополнительных средств. Быстрая стирка за 15 минут.",
    },
    brand: "Samsung",
    sku: "WW70AGAS21A",
    price: 1499,
    oldPrice: 1749,
    photos: ["photo-1626806819282-2c1dc01a5e0c", "photo-1610557892470-55d9e80c0bce"],
    specs: [
      { k: "capacity", v: u("7 kg") },
      { k: "spin", v: { ka: "1200 ბრ/წთ", en: "1200 rpm", ru: "1200 об/мин" } },
      { k: "energy", v: u("A+++") },
    ],
  },
  {
    id: "demo-wash-bosch-serie4",
    categoryId: "saretskhi-mankanebi",
    title: u("Bosch Serie 4 WAN28281 8კგ"),
    description: {
      ka: "EcoSilence ძრავა, რომელიც ღამითაც არ უშლის ხელს. ავტომატურად არეგულირებს წყლის რაოდენობას დატვირთვის მიხედვით.",
      en: "An EcoSilence motor quiet enough to run at night. Water use adjusts automatically to the load.",
      ru: "Двигатель EcoSilence достаточно тихий, чтобы работать ночью. Расход воды подстраивается под загрузку.",
    },
    brand: "Bosch",
    sku: "WAN28281",
    price: 2190,
    photos: ["photo-1604335398980-ededcadcc37d", "photo-1582735689369-4fe89db7114c"],
    specs: [
      { k: "capacity", v: u("8 kg") },
      { k: "spin", v: { ka: "1400 ბრ/წთ", en: "1400 rpm", ru: "1400 об/мин" } },
      { k: "energy", v: u("A+++") },
    ],
  },
  {
    id: "demo-wash-beko-5kg",
    categoryId: "saretskhi-mankanebi",
    title: u("Beko WTV6512BW 5კგ"),
    description: {
      ka: "ვიწრო კორპუსი პატარა აბაზანისთვის. საბაზისო მოდელი, რომელსაც ზედმეტი არაფერი აქვს.",
      en: "A narrow body for a small bathroom. A basic model without extras.",
      ru: "Узкий корпус для маленькой ванной. Базовая модель без лишнего.",
    },
    brand: "Beko",
    sku: "WTV6512BW",
    price: 949,
    photos: ["photo-1585659722983-3a675dabf23d", "photo-1626806819282-2c1dc01a5e0c"],
    specs: [
      { k: "capacity", v: u("5 kg") },
      { k: "size", v: u("60 x 44 x 85 cm") },
    ],
  },
  {
    id: "demo-wash-lg-dryer",
    categoryId: "saretskhi-mankanebi",
    title: u("LG F4DV709H1BE სარეცხი და საშრობი"),
    description: {
      ka: "ერთ მოწყობილობაში რეცხვა და შრობა, ანუ ბალკონზე თოკი აღარ სჭირდება. ორთქლის რეჟიმი ნაოჭებს აგლუვებს.",
      en: "Washing and drying in one machine, so no drying line is needed. A steam cycle smooths creases.",
      ru: "Стирка и сушка в одной машине, поэтому верёвка на балконе не нужна. Паровой режим разглаживает складки.",
    },
    brand: "LG",
    sku: "F4DV709H1BE",
    price: 3290,
    inStock: false,
    photos: ["photo-1567016526105-22da7c13161a", "photo-1610557892470-55d9e80c0bce"],
    specs: [
      { k: "capacity", v: { ka: "9 კგ რეცხვა / 6 კგ შრობა", en: "9 kg wash / 6 kg dry", ru: "9 кг стирка / 6 кг сушка" } },
      { k: "spin", v: { ka: "1400 ბრ/წთ", en: "1400 rpm", ru: "1400 об/мин" } },
    ],
  },
];

/* ── გათბობა და გაგრილება ── */
const CLIMATE: DemoProduct[] = [
  {
    id: "demo-clim-gree-12",
    categoryId: "gatboba-da-gagrileba",
    title: u("Gree Bora 12000 BTU ინვერტორი"),
    description: {
      ka: "ინვერტორული კომპრესორი დენს ზოგავს, რადგან გამორთვა-ჩართვის ნაცვლად სიმძლავრეს არეგულირებს. ზამთარშიც ათბობს.",
      en: "An inverter compressor saves power by modulating output instead of cycling on and off. It also heats in winter.",
      ru: "Инверторный компрессор экономит электроэнергию, регулируя мощность вместо включения и выключения. Зимой также обогревает.",
    },
    brand: "Gree",
    sku: "GWH12AAB",
    price: 1690,
    oldPrice: 1890,
    photos: ["photo-1718203862467-c33159fdc504", "photo-1614633833026-0820552978b6"],
    specs: [
      { k: "power", v: u("12000 BTU") },
      { k: "area", v: { ka: "30 კვ.მ-მდე", en: "up to 30 sq m", ru: "до 30 кв.м" } },
      { k: "energy", v: u("A++") },
    ],
  },
  {
    id: "demo-clim-midea-9",
    categoryId: "gatboba-da-gagrileba",
    title: u("Midea Xtreme 9000 BTU"),
    description: {
      ka: "საძინებლისთვის გათვლილი სიმძლავრე. ღამის რეჟიმში ხმაური 22 დეციბელამდე ეცემა.",
      en: "Sized for a bedroom. In night mode the noise drops to 22 decibels.",
      ru: "Мощность рассчитана на спальню. В ночном режиме шум падает до 22 децибел.",
    },
    brand: "Midea",
    sku: "MSAGBU-09",
    price: 1290,
    photos: ["photo-1614633833026-0820552978b6", "photo-1581094794329-c8112a89af12"],
    specs: [
      { k: "power", v: u("9000 BTU") },
      { k: "area", v: { ka: "22 კვ.მ-მდე", en: "up to 22 sq m", ru: "до 22 кв.м" } },
    ],
  },
  {
    id: "demo-clim-electrolux-heater",
    categoryId: "gatboba-da-gagrileba",
    title: u("Electrolux EOH/M-9209 ზეთის რადიატორი"),
    description: {
      ka: "ცხრა სექცია და თერმოსტატი. არ აშრობს ჰაერს და უსაფრთხოა ბავშვის ოთახში.",
      en: "Nine sections with a thermostat. It does not dry the air and is safe in a child's room.",
      ru: "Девять секций и термостат. Не сушит воздух и безопасен в детской комнате.",
    },
    brand: "Electrolux",
    sku: "EOH/M-9209",
    price: 329,
    photos: ["photo-1581094794329-c8112a89af12", "photo-1523575708161-ad0fc2a9b951"],
    specs: [
      { k: "power", v: u("2000 W") },
      { k: "area", v: { ka: "25 კვ.მ-მდე", en: "up to 25 sq m", ru: "до 25 кв.м" } },
    ],
  },
  {
    id: "demo-clim-ariston-boiler",
    categoryId: "gatboba-da-gagrileba",
    title: u("Ariston Blu1 R 80V წყალგამაცხელებელი"),
    description: {
      ka: "80 ლიტრი ორი ადამიანის ოჯახისთვის. ემალის საფარი კორპუსის შიგნით კოროზიას აჩერებს.",
      en: "80 litres for a household of two. The enamel lining inside stops corrosion.",
      ru: "80 литров для семьи из двух человек. Эмалевое покрытие внутри останавливает коррозию.",
    },
    brand: "Ariston",
    sku: "BLU1-R-80V",
    price: 749,
    photos: ["photo-1585704032915-c3400ca199e7", "photo-1600585152220-90363fe7e115"],
    specs: [
      { k: "capacity", v: u("80 L") },
      { k: "power", v: u("1500 W") },
      { k: "warranty", v: { ka: "36 თვე", en: "36 months", ru: "36 месяцев" } },
    ],
  },
];

/* ── წვრილი ტექნიკა ── */
const SMALL: DemoProduct[] = [
  {
    id: "demo-small-philips-vacuum",
    categoryId: "tsvrili-teknika",
    title: u("Philips PowerPro FC9350 მტვერსასრუტი"),
    description: {
      ka: "უპარკო სისტემა, ანუ ტომრების ყიდვა აღარ სჭირდება. კონტეინერი ერთი მოძრაობით იცლება.",
      en: "A bagless system, so there are no bags to buy. The container empties in one motion.",
      ru: "Безмешковая система, поэтому мешки покупать не нужно. Контейнер опустошается одним движением.",
    },
    brand: "Philips",
    sku: "FC9350",
    price: 549,
    oldPrice: 649,
    photos: ["photo-1558618666-fcd25c85cd64", "photo-1595644258096-69155da290fd"],
    specs: [
      { k: "power", v: u("900 W") },
      { k: "capacity", v: u("1.5 L") },
    ],
  },
  {
    id: "demo-small-dyson-v11",
    categoryId: "tsvrili-teknika",
    title: u("Dyson V11 Absolute უსადენო"),
    description: {
      ka: "უსადენო მტვერსასრუტი, რომელიც ეკრანზე დარჩენილ დროს აჩვენებს. კედლის სამაგრი კომპლექტშია.",
      en: "A cordless vacuum that shows remaining runtime on its screen. A wall dock is included.",
      ru: "Беспроводной пылесос, показывающий оставшееся время работы на экране. Настенное крепление в комплекте.",
    },
    brand: "Dyson",
    sku: "V11-ABS",
    price: 1890,
    photos: ["photo-1527515637462-cff94eecc1ac", "photo-1585771724684-38269d6639fd"],
    specs: [
      { k: "battery", v: { ka: "60 წუთამდე", en: "up to 60 min", ru: "до 60 минут" } },
      { k: "weight", v: u("3 kg") },
    ],
  },
  {
    id: "demo-small-tefal-iron",
    categoryId: "tsvrili-teknika",
    title: u("Tefal FV9845 უთო"),
    description: {
      ka: "ორთქლის დარტყმა 260 გრამი წუთში. ავტომატური გამორთვა, თუ უთო უმოძრაოდ დარჩა.",
      en: "Steam boost of 260 grams per minute. Automatic shutdown if the iron is left idle.",
      ru: "Паровой удар 260 граммов в минуту. Автоотключение, если утюг оставлен без движения.",
    },
    brand: "Tefal",
    sku: "FV9845",
    price: 289,
    photos: ["photo-1517677208171-0bc6725a3e60", "photo-1595644258096-69155da290fd"],
    specs: [{ k: "power", v: u("3000 W") }],
  },
  {
    id: "demo-small-xiaomi-robot",
    categoryId: "tsvrili-teknika",
    title: u("Xiaomi Robot Vacuum S10"),
    description: {
      ka: "ლაზერული ნავიგაცია ბინის რუკას ადგენს და ოთახებს ცალ-ცალკე ასუფთავებს. სველი წმენდაც შეუძლია.",
      en: "Laser navigation maps the flat and cleans rooms separately. It can also mop.",
      ru: "Лазерная навигация строит карту квартиры и убирает комнаты по отдельности. Может также мыть полы.",
    },
    brand: "Xiaomi",
    sku: "BHR5988EU",
    price: 899,
    photos: ["photo-1527515637462-cff94eecc1ac", "photo-1595644258096-69155da290fd"],
    specs: [
      { k: "battery", v: { ka: "130 წუთამდე", en: "up to 130 min", ru: "до 130 минут" } },
      { k: "capacity", v: u("0.4 L") },
    ],
  },
];

/* ── სამზარეულოს ტექნიკა ── */
const KITCHEN: DemoProduct[] = [
  {
    id: "demo-kitchen-bosch-oven",
    categoryId: "samzareulos-teknika",
    title: u("Bosch HBF113BR0 ჩასაშენებელი ღუმელი"),
    description: {
      ka: "ექვსი რეჟიმი და 66 ლიტრი მოცულობა. კარის შუშა სამფენოვანია და გარედან თბილი არ ხდება.",
      en: "Six modes and 66 litres of capacity. The triple glazed door stays cool on the outside.",
      ru: "Шесть режимов и объём 66 литров. Трёхслойное стекло дверцы не нагревается снаружи.",
    },
    brand: "Bosch",
    sku: "HBF113BR0",
    price: 1590,
    photos: ["photo-1556911220-bff31c812dba", "photo-1600489000022-c2086d79f9d4"],
    specs: [
      { k: "capacity", v: u("66 L") },
      { k: "power", v: u("3400 W") },
      { k: "energy", v: u("A") },
    ],
  },
  {
    id: "demo-kitchen-nespresso",
    categoryId: "samzareulos-teknika",
    title: u("Nespresso Vertuo Next ყავის აპარატი"),
    description: {
      ka: "კაფსულის კოდს თვითონ კითხულობს და პარამეტრებს არჩევს. ერთი ღილაკი, ხუთი ჭიქის ზომა.",
      en: "It reads the capsule barcode and picks the settings itself. One button, five cup sizes.",
      ru: "Считывает код капсулы и сам выбирает настройки. Одна кнопка, пять размеров чашки.",
    },
    brand: "Nespresso",
    sku: "GDV1-EU",
    price: 649,
    oldPrice: 799,
    photos: ["photo-1517668808822-9ebb02f2a0e6", "photo-1495474472287-4d71bcdd2085"],
    specs: [
      { k: "capacity", v: u("1.1 L") },
      { k: "power", v: u("1500 W") },
    ],
  },
  {
    id: "demo-kitchen-kitchenaid",
    categoryId: "samzareulos-teknika",
    title: u("KitchenAid Artisan 5KSM175 მიქსერი"),
    description: {
      ka: "პლანეტარული მიქსერი ლითონის კორპუსით. კომპლექტში სამი დამაგრება: ცომისთვის, ათქვეფისთვის და შერევისთვის.",
      en: "A planetary mixer in a metal body. Three attachments included: dough hook, whisk and beater.",
      ru: "Планетарный миксер в металлическом корпусе. В комплекте три насадки: для теста, для взбивания и для перемешивания.",
    },
    brand: "KitchenAid",
    sku: "5KSM175PSEER",
    price: 1790,
    photos: ["photo-1578985545062-69928b1d9587", "photo-1556909212-d5b604d0c90d"],
    specs: [
      { k: "capacity", v: u("4.8 L") },
      { k: "power", v: u("300 W") },
    ],
  },
  {
    id: "demo-kitchen-bosch-hood",
    categoryId: "samzareulos-teknika",
    title: u("Bosch DWK065G60 გამწოვი"),
    description: {
      ka: "დახრილი შუშის პანელი, რომელიც თავს არ ეჯახება. სამი სიჩქარე და LED განათება.",
      en: "An angled glass panel that your head will not hit. Three speeds and LED lighting.",
      ru: "Наклонная стеклянная панель, о которую не ударишься головой. Три скорости и LED-подсветка.",
    },
    brand: "Bosch",
    sku: "DWK065G60",
    price: 899,
    photos: ["photo-1600489000022-c2086d79f9d4", "photo-1556911220-bff31c812dba"],
    specs: [
      { k: "power", v: { ka: "620 კუბ.მ/სთ", en: "620 cu m/h", ru: "620 куб.м/ч" } },
      { k: "size", v: u("60 cm") },
    ],
  },
  {
    id: "demo-kitchen-tefal-fryer",
    categoryId: "samzareulos-teknika",
    title: u("Tefal Easy Fry XXL ეარფრაიერი"),
    description: {
      ka: "ცხელი ჰაერით ხრაკვა, ზეთის გარეშე. 6.2 ლიტრი ოთხკაციანი ოჯახისთვის საკმარისია.",
      en: "Hot air frying without oil. At 6.2 litres it is enough for a family of four.",
      ru: "Обжарка горячим воздухом без масла. Объёма 6.2 литра хватает на семью из четырёх человек.",
    },
    brand: "Tefal",
    sku: "EY801D15",
    price: 549,
    photos: ["photo-1585515320310-259814833e62", "photo-1466637574441-749b8f19452f"],
    specs: [
      { k: "capacity", v: u("6.2 L") },
      { k: "power", v: u("1830 W") },
    ],
  },
];

/* ── საყოფაცხოვრებო ── */
const HOUSEHOLD: DemoProduct[] = [
  {
    id: "demo-house-beko-fridge",
    categoryId: "saqofatskhovrebo",
    title: u("Beko RCNA406E35ZXB მაცივარი"),
    description: {
      ka: "NoFrost სისტემა, ანუ საყინულეს გალღობა აღარ სჭირდება. ორი ცალკე კონტური სუნს არ ურევს.",
      en: "A NoFrost system means the freezer never needs defrosting. Two separate circuits keep odours apart.",
      ru: "Система NoFrost означает, что морозильник не нужно размораживать. Два отдельных контура не смешивают запахи.",
    },
    brand: "Beko",
    sku: "RCNA406E35ZXB",
    price: 2450,
    oldPrice: 2790,
    photos: ["photo-1571175443880-49e1d25b2bc5", "photo-1721613877687-c9099b698faa"],
    specs: [
      { k: "capacity", v: u("362 L") },
      { k: "energy", v: u("A++") },
      { k: "size", v: u("70 x 67 x 203 cm") },
    ],
  },
  {
    id: "demo-house-lg-sidebyside",
    categoryId: "saqofatskhovrebo",
    title: u("LG GC-B247SLUV Side by Side"),
    description: {
      ka: "ორკარიანი მაცივარი წყლის დისპენსერით. ინვერტორული კომპრესორი ათწლიანი გარანტიით.",
      en: "A two door fridge with a water dispenser. The inverter compressor carries a ten year warranty.",
      ru: "Двухдверный холодильник с диспенсером воды. Инверторный компрессор с десятилетней гарантией.",
    },
    brand: "LG",
    sku: "GC-B247SLUV",
    price: 4290,
    photos: ["photo-1584568694244-14fbdf83bd30", "photo-1610557892470-55d9e80c0bce"],
    specs: [
      { k: "capacity", v: u("613 L") },
      { k: "energy", v: u("A+") },
      { k: "warranty", v: { ka: "120 თვე კომპრესორზე", en: "120 months on compressor", ru: "120 месяцев на компрессор" } },
    ],
  },
  {
    id: "demo-house-bosch-dishwasher",
    categoryId: "saqofatskhovrebo",
    title: u("Bosch SMS25AW01R ჭურჭლის სარეცხი"),
    description: {
      ka: "12 კომპლექტი ერთ ციკლში. AquaStop სისტემა წყლის გაჟონვას აჩერებს.",
      en: "Twelve place settings per cycle. The AquaStop system halts any water leak.",
      ru: "Двенадцать комплектов посуды за цикл. Система AquaStop останавливает утечку воды.",
    },
    brand: "Bosch",
    sku: "SMS25AW01R",
    price: 1990,
    photos: ["photo-1584622650111-993a426fbf0a", "photo-1556911220-bff31c812dba"],
    specs: [
      { k: "capacity", v: { ka: "12 კომპლექტი", en: "12 place settings", ru: "12 комплектов" } },
      { k: "energy", v: u("A++") },
    ],
  },
  {
    id: "demo-house-samsung-microwave",
    categoryId: "saqofatskhovrebo",
    title: u("Samsung MS23K3513AK მიკროტალღური"),
    description: {
      ka: "23 ლიტრი და კერამიკული შიდა საფარი, რომელიც ადვილად იწმინდება. ხუთი სიმძლავრის დონე.",
      en: "23 litres with a ceramic interior that wipes clean easily. Five power levels.",
      ru: "23 литра и керамическое внутреннее покрытие, которое легко чистится. Пять уровней мощности.",
    },
    brand: "Samsung",
    sku: "MS23K3513AK",
    price: 449,
    photos: ["photo-1574269909862-7e1d70bb8078", "photo-1585659722983-3a675dabf23d"],
    specs: [
      { k: "capacity", v: u("23 L") },
      { k: "power", v: u("800 W") },
    ],
  },
  {
    id: "demo-house-electrolux-freezer",
    categoryId: "saqofatskhovrebo",
    title: u("Electrolux LUT5NF28W0 საყინულე"),
    description: {
      ka: "ვერტიკალური საყინულე შვიდი უჯრით. დენის გათიშვის შემდეგ 20 საათს ინარჩუნებს ტემპერატურას.",
      en: "An upright freezer with seven drawers. It holds temperature for 20 hours after a power cut.",
      ru: "Вертикальный морозильник с семью ящиками. После отключения электричества держит температуру 20 часов.",
    },
    brand: "Electrolux",
    sku: "LUT5NF28W0",
    price: 2190,
    inStock: false,
    photos: ["photo-1571175443880-49e1d25b2bc5", "photo-1584568694244-14fbdf83bd30"],
    specs: [
      { k: "capacity", v: u("280 L") },
      { k: "energy", v: u("A+") },
    ],
  },
];

export const DEMO_PRODUCTS: DemoProduct[] = [
  ...MOBILE,
  ...COMPUTERS,
  ...TVS,
  ...WASHING,
  ...CLIMATE,
  ...SMALL,
  ...KITCHEN,
  ...HOUSEHOLD,
];

/**
 * კატეგორიის სათადარიგო ფოტო: თუ პროდუქტის Unsplash ID არ არსებობს,
 * სკრიპტი აქედან იღებს. ესენი `seed-category-images.mts`-შია გამოცდილი.
 */
export const CATEGORY_FALLBACK_PHOTO: Record<string, string> = {
  "mobiluri-telefonebi": "photo-1592890288564-76628a30a657",
  kompiuterebi: "photo-1525547719571-a2d4ac8945e2",
  televizorebi: "photo-1560169897-fc0cdbdfa4d5",
  "saretskhi-mankanebi": "photo-1626806819282-2c1dc01a5e0c",
  "gatboba-da-gagrileba": "photo-1718203862467-c33159fdc504",
  "tsvrili-teknika": "photo-1595644258096-69155da290fd",
  "samzareulos-teknika": "photo-1556911220-bff31c812dba",
  saqofatskhovrebo: "photo-1721613877687-c9099b698faa",
  "baghi-da-ezos-inventari": "photo-1621272156568-7306716648df",
  sabavshvo: "photo-1714392512700-4cab9e51710b",
  "sheni-avto": "photo-1605437241278-c1806d14a4d9",
  "agro-khelsatsqoebi": "photo-1645651964715-d200ce0939cc",
  "tavis-movla": "photo-1727364438136-6edc10ef0a52",
  skhvadaskhva: "photo-1518770660439-4636190af475",
  kotejebi: "photo-1449158743715-0a90ebb6d2d8",
  auzebi: "photo-1562016600-ece13e8ba570",
  "industriuli-danadgarebi": "photo-1717386255773-1e3037c81788",
  aveji: "photo-1555041469-a586c61ea9bc",
  "agro-teknika": "photo-1594771804886-a933bb2d609b",
};
