import type { Locale } from "@/types";

/**
 * ყველა მომხმარებლისთვის ხილული ტექსტი, ერთადერთი წყარო.
 * §12: კომპონენტში hardcoded ტექსტი არასოდეს.
 *
 * სტრუქტურა სექციებადაა დაყოფილი; ახალი გვერდის დამატებისას ჯერ აქ ჩნდება
 * გასაღები სამივე ენაზე, მერე კომპონენტში.
 *
 * ტიპი ცხადადაა გამოცხადებული (და არა ka-დან გამოყვანილი), რომ TypeScript-მა
 * აკლია თუ არა გასაღები სამივე ენაში, კომპილაციისთანავე თქვას.
 */
export type UiStrings = {
  nav: {
    home: string;
    catalog: string;
    categories: string;
    allCategories: string;
    blog: string;
    about: string;
    contact: string;
    search: string;
    menu: string;
    close: string;
  };
  product: {
    inStock: string;
    outOfStock: string;
    negotiable: string;
    priceOnRequest: string;
    requestQuote: string;
    addToCart: string;
    specs: string;
    description: string;
    similar: string;
    call: string;
  };
  catalog: {
    title: string;
    allProducts: string;
    filters: string;
    priceRange: string;
    brand: string;
    clear: string;
    empty: string;
    emptyHint: string;
    productsCount: string;
    searchPlaceholder: string;
    sort: string;
    sortNewest: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    inStockOnly: string;
    from: string;
    to: string;
    allBrands: string;
    showMore: string;
    showLess: string;
    activeFilters: string;
    showResults: string;
    found: string;
    resultsFor: string;
    searchHint: string;
    /** ნავბარის ჩამოშლილის ბოლო ხაზი, სრულ ძებნაზე გადასასვლელად */
    allResults: string;
  };
  lead: {
    title: string;
    subtitle: string;
    name: string;
    namePlaceholder: string;
    phone: string;
    phonePlaceholder: string;
    submit: string;
    sending: string;
    successTitle: string;
    successText: string;
    error: string;
    invalidPhone: string;
  };
  common: {
    loading: string;
    error: string;
    retry: string;
    more: string;
    back: string;
  };
  home: {
    /** მთავარი გვერდის <title> და meta description */
    metaTitle: string;
    metaDescription: string;
    /** გაზიარების ბარათის ქვესათაური */
    ogSubtitle: string;
    comingSoon: string;
    discounts: string;
    popularCategories: string;
    searchHero: string;
    warranty: string;
    warrantyText: string;
    delivery: string;
    deliveryText: string;
    service: string;
    serviceText: string;
  };
  footer: {
    info: string;
    terms: string;
    delivery: string;
    returns: string;
    privacy: string;
    legal: string;
  };
  pwa: {
    installTitle: string;
    installText: string;
    installAction: string;
    iosHint: string;
    dismiss: string;
  };
  notFound: {
    title: string;
    text: string;
    toHome: string;
    toCatalog: string;
  };
  errorPage: {
    title: string;
    text: string;
    retry: string;
  };
  blog: {
    title: string;
    subtitle: string;
    empty: string;
    readMore: string;
    published: string;
    backToList: string;
  };
  contact: {
    subtitle: string;
    hours: string;
    noContacts: string;
  };
  legal: {
    companyDetails: string;
    legalName: string;
    address: string;
    email: string;
    phone: string;
    updated: string;
  };
};

