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
    /** არტიკულის წარწერა პროდუქტის გვერდზე, თუ ველი შევსებულია */
    sku: string;
    requestQuote: string;
    addToCart: string;
    specs: string;
    /** ვიდეოს ბლოკის სათაური პროდუქტის გვერდზე */
    video: string;
    description: string;
    similar: string;
    call: string;
    /**
     * მიწოდებისა და გარანტიის ზოლი CTA-ს ქვეშ.
     *
     * ⚠ ციფრი ტექსტში არ იწერება: `{days}` და `{amount}` ჩაისმის
     * `content/delivery-facts.ts`-იდან, საიდანაც იმავე რიცხვებს მიწოდების
     * იურიდიული დოკუმენტიც იღებს. აქ ხელით ჩაწერა ორ სხვადასხვა პირობას
     * გააჩენდა.
     */
    deliveryDays: string;
    freeDelivery: string;
    officialWarranty: string;
    /** გალერეის ისრები — ეკრანის წამკითხველისთვის */
    prevImage: string;
    nextImage: string;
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
    /**
     * კატალოგი მთლიანად ცარიელია (ჯერ არც ერთი პროდუქტი არ დამატებულა).
     * ეს `empty`-სგან განსხვავებული მდგომარეობაა: იქ ფილტრმა გაფილტრა,
     * აქ კი გასაფილტრი არაფერია და ფილტრზე მინიშნება შეცდომაში შეიყვანს.
     */
    emptyCatalog: string;
    emptyCategory: string;
    emptyCatalogHint: string;
    emptyCatalogCta: string;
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
    /** ჩექბოქსი: ტექსტი, ბმულის ტექსტი და შეცდომა */
    consent: string;
    consentLink: string;
    consentRequired: string;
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
    discounts: string;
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
    warranty: string;
    privacy: string;
    fullTerms: string;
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
  /** სრული ხელშეკრულების გვერდი: ყველა დოკუმენტი ერთად, PDF-ით */
  agreement: {
    title: string;
    metaDescription: string;
    intro: string;
    contents: string;
    download: string;
    version: string;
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
      search: "ძიება",
      menu: "მენიუ",
      close: "დახურვა",
    },
    product: {
      inStock: "მარაგშია",
      outOfStock: "არ არის მარაგში",
      negotiable: "შეთანხმებით",
      priceOnRequest: "ფასი შეთანხმებით",
      sku: "არტიკული",
      requestQuote: "მოითხოვე შეთავაზება",
      addToCart: "კალათაში დამატება",
      specs: "მახასიათებლები",
      video: "ვიდეო",
      description: "აღწერა",
      similar: "მსგავსი პროდუქტები",
      call: "დარეკვა",
      deliveryDays: "თბილისში {days} სამუშაო დღე",
      freeDelivery: "უფასო მიწოდება {amount}-დან",
      officialWarranty: "ოფიციალური გარანტია",
      prevImage: "წინა ფოტო",
      nextImage: "შემდეგი ფოტო",
    },
    catalog: {
      title: "კატალოგი",
      allProducts: "ყველა პროდუქტი",
      filters: "ფილტრები",
      priceRange: "ფასის დიაპაზონი",
      brand: "ბრენდი",
      clear: "გასუფთავება",
      empty: "პროდუქტი ვერ მოიძებნა",
      emptyHint: "სცადეთ შეცვალოთ ფილტრის პარამეტრები.",
      emptyCatalog: "კატალოგი ივსება",
      emptyCategory: "ამ კატეგორიაში პროდუქცია ჯერ არ არის",
      emptyCatalogHint:
        "პროდუქცია მალე დაემატება. თუ კონკრეტული ტექნიკა გჭირდებათ, დაგვიკავშირდით და შეგირჩევთ.",
      emptyCatalogCta: "დაგვიკავშირდით",
      productsCount: "პროდუქტი",
      searchPlaceholder: "მოძებნეთ სასურველი ტექნიკა...",
      sort: "სორტირება",
      sortNewest: "უახლესი",
      sortPriceAsc: "ფასი: ზრდადობით",
      sortPriceDesc: "ფასი: კლებადობით",
      inStockOnly: "მხოლოდ მარაგში არსებული",
      from: "დან",
      to: "მდე",
      allBrands: "ყველა ბრენდი",
      showMore: "მეტის ნახვა",
      showLess: "ნაკლების ნახვა",
      activeFilters: "არჩეული ფილტრები",
      showResults: "შედეგების ნახვა",
      found: "ნაპოვნია",
      resultsFor: "ძიების შედეგები",
      searchHint: "შეიყვანეთ პროდუქტის დასახელება, მოდელი ან ბრენდი.",
      allResults: "ყველა შედეგის ნახვა",
    },
    lead: {
      title: "მოითხოვეთ შეთავაზება",
      subtitle: "დაგვიტოვეთ საკონტაქტო ნომერი და ოპერატორი მალე დაგიკავშირდებათ",
      name: "სახელი",
      namePlaceholder: "თქვენი სახელი",
      phone: "ტელეფონი",
      phonePlaceholder: "5XX XX XX XX",
      submit: "მოთხოვნის გაგზავნა",
      sending: "იგზავნება...",
      successTitle: "მოთხოვნა წარმატებით გაიგზავნა",
      successText: "ჩვენი წარმომადგენელი უმოკლეს ვადაში დაგიკავშირდებათ.",
      error: "გაგზავნა ვერ მოხერხდა. გთხოვთ, სცადოთ ხელახლა.",
      invalidPhone: "გთხოვთ, შეიყვანოთ სწორი მობილურის ნომერი",
      consent: "ვეთანხმები",
      consentLink: "წესებსა და პირობებს",
      consentRequired: "მოთხოვნის გასაგზავნად საჭიროა წესებზე დათანხმება",
    },
    common: {
      loading: "იტვირთება...",
      error: "დაფიქსირდა შეცდომა",
      retry: "ხელახლა ცდა",
      more: "ვრცლად",
      back: "უკან დაბრუნება",
    },
    home: {
      metaTitle: "საყოფაცხოვრებო და ციფრული ტექნიკის ონლაინ მაღაზია",
      metaDescription:
        "ტელეფონები, ტელევიზორები, სარეცხი მანქანები, სამზარეულოს და საყოფაცხოვრებო ტექნიკა. სწრაფი მიწოდება საქართველოს მასშტაბით და ოფიციალური გარანტია.",
      ogSubtitle: "სწრაფი მიწოდება საქართველოს მასშტაბით და ოფიციალური გარანტია",
      discounts: "ფასდაკლებები",
      searchHero: "რას ეძებთ დღეს?",
      warranty: "ოფიციალური გარანტია",
      warrantyText: "მწარმოებლის გარანტია ყველა ტექნიკაზე",
      delivery: "სწრაფი მიწოდება",
      deliveryText: "მიწოდების სერვისი მთელი საქართველოს მასშტაბით",
      service: "საიმედო სერვისი",
      serviceText: "პროფესიონალური მომსახურება და ტექნიკური მხარდაჭერა",
    },
    footer: {
      info: "ინფორმაცია",
      terms: "წესები და პირობები",
      delivery: "მიწოდების პირობები",
      returns: "დაბრუნება და გაცვლა",
      warranty: "საგარანტიო მომსახურება",
      privacy: "კონფიდენციალურობის პოლიტიკა",
      fullTerms: "ხელშეკრულება სრულად",
      legal: "შპს გეო გრუპი, ს/კ 440891670",
    },
    pwa: {
      installTitle: "დააინსტალირეთ Geo Marti",
      installText: "სწრაფი წვდომა პირდაპირ ეკრანიდან, აპლიკაციების მაღაზიის გარეშე.",
      installAction: "ინსტალაცია",
      iosHint: "გახსენით გაზიარების მენიუ (Share) და აირჩიეთ „Add to Home Screen“.",
      dismiss: "მოგვიანებით",
    },
    notFound: {
      title: "გვერდი ვერ მოიძებნა",
      text: "სასურველი გვერდი არ არსებობს ან პროდუქტი დროებით ამოღებულია კატალოგიდან.",
      toHome: "მთავარ გვერდზე დაბრუნება",
      toCatalog: "კატალოგში გადასვლა",
    },
    errorPage: {
      title: "დაფიქსირდა შეცდომა",
      text: "გვერდის ჩატვირთვა ვერ მოხერხდა. გთხოვთ, სცადოთ ხელახლა.",
      retry: "ხელახლა ცდა",
    },
    blog: {
      title: "ბლოგი და სიახლეები",
      subtitle: "სასარგებლო რჩევები, ტექნიკის მიმოხილვები და გზამკვლევები",
      empty: "სტატიები ჯერ არ არის დამატებული.",
      readMore: "სრულად ნახვა",
      published: "გამოქვეყნების თარიღი",
      backToList: "ყველა სტატია",
    },
    contact: {
      subtitle: "დაგვიკავშირდით ნებისმიერ დროს. ჩვენი გუნდი მზადაა დაგეხმაროთ.",
      hours: "სამუშაო საათები",
      noContacts: "საკონტაქტო ინფორმაცია მალე განახლდება.",
    },
    agreement: {
      title: "წესები და პირობები, სრული ტექსტი",
      metaDescription:
        "geomarti.ge-ის ყველა იურიდიული დოკუმენტი ერთად: წესები და პირობები, მიწოდება, დაბრუნება, გარანტია და კონფიდენციალურობა. PDF-ად ჩამოტვირთვით.",
      intro:
        "აქ თავმოყრილია ყველა დოკუმენტი, რომელიც საიტით სარგებლობასა და შეძენას არეგულირებს. იმავე ტექსტის PDF ერთი დაჭერით ჩამოიტვირთება.",
      contents: "სარჩევი",
      download: "PDF-ად ჩამოტვირთვა",
      version: "ვერსია",
    },
    legal: {
      companyDetails: "კომპანიის რეკვიზიტები",
      legalName: "იურიდიული დასახელება",
      address: "იურიდიული მისამართი",
      email: "ელ. ფოსტა",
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
      sku: "SKU",
      requestQuote: "Request a quote",
      addToCart: "Add to cart",
      specs: "Specifications",
      video: "Video",
      description: "Description",
      similar: "Similar products",
      call: "Call",
      deliveryDays: "{days} working days in Tbilisi",
      freeDelivery: "Free delivery from {amount}",
      officialWarranty: "Official warranty",
      prevImage: "Previous photo",
      nextImage: "Next photo",
    },
    catalog: {
      title: "Catalog",
      allProducts: "All products",
      filters: "Filters",
      priceRange: "Price range",
      brand: "Brand",
      clear: "Clear filters",
      empty: "No products found",
      emptyHint: "Try adjusting your filter criteria.",
      emptyCatalog: "The catalog is being filled",
      emptyCategory: "This category has no products yet",
      emptyCatalogHint:
        "Products will appear here shortly. Tell us what you are looking for and we will find it for you.",
      emptyCatalogCta: "Contact us",
      productsCount: "products",
      searchPlaceholder: "Search electronics & appliances...",
      sort: "Sort by",
      sortNewest: "Newest first",
      sortPriceAsc: "Price: Low to High",
      sortPriceDesc: "Price: High to Low",
      inStockOnly: "In stock only",
      from: "From",
      to: "To",
      allBrands: "All brands",
      showMore: "Show more",
      showLess: "Show less",
      activeFilters: "Active filters",
      showResults: "Show results",
      found: "Found",
      resultsFor: "Search results for",
      searchHint: "Search by product name, model or brand.",
      allResults: "View all results",
    },
    lead: {
      title: "Request a quote",
      subtitle: "Leave your contact number and our manager will call you back",
      name: "Full name",
      namePlaceholder: "Your name",
      phone: "Phone number",
      phonePlaceholder: "5XX XX XX XX",
      submit: "Submit request",
      sending: "Sending...",
      successTitle: "Request sent successfully",
      successText: "Our team will contact you shortly.",
      error: "Failed to send request. Please try again.",
      invalidPhone: "Please enter a valid phone number",
      consent: "I agree to the",
      consentLink: "terms and conditions",
      consentRequired: "Please accept the terms and conditions to send the request",
    },
    common: {
      loading: "Loading...",
      error: "Something went wrong",
      retry: "Try again",
      more: "Details",
      back: "Go back",
    },
    home: {
      metaTitle: "Home & Digital Appliances Online Store",
      metaDescription:
        "Phones, TVs, washing machines, kitchen and household appliances. Fast delivery across Georgia with official manufacturer warranty.",
      ogSubtitle: "Fast delivery across Georgia with official warranty",
      discounts: "Special Offers",
      searchHero: "What are you looking for today?",
      warranty: "Official Warranty",
      warrantyText: "Manufacturer warranty on all products",
      delivery: "Fast Delivery",
      deliveryText: "Nationwide delivery across Georgia",
      service: "Dedicated Support",
      serviceText: "Professional customer service and after-sales support",
    },
    footer: {
      info: "Information",
      terms: "Terms & Conditions",
      delivery: "Delivery Information",
      returns: "Returns & Exchanges",
      warranty: "Warranty Service",
      privacy: "Privacy Policy",
      fullTerms: "Full agreement",
      legal: "Geo Group LLC, ID: 440891670",
    },
    pwa: {
      installTitle: "Install Geo Marti",
      installText: "Quick and convenient access from your home screen.",
      installAction: "Install App",
      iosHint: "Tap the Share button and select 'Add to Home Screen'.",
      dismiss: "Maybe later",
    },
    notFound: {
      title: "Page Not Found",
      text: "The page you are looking for does not exist or has been moved.",
      toHome: "Back to Home",
      toCatalog: "Browse Catalog",
    },
    errorPage: {
      title: "An Error Occurred",
      text: "We encountered an issue loading this page. Please try again.",
      retry: "Retry",
    },
    blog: {
      title: "Blog & Updates",
      subtitle: "Buying guides, tips, and technology reviews",
      empty: "Articles will be published soon.",
      readMore: "Read article",
      published: "Published date",
      backToList: "All articles",
    },
    contact: {
      subtitle: "Get in touch with us anytime. We will reply during working hours.",
      hours: "Business Hours",
      noContacts: "Contact details will be updated shortly.",
    },
    agreement: {
      title: "Terms and Conditions, full text",
      metaDescription:
        "Every legal document of geomarti.ge in one place: terms and conditions, delivery, returns, warranty and privacy. Available as a PDF download.",
      intro:
        "This page brings together every document that governs the use of the site and purchases made through it. The same text can be downloaded as a PDF in one click.",
      contents: "Contents",
      download: "Download as PDF",
      version: "Version",
    },
    legal: {
      companyDetails: "Company Details",
      legalName: "Legal Entity",
      address: "Registered Address",
      email: "Email",
      phone: "Phone",
      updated: "Last Updated",
    },
  },

  ru: {
    nav: {
      home: "Главная",
      catalog: "Каталог",
      categories: "Категории",
      allCategories: "Все категории",
      blog: "Блог",
      about: "О компании",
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
      sku: "Артикул",
      requestQuote: "Запросить предложение",
      addToCart: "В корзину",
      specs: "Характеристики",
      video: "Видео",
      description: "Описание",
      similar: "Похожие товары",
      call: "Позвонить",
      // ⚠ მოკლედ განზრახ: სრული „Доставка по Тбилиси…" 390px-ზე ზოლს მესამე ხაზზე გადაჰქონდა
      deliveryDays: "Тбилиси: {days} рабочих дня",
      freeDelivery: "Бесплатная доставка от {amount}",
      officialWarranty: "Официальная гарантия",
      prevImage: "Предыдущее фото",
      nextImage: "Следующее фото",
    },
    catalog: {
      title: "Каталог",
      allProducts: "Все товары",
      filters: "Фильтры",
      priceRange: "Диапазон цен",
      brand: "Бренд",
      clear: "Сбросить фильтры",
      empty: "Товары не найдены",
      emptyHint: "Попробуйте изменить параметры поиска.",
      emptyCatalog: "Каталог наполняется",
      emptyCategory: "В этой категории пока нет товаров",
      emptyCatalogHint:
        "Товары появятся здесь в ближайшее время. Напишите нам, что вам нужно, и мы подберём.",
      emptyCatalogCta: "Связаться с нами",
      productsCount: "товаров",
      searchPlaceholder: "Поиск бытовой техники и электроники...",
      sort: "Сортировка",
      sortNewest: "Сначала новинки",
      sortPriceAsc: "Цена: по возрастанию",
      sortPriceDesc: "Цена: по убыванию",
      inStockOnly: "Только в наличии",
      from: "От",
      to: "До",
      allBrands: "Все бренды",
      showMore: "Показать ещё",
      showLess: "Свернуть",
      activeFilters: "Выбранные фильтры",
      showResults: "Показать результаты",
      found: "Найдено",
      resultsFor: "Результаты поиска по запросу",
      searchHint: "Введите наименование товара, модель или бренд.",
      allResults: "Смотреть все результаты",
    },
    lead: {
      title: "Запросить индивидуальное предложение",
      subtitle: "Оставьте контактный номер, и наш специалист свяжется с вами",
      name: "Ваше имя",
      namePlaceholder: "Имя и фамилия",
      phone: "Номер телефона",
      phonePlaceholder: "5XX XX XX XX",
      submit: "Отправить заявку",
      sending: "Отправка...",
      successTitle: "Заявка успешно принята",
      successText: "Наш менеджер свяжется с вами в ближайшее время.",
      error: "Не удалось отправить заявку. Пожалуйста, попробуйте снова.",
      invalidPhone: "Пожалуйста, введите корректный номер телефона",
      consent: "Я согласен с",
      consentLink: "правилами и условиями",
      consentRequired: "Чтобы отправить запрос, примите правила и условия",
    },
    common: {
      loading: "Загрузка...",
      error: "Произошла ошибка",
      retry: "Повторить попытку",
      more: "Подробнее",
      back: "Вернуться назад",
    },
    home: {
      metaTitle: "Интернет-магазин бытовой техники и электроники",
      metaDescription:
        "Телефоны, телевизоры, стиральные машины, кухонная и климатическая техника. Быстрая доставка по всей Грузии с официальной гарантией.",
      ogSubtitle: "Быстрая доставка по всей Грузии с официальной гарантией",
      discounts: "Скидки и акции",
      searchHero: "Что вы ищете сегодня?",
      warranty: "Официальная гарантия",
      warrantyText: "Гарантия от производителя на всю технику",
      delivery: "Быстрая доставка",
      deliveryText: "Надёжная доставка по всей территории Грузии",
      service: "Качественный сервис",
      serviceText: "Профессиональное обслуживание и техническая поддержка",
    },
    footer: {
      info: "Информация",
      terms: "Правила и условия",
      delivery: "Условия доставки",
      returns: "Возврат и обмен",
      warranty: "Гарантийное обслуживание",
      privacy: "Политика конфиденциальности",
      fullTerms: "Полный договор",
      legal: 'ООО "Гео Групи", ИН: 440891670',
    },
    pwa: {
      installTitle: "Установить Geo Marti",
      installText: "Быстрый доступ с главного экрана смартфона без App Store.",
      installAction: "Установить",
      iosHint: "Нажмите кнопку «Поделиться» и выберите «На экран Домой».",
      dismiss: "Позже",
    },
    notFound: {
      title: "Страница не найдена",
      text: "Запрашиваемая страница не существует или товар временно отсутствует.",
      toHome: "На главную",
      toCatalog: "В каталог",
    },
    errorPage: {
      title: "Произошла непредвиденная ошибка",
      text: "Не удалось загрузить страницу. Пожалуйста, попробуйте ещё раз.",
      retry: "Обновить страницу",
    },
    blog: {
      title: "Блог и новости",
      subtitle: "Обзоры техники, полезные советы и гиды покупателям",
      empty: "Статьи будут опубликованы в ближайшее время.",
      readMore: "Читать полностью",
      published: "Дата публикации",
      backToList: "Все статьи",
    },
    contact: {
      subtitle: "Свяжитесь с нами в удобное время. Мы ответим в рабочие часы.",
      hours: "График работы",
      noContacts: "Контактная информация обновляется.",
    },
    agreement: {
      title: "Правила и условия, полный текст",
      metaDescription:
        "Все юридические документы geomarti.ge в одном месте: правила и условия, доставка, возврат, гарантия и конфиденциальность. С возможностью скачать PDF.",
      intro:
        "Здесь собраны все документы, регулирующие пользование сайтом и покупки на нём. Тот же текст можно скачать в PDF одним нажатием.",
      contents: "Содержание",
      download: "Скачать PDF",
      version: "Версия",
    },
    legal: {
      companyDetails: "Реквизиты компании",
      legalName: "Юридическое лицо",
      address: "Юридический адрес",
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