const UI: Record<Locale, UiStrings> = {
  ka: {
    nav: {
      home: "მთავარი",
      catalog: "კატალოგი",
      categories: "კატეგორიები",
      allCategories: "ყველა კატეგორია",
      blog: "ბლოგი",
      about: "ჩვენს შესახებ",
      contact: "კონტაქტი",
      search: "ძებნა",
      menu: "მენიუ",
      close: "დახურვა",
    },
    product: {
      inStock: "მარაგშია",
      outOfStock: "არ არის მარაგში",
      negotiable: "შეთანხმებით",
      priceOnRequest: "ფასი შეთანხმებით",
      requestQuote: "მოითხოვე შეთავაზება",
      addToCart: "კალათაში დამატება",
      specs: "მახასიათებლები",
      description: "აღწერა",
      similar: "მსგავსი პროდუქტები",
      call: "დარეკვა",
    },
    catalog: {
      title: "კატალოგი",
      allProducts: "ყველა პროდუქტი",
      filters: "ფილტრები",
      priceRange: "ფასის დიაპაზონი",
      brand: "ბრენდი",
      clear: "გასუფთავება",
      empty: "პროდუქტი ვერ მოიძებნა",
      emptyHint: "სცადეთ ფილტრების შეცვლა.",
      productsCount: "პროდუქტი",
      searchPlaceholder: "მოძებნე ტექნიკა...",
      sort: "დალაგება",
      sortNewest: "ჯერ ახალი",
      sortPriceAsc: "ჯერ იაფი",
      sortPriceDesc: "ჯერ ძვირი",
      inStockOnly: "მხოლოდ მარაგში",
      from: "დან",
      to: "მდე",
      allBrands: "ყველა ბრენდი",
      showMore: "მეტის ჩვენება",
      showLess: "ნაკლების ჩვენება",
      activeFilters: "არჩეული",
      showResults: "ჩვენება",
      found: "ნაპოვნია",
      resultsFor: "ძებნის შედეგი",
      searchHint: "ჩაწერეთ პროდუქტის დასახელება ან ბრენდი.",
      allResults: "ყველა შედეგი",
    },
    lead: {
      title: "მოითხოვე შეთავაზება",
      subtitle: "დაგვიტოვეთ ნომერი და დაგიკავშირდებით",
      name: "სახელი",
      namePlaceholder: "თქვენი სახელი",
      phone: "ტელეფონი",
      phonePlaceholder: "5XX XX XX XX",
      submit: "გაგზავნა",
      sending: "იგზავნება...",
      successTitle: "მოთხოვნა მიღებულია",
      successText: "დაგიკავშირდებით უახლოეს დროს.",
      error: "გაგზავნა ვერ მოხერხდა. სცადეთ ხელახლა.",
      invalidPhone: "შეიყვანეთ სწორი ნომერი",
    },
    common: {
      loading: "იტვირთება...",
      error: "დაფიქსირდა შეცდომა",
      retry: "ხელახლა ცდა",
      more: "ვრცლად",
      back: "უკან",
    },
    home: {
      metaTitle: "საყოფაცხოვრებო და ციფრული ტექნიკა",
      metaDescription:
        "მობილურები, ტელევიზორები, სარეცხი მანქანები, სამზარეულოს და საყოფაცხოვრებო ტექნიკა. მიწოდება საქართველოს მასშტაბით, ოფიციალური გარანტიით.",
      ogSubtitle: "მიწოდება საქართველოს მასშტაბით, ოფიციალური გარანტიით",
      comingSoon: "პროდუქცია მალე დაემატება.",
      discounts: "ფასდაკლებები",
      popularCategories: "პოპულარული კატეგორიები",
      searchHero: "რას ეძებთ?",
      warranty: "გარანტია",
      warrantyText: "ოფიციალური გარანტია ყველა ტექნიკაზე",
      delivery: "მიწოდება",
      deliveryText: "საქართველოს მასშტაბით",
      service: "სერვისი",
      serviceText: "მომსახურება და ტექნიკური მხარდაჭერა",
    },
    footer: {
      info: "ინფორმაცია",
      terms: "წესები და პირობები",
      delivery: "მიწოდების პირობები",
      returns: "დაბრუნების პოლიტიკა",
      privacy: "კონფიდენციალურობა",
      legal: "შპს გეო გრუპი, ს/კ 440891670",
    },
    pwa: {
      installTitle: "დააინსტალირე Geo Marti",
      installText: "სწრაფი წვდომა ტელეფონის ეკრანიდან, მაღაზიის გარეშე.",
      installAction: "დაინსტალირება",
      iosHint: "გახსენი გაზიარების მენიუ და აირჩიე „ეკრანზე დამატება“.",
      dismiss: "მოგვიანებით",
    },
    notFound: {
      title: "გვერდი ვერ მოიძებნა",
      text: "შესაძლოა მისამართი შეიცვალა ან პროდუქტი აღარ იყიდება.",
      toHome: "მთავარ გვერდზე",
      toCatalog: "კატალოგის ნახვა",
    },
    errorPage: {
      title: "დაფიქსირდა შეცდომა",
      text: "გვერდი ვერ ჩაიტვირთა. სცადეთ ხელახლა.",
      retry: "ხელახლა ცდა",
    },
    blog: {
      title: "ბლოგი",
      subtitle: "სიახლეები, რჩევები და ტექნიკის მიმოხილვები",
      empty: "პოსტი ჯერ არ არის.",
      readMore: "სრულად",
      published: "გამოქვეყნდა",
      backToList: "ყველა პოსტი",
    },
    contact: {
      subtitle: "დაგვიკავშირდით ნებისმიერ დროს, გიპასუხებთ სამუშაო საათებში.",
      hours: "სამუშაო საათები",
      noContacts: "საკონტაქტო ინფორმაცია მალე დაემატება.",
    },
    legal: {
      companyDetails: "რეკვიზიტები",
      legalName: "იურიდიული პირი",
      address: "მისამართი",
      email: "ელფოსტა",
      phone: "ტელეფონი",
      updated: "ბოლო განახლება",
    },
  },

  en: {
    nav: {
      home: "Home",
      catalog: "Catalog",
      categories: "Categories",
      allCategories: "All categories",
      blog: "Blog",
      about: "About us",
      contact: "Contact",
      search: "Search",
      menu: "Menu",
      close: "Close",
    },
    product: {
      inStock: "In stock",
      outOfStock: "Out of stock",
      negotiable: "Negotiable",
      priceOnRequest: "Price on request",
      requestQuote: "Request a quote",
      addToCart: "Add to cart",
      specs: "Specifications",
      description: "Description",
      similar: "Similar products",
      call: "Call",
    },
    catalog: {
      title: "Catalog",
      allProducts: "All products",
      filters: "Filters",
      priceRange: "Price range",
      brand: "Brand",
      clear: "Clear",
      empty: "No products found",
      emptyHint: "Try changing the filters.",
      productsCount: "products",
      searchPlaceholder: "Search appliances...",
      sort: "Sort by",
      sortNewest: "Newest first",
      sortPriceAsc: "Price: low to high",
      sortPriceDesc: "Price: high to low",
      inStockOnly: "In stock only",
      from: "From",
      to: "To",
      allBrands: "All brands",
      showMore: "Show more",
      showLess: "Show less",
      activeFilters: "Selected",
      showResults: "Show",
      found: "Found",
      resultsFor: "Search results",
      searchHint: "Enter a product name or brand.",
      allResults: "All results",
    },
    lead: {
      title: "Request a quote",
      subtitle: "Leave your number and we will call you back",
      name: "Name",
      namePlaceholder: "Your name",
      phone: "Phone",
      phonePlaceholder: "5XX XX XX XX",
      submit: "Send",
      sending: "Sending...",
      successTitle: "Request received",
      successText: "We will contact you shortly.",
      error: "Could not send. Please try again.",
      invalidPhone: "Enter a valid phone number",
    },
    common: {
      loading: "Loading...",
      error: "Something went wrong",
      retry: "Try again",
      more: "Read more",
      back: "Back",
    },
    home: {
      metaTitle: "Home and digital appliances",
      metaDescription:
        "Phones, TVs, washing machines, kitchen and household appliances. Delivery across Georgia with official warranty.",
      ogSubtitle: "Delivery across Georgia with official warranty",
      comingSoon: "Products will be added soon.",
      discounts: "Discounts",
      popularCategories: "Popular categories",
      searchHero: "What are you looking for?",
      warranty: "Warranty",
      warrantyText: "Official warranty on all appliances",
      delivery: "Delivery",
      deliveryText: "Across Georgia",
      service: "Service",
      serviceText: "Maintenance and technical support",
    },
    footer: {
      info: "Information",
      terms: "Terms and conditions",
      delivery: "Delivery terms",
      returns: "Return policy",
      privacy: "Privacy policy",
      legal: "Geo Group LLC, ID 440891670",
    },
    pwa: {
      installTitle: "Install Geo Marti",
      installText: "Quick access from your home screen, no app store needed.",
      installAction: "Install",
      iosHint: "Open the share menu and choose Add to Home Screen.",
      dismiss: "Later",
    },
    notFound: {
      title: "Page not found",
      text: "The address may have changed or the product is no longer available.",
      toHome: "Go to home",
      toCatalog: "Browse catalog",
    },
    errorPage: {
      title: "Something went wrong",
      text: "The page could not be loaded. Please try again.",
      retry: "Try again",
    },
    blog: {
      title: "Blog",
      subtitle: "News, tips and appliance reviews",
      empty: "No posts yet.",
      readMore: "Read more",
      published: "Published",
      backToList: "All posts",
    },
    contact: {
      subtitle: "Get in touch any time, we reply during working hours.",
      hours: "Working hours",
      noContacts: "Contact information will be added soon.",
    },
    legal: {
      companyDetails: "Company details",
      legalName: "Legal entity",
      address: "Address",
      email: "Email",
      phone: "Phone",
      updated: "Last updated",
    },
  },

  ru: {
    nav: {
      home: "Главная",
      catalog: "Каталог",
      categories: "Категории",
      allCategories: "Все категории",
      blog: "Блог",
      about: "О нас",
      contact: "Контакты",
      search: "Поиск",
      menu: "Меню",
      close: "Закрыть",
    },
    product: {
      inStock: "В наличии",
      outOfStock: "Нет в наличии",
      negotiable: "По договорённости",
      priceOnRequest: "Цена по запросу",
      requestQuote: "Запросить предложение",
      addToCart: "В корзину",
      specs: "Характеристики",
      description: "Описание",
      similar: "Похожие товары",
      call: "Позвонить",
    },
    catalog: {
      title: "Каталог",
      allProducts: "Все товары",
      filters: "Фильтры",
      priceRange: "Диапазон цен",
      brand: "Бренд",
      clear: "Очистить",
      empty: "Товары не найдены",
      emptyHint: "Попробуйте изменить фильтры.",
      productsCount: "товаров",
      searchPlaceholder: "Поиск техники...",
      sort: "Сортировка",
      sortNewest: "Сначала новые",
      sortPriceAsc: "Сначала дешёвые",
      sortPriceDesc: "Сначала дорогие",
      inStockOnly: "Только в наличии",
      from: "От",
      to: "До",
      allBrands: "Все бренды",
      showMore: "Показать ещё",
      showLess: "Показать меньше",
      activeFilters: "Выбрано",
      showResults: "Показать",
      found: "Найдено",
      resultsFor: "Результаты поиска",
      searchHint: "Введите название товара или бренд.",
      allResults: "Все результаты",
    },
    lead: {
      title: "Запросить предложение",
      subtitle: "Оставьте номер, и мы перезвоним",
      name: "Имя",
      namePlaceholder: "Ваше имя",
      phone: "Телефон",
      phonePlaceholder: "5XX XX XX XX",
      submit: "Отправить",
      sending: "Отправка...",
      successTitle: "Заявка принята",
      successText: "Мы свяжемся с вами в ближайшее время.",
      error: "Не удалось отправить. Попробуйте ещё раз.",
      invalidPhone: "Введите корректный номер",
    },
    common: {
      loading: "Загрузка...",
      error: "Произошла ошибка",
      retry: "Повторить",
      more: "Подробнее",
      back: "Назад",
    },
    home: {
      metaTitle: "Бытовая и цифровая техника",
      metaDescription:
        "Телефоны, телевизоры, стиральные машины, кухонная и бытовая техника. Доставка по всей Грузии с официальной гарантией.",
      ogSubtitle: "Доставка по всей Грузии с официальной гарантией",
      comingSoon: "Товары скоро появятся.",
      discounts: "Скидки",
      popularCategories: "Популярные категории",
      searchHero: "Что вы ищете?",
      warranty: "Гарантия",
      warrantyText: "Официальная гарантия на всю технику",
      delivery: "Доставка",
      deliveryText: "По всей Грузии",
      service: "Сервис",
      serviceText: "Обслуживание и техническая поддержка",
    },
    footer: {
      info: "Информация",
      terms: "Правила и условия",
      delivery: "Условия доставки",
      returns: "Политика возврата",
      privacy: "Конфиденциальность",
      legal: 'ООО "Гео Групи", ИН 440891670',
    },
    pwa: {
      installTitle: "Установить Geo Marti",
      installText: "Быстрый доступ с главного экрана, без магазина приложений.",
      installAction: "Установить",
      iosHint: "Откройте меню «Поделиться» и выберите «На экран Домой».",
      dismiss: "Позже",
    },
    notFound: {
      title: "Страница не найдена",
      text: "Возможно, адрес изменился или товар больше не продаётся.",
      toHome: "На главную",
      toCatalog: "Смотреть каталог",
    },
    errorPage: {
      title: "Произошла ошибка",
      text: "Страница не загрузилась. Попробуйте ещё раз.",
      retry: "Повторить",
    },
    blog: {
      title: "Блог",
      subtitle: "Новости, советы и обзоры техники",
      empty: "Постов пока нет.",
      readMore: "Подробнее",
      published: "Опубликовано",
      backToList: "Все посты",
    },
    contact: {
      subtitle: "Свяжитесь с нами в любое время, мы ответим в рабочие часы.",
      hours: "Часы работы",
      noContacts: "Контактная информация будет добавлена в ближайшее время.",
    },
    legal: {
      companyDetails: "Реквизиты",
      legalName: "Юридическое лицо",
      address: "Адрес",
      email: "Эл. почта",
      phone: "Телефон",
      updated: "Последнее обновление",
    },
  },
};

/** ლოკალის სტრიქონების ნაკრები; უცნობ ლოკალზე ქართულს ვაბრუნებთ. */
export function strings(locale: Locale): UiStrings {
  return UI[locale] ?? UI.ka;
}

export default UI;
