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
    /**
     * მთავარი ღილაკი — პირდაპირ შეკვეთაზე, კალათის გარეშე.
     *
     * ⚠ ეს ფაუნდერის მოთხოვნაა (2026-09-21): ტექნიკის მაღაზიაში ადამიანი
     * ერთ ნივთს ყიდულობს და არა „აშოპინგებს". კალათა რჩება მათთვის, ვინც
     * რამდენიმე ნივთს აგროვებს — მაგრამ მთავარ გზას აღარ კეტავს.
     */
    buyNow: string;
    /** განვადების ღილაკი პროდუქტის გვერდზე — checkout-ზე მეთოდი წინასწარ აირჩევა */
    buyInstallment: string;
    /** „4-24 თვე" — ვადის დიაპაზონი. თვიური თანხა განზრახ არ იწერება */
    installmentTerm: string;
    /** ლიბერთის/კრისტალის ბლოკის სათაური */
    operatorInstallment: string;
    /** ბლოკის ქვესათაური: რა მოხდება ლოგოზე დაჭერის შემდეგ */
    operatorInstallmentHint: string;
    /** კონტაქტების ხაზის დასაწყისი: „კითხვა გაქვს?" */
    haveQuestion: string;
    /** კალათის ხატულის ღილაკი — მხოლოდ ეკრანის წამკითხველისთვის */
    addToCartShort: string;
    /** ბმული კალათაზე დამატების შემდეგ */
    goToCart: string;
    /**
     * „კალათაშია {n} ცალი“ — როცა ნივთი უკვე არჩეულია.
     *
     * ⚠ ეს წარწერა იმიტომ გაჩნდა, რომ მყიდველი კალათიდან პროდუქტზე
     * გადადიოდა, იქ იმავე „კალათაში დამატებას“ ხედავდა და მეორედ
     * აჭერდა — კალათაში ორი ცალი ხვდებოდა (2026-09-17, ცოცხალი ტესტი).
     */
    inCartQty: string;
    specs: string;
    /** ვიდეოს ბლოკის სათაური პროდუქტის გვერდზე */
    video: string;
    /** Facebook-ის ვიდეოს ღილაკი (FB ვიდეო არ ჩაშენდება, იხ. lib/video-embed.ts) */
    watchOnFacebook: string;
    /**
     * იგივე ღილაკი, როცა პანელში ვიდეოს კი არა, FB გვერდის/პროფილის ბმულია.
     * ⚠ „ვიდეოს ნახვა“ აქ ტყუილი იქნებოდა: მყიდველს გვერდი დახვდება.
     */
    videosOnFacebook: string;
    /** ღილაკის ქვესათაური */
    opensInNewTab: string;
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
    /**
     * ნომრის წესი ველის ქვეშ.
     *
     * ⚠ წესი წინასწარ ეწერება და არა შეცდომის სახით: ადამიანმა ჯერ
     * უნდა იცოდეს, რა ელოდება, და მერე შეცდეს — და არა პირიქით.
     */
    phoneHint: string;
    phoneInvalid: string;
    submit: string;
    sending: string;
    successTitle: string;
    successText: string;
    error: string;
    /** ჩექბოქსი: ტექსტი, ბმულის ტექსტი და შეცდომა */
    consent: string;
    consentLink: string;
    consentRequired: string;
  };
  /**
   * განვადების განაცხადი ოპერატორის გავლით (ლიბერთი, კრისტალი).
   * ტელეფონის ველი და თანხმობა `lead`-იდან მოდის, რომ ორივე ფორმამ
   * ერთნაირად ილაპარაკოს.
   */
  installmentForm: {
    /** „განვადება: {bank}" */
    title: string;
    subtitle: string;
    fullName: string;
    fullNamePlaceholder: string;
    nameRequired: string;
    personalId: string;
    personalIdHint: string;
    personalIdInvalid: string;
    submit: string;
    successTitle: string;
    /**
     * ბოლო ნაბიჯის ახსნა **Messenger-ის გახსნამდე**: ტექსტი დაკოპირდება და
     * ცარიელ ჩატში უნდა ჩაისვას. ⚠ m.me-ს წინასწარი ტექსტი messenger.com-ზე
     * არ მუშაობს (2026-11-13), ამიტომ ეს წინადადება აუცილებელია.
     */
    successMessenger: string;
    /** როცა Messenger-ის გვერდი პანელში მითითებული არ არის */
    successNoMessenger: string;
    /** ღილაკი: კოპირება + Messenger-ის გახსნა */
    openMessenger: string;
    /** კოპირების შემდეგ ღილაკის ქვეშ */
    copied: string;
    /** კოპირება ვერ მოხერხდა: ტექსტი ქვემოთ ჩანს ხელით მოსანიშნად */
    copyFailed: string;
    /**
     * Messenger-ში წინასწარ ჩაწერილი ტექსტი:
     * {bank}, {product}, {price}, {url}, {name}, {phone}, {personalId}.
     *
     * ⚠ კომპანიის სახელი ფრჩხილებშია და არა ბრუნვაში („ლიბერთი ბანკის
     * განვადებით"): ასე ერთი შაბლონი ყველა სახელზე სწორად იკითხება.
     */
    message: string;
  };
  cart: {
    title: string;
    empty: string;
    emptyHint: string;
    emptyCta: string;
    qty: string;
    remove: string;
    clear: string;
    subtotal: string;
    /**
     * ⚠ მიწოდების ღირებულება კალათაში არასოდეს ჩანს: ის რეგიონზეა
     * დამოკიდებული, რეგიონს კი checkout-ზე ირჩევენ. აქ მხოლოდ იმას ვწერთ,
     * რომ ჯამი ჯერ სრული არ არის — თორემ მომხმარებელი იფიქრებდა, რომ
     * `subtotal` საბოლოო თანხაა.
     */
    deliveryNote: string;
    checkout: string;
    /** ⚠ ისარი კომპონენტშია იკონკად და არა ტექსტში — ეკრანის წამკითხველს „←“ არაფერს ეუბნება */
    continueShopping: string;
    /** სათაური ბლოკზე, სადაც შეცვლილი ან ამოვარდნილი ხაზები იწერება */
    changedTitle: string;
    issueNotFound: string;
    issueInactive: string;
    issueQuoteOnly: string;
    issueOutOfStock: string;
    issueQtyReduced: string;
    issuePriceChanged: string;
    /** „მარაგშია {n}“ — რაოდენობის ზღვართან */
    maxAvailable: string;
    /** ნავიგაციის ნიშნული, ეკრანის წამკითხველისთვის */
    openCart: string;
    /**
     * ნავიგაციის მინი-კალათა.
     *
     * ⚠ არსებობს იმიტომ, რომ „კატალოგში დაბრუნებაზე“ დაჭერის შემდეგ
     * მყიდველს ეგონა, არჩეული ნივთი დაკარგა — ხატულაზე პატარა ციფრი
     * საკმარისი მინიშნება არ იყო.
     */
    previewTitle: string;
    /** „კიდევ {n}“ — როცა სია იჭრება */
    previewMore: string;
    /** ჯამი მინი-კალათაში */
    previewSubtotal: string;
    previewClose: string;
  };
  checkout: {
    title: string;
    /**
     * პირდაპირი ყიდვის დათქმა — შეკვეთაში მხოლოდ ერთი ნივთია.
     *
     * ⚠ ჩნდება მხოლოდ მაშინ, როცა კალათაში სხვა ნივთებიც დევს: რისკი
     * ისაა, რომ ადამიანმა „ყიდვა“ დააჭირა და ვერ მიხვდეს, რატომ არ
     * არის შეკვეთაში კალათაში დაგროვილი ნივთები.
     */
    directNotice: string;
    /** ბმული კალათაზე იმავე დათქმიდან: „კალათა ({n})“ */
    directCartLink: string;
    /**
     * უკან დასაბრუნებელი ბმული **პირდაპირი ყიდვისას**.
     *
     * ⚠ რატომ ცალკე (2026-09-22). ფორმის ბოლოს „← კალათა" იდგა ორივე
     * გზაზე. პირდაპირ ყიდვაზე ეს ტყუილი იყო: ადამიანი კალათაში
     * არასოდეს შესულა და „უკან" მას **ცარიელ კალათაში** აგდებდა —
     * თითქოს არჩეული ნივთი დაკარგა.
     */
    backToProduct: string;
    /** ნაბიჯების ზოლი: კალათა → მონაცემები → გადახდა */
    stepCart: string;
    /**
     * იგივე პირველი ნაბიჯი, პირდაპირი ყიდვისას — „ნივთი".
     *
     * ⚠ ზოლი პირველ ნაბიჯს **გავლილად** ნიშნავს. პირდაპირ ყიდვაზე
     * „კალათა ✓" იმას ამბობდა, რომ კალათა გაიარა — და ადამიანს
     * აფიქრებინებდა, რომ ნივთი სადღაც კალათაში დევს.
     */
    stepProduct: string;
    stepDetails: string;
    stepPayment: string;
    contactTitle: string;
    name: string;
    namePlaceholder: string;
    phone: string;
    phonePlaceholder: string;
    email: string;
    emailOptional: string;
    /** იგივე წესი, რაც ლიდის ფორმას — ერთი და იგივე `lib/phone.ts` */
    phoneHint: string;
    phoneInvalid: string;
    deliveryTitle: string;
    region: string;
    regionPlaceholder: string;
    city: string;
    cityPlaceholder: string;
    address: string;
    addressPlaceholder: string;
    comment: string;
    commentPlaceholder: string;
    paymentTitle: string;
    methodCash: string;
    methodCard: string;
    methodInstallment: string;
    /**
     * ⚠ განვადება მხოლოდ საქონელს ფარავს. თანხა ბანკს გადამისამართებამდე
     * მიაქვს და მისი შეცვლა შემდეგ შეუძლებელია, მიწოდების ფასი კი
     * რეგიონზე მოგვიანებით დგინდება. ეს ეკრანზე ცხადად უნდა ეწეროს.
     */
    installmentNote: string;
    /** პარტნიორი ბანკის სახელი ბეიჯზე */
    installmentBank: string;
    /**
     * ⚠ **„თვეში {amount}-დან" მოხსნილია (2026-09-17).**
     *
     * ის უბრალო გაყოფით ითვლებოდა (ჯამი ÷ მაქსიმალური ვადა), ანუ
     * პროცენტის, დაზღვევისა და საკომისიოს გარეშე. კრედოს რეალური
     * განაკვეთი კი ნულოვანი მხოლოდ მოკლე ვადაზეა — შედეგად ეკრანზე
     * ეწერა ციფრი, რომელსაც ბანკის გრაფიკი ვერასოდეს დაემთხვეოდა.
     * დათქმა ამას ვერ ასწორებდა: მყიდველი ციფრს იმახსოვრებს და არა
     * წვრილ შრიფტს.
     */
    installmentSchedule: string;
    /** „{from}-{to} თვე“ */
    installmentTerm: string;
    /**
     * ── ადაპტური checkout: განვადების რეჟიმი ──
     *
     * ⚠ რატომ არსებობს (2026-09-21). პროდუქტის გვერდიდან ორი ღილაკი
     * ერთსა და იმავე მისამართზე მოდის და სხვაგვარად **არც შეიძლება**:
     * კრედოს ბმული მხოლოდ შეკვეთის შექმნის შემდეგ იბადება
     * (`lib/start-payment.ts`), ანუ ფორმამდე ბანკისკენ გასაგზავნი
     * არაფერია. მაგრამ თუ ეკრანი ორივე გზაზე იდენტურია, „განვადებით
     * ყიდვა" ყალბ ღილაკად იგრძნობა — ადამიანმა არჩევანი გააკეთა და
     * შედეგი ვერ დაინახა.
     *
     * ⚠ ეს ტექსტები `method`-ის **მდგომარეობას** მიჰყვება და არა
     * მისამართის პარამეტრს: რადიოთი გადართვისას სათაურიც და ღილაკიც
     * მაშინვე ბრუნდება ჩვეულებრივზე.
     */
    installmentTitle: string;
    /** მეგობრული გაფრთხილება: რა დახვდება ბანკის გვერდზე */
    installmentHint: string;
    /** მთავარი ღილაკი განვადების რეჟიმში */
    submitInstallment: string;
    /** ღილაკის ქვეშ: სად გადადის ადამიანი */
    submitInstallmentNote: string;
    /** მიწოდების ხაზი ჯამში */
    deliveryFee: string;
    deliveryFree: string;
    deliveryUnknown: string;
    /**
     * „{amount}-დან" — როცა ზუსტი თანხა უცნობია, ქვედა ზღვარი კი ვიცით.
     *
     * ⚠ რატომ არსებობს (2026-09-22): რეგიონის არჩევისას ეკრანი მხოლოდ
     * „დასაზუსტებელს" წერდა — 399-ლარიან ტელეფონზეც. მყიდველი ჯამს
     * ვერ ხედავდა და გვერდს ტოვებდა. ციფრი მინიშნებაა და არა პირობა:
     * ქვემოთ მდგარი დათქმა (`deliveryPending`) უცვლელად რჩება.
     */
    deliveryFrom: string;
    /**
     * განვადებაზე მიწოდება ცალკე იხდება.
     *
     * ⚠ ეს ტექნიკური შეზღუდვაა: თანხა ბანკს გადამისამართებამდე მიაქვს
     * და შემდეგ მისი შეცვლა შეუძლებელია. მყიდველმა ეს უნდა იცოდეს
     * **ბანკში გადასვლამდე**, თორემ კურიერთან გადასახდელი თანხა
     * მოულოდნელობა იქნება.
     */
    deliveryCourierNote: string;
    /** „განვადება ხელმისაწვდომია {amount}-დან“ */
    installmentBelowMin: string;
    /** „განვადების ზედა ზღვარია {amount}“ */
    installmentAboveMax: string;
    summaryTitle: string;
    subtotal: string;
    deliveryPending: string;
    total: string;
    consent: string;
    consentLink: string;
    consentRequired: string;
    submit: string;
    submitting: string;
    redirecting: string;
    /** შეკვეთა შეიქმნა, გადახდა ვერ დაიწყო — ეს ჩავარდნა არ არის */
    createdTitle: string;
    createdText: string;
    errorGeneric: string;
    errorCartChanged: string;
    errorNoMethod: string;
    emptyCart: string;
  };
  order: {
    /** „შეკვეთა {n}“ */
    title: string;
    notFound: string;
    placedAt: string;
    paymentStatus: string;
    orderStatus: string;
    items: string;
    customer: string;
    delivery: string;
    total: string;
    deliveryPendingNote: string;
    /**
     * მიწოდება ბანკის გადახდაში არ შედის.
     *
     * ⚠ ბანკს **მხოლოდ `subtotal` მიაქვს** (`lib/start-payment.ts` →
     * `const amount = order.subtotal`) — ეს ყველა გარე გადახდას ეხება და
     * არა მარტო განვადებას. მიწოდება მოგვიანებით დგინდება და კურიერთან
     * ცალკე იხდება. მენეჯერმა ფასი რომ ჩაწერა, მყიდველი თავის გვერდზე
     * გაზრდილ ჯამს ხედავს და უნდა ესმოდეს, რომ ეს სხვაობა ბანკში არ
     * მიდის.
     */
    deliverySeparateNote: string;
    /** ბანკში დაუსრულებელ განაცხადზე დაბრუნება */
    continuePayment: string;
    payPending: string;
    /**
     * ბანკს განაცხადი ჯერ არ მიუღია.
     *
     * ⚠ ეს `pending`-ის მეორე, სრულიად სხვა მნიშვნელობაა — იხ.
     * `lib/order-status.ts` → `bankHasNoRecord`. მყიდველს ერთი დღე-ღამე
     * ეწერა „მიმდინარეობს განხილვა" მაშინ, როცა ბანკს განსახილველი
     * არაფერი ჰქონდა (`GM26090001`, 2026-09-17/18).
     */
    payNotReceived: string;
    payActionRequired: string;
    payApproved: string;
    payCommitted: string;
    paySettled: string;
    payDeclined: string;
    payCancelled: string;
    payExpired: string;
    payRefunded: string;
    statusNew: string;
    statusConfirmed: string;
    statusShipped: string;
    statusCompleted: string;
    statusCancelled: string;
    statusAbandoned: string;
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
      buyNow: "ყიდვა",
      buyInstallment: "განვადებით ყიდვა",
      installmentTerm: "{from}-{to} თვე",
      operatorInstallment: "განვადება ოპერატორის დახმარებით",
      operatorInstallmentHint: "აირჩიე კომპანია და შეავსე მოკლე განაცხადი",
      haveQuestion: "კითხვა გაქვს?",
      addToCartShort: "კალათაში დამატება",
      goToCart: "კალათის ნახვა",
      inCartQty: "კალათაშია {n} ცალი",
      specs: "მახასიათებლები",
      video: "ვიდეო",
      watchOnFacebook: "ვიდეოს ნახვა Facebook-ზე",
      videosOnFacebook: "ვიდეოები Facebook-ზე",
      opensInNewTab: "გაიხსნება ახალ ჩანართში",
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
      phoneHint: "ქართული მობილური — 9 ციფრი, იწყება 5-ით",
      phoneInvalid: "ნომერი არასრულია. ქართული მობილური 9 ციფრია და 5-ით იწყება.",
      submit: "მოთხოვნის გაგზავნა",
      sending: "იგზავნება...",
      successTitle: "მოთხოვნა წარმატებით გაიგზავნა",
      successText: "ჩვენი წარმომადგენელი უმოკლეს ვადაში დაგიკავშირდებათ.",
      error: "გაგზავნა ვერ მოხერხდა. გთხოვთ, სცადოთ ხელახლა.",
      consent: "ვეთანხმები",
      consentLink: "წესებსა და პირობებს",
      consentRequired: "მოთხოვნის გასაგზავნად საჭიროა წესებზე დათანხმება",
    },
    installmentForm: {
      title: "განვადება: {bank}",
      subtitle: "შეავსეთ განაცხადი და ოპერატორი ინვოისს მალე გამოგიგზავნით",
      fullName: "სახელი და გვარი",
      fullNamePlaceholder: "მაგ. გიორგი ბერიძე",
      nameRequired: "მიუთითეთ სახელი და გვარი",
      personalId: "პირადი ნომერი",
      personalIdHint: "11 ციფრი, ბანკს ინვოისისთვის სჭირდება",
      personalIdInvalid: "პირადი ნომერი 11 ციფრისგან უნდა შედგებოდეს",
      submit: "განაცხადის გაგზავნა",
      successTitle: "განაცხადი მიღებულია",
      successMessenger:
        "ბოლო ნაბიჯი: გაუგზავნეთ განაცხადი ოპერატორს Messenger-ში. ღილაკი ტექსტს დააკოპირებს. თუ ჩატი ცარიელი გაიხსნა, ჩასვით (Paste) და გაგზავნეთ.",
      successNoMessenger: "ოპერატორი მალე დაგიკავშირდებათ და ინვოისს გამოგიგზავნით.",
      openMessenger: "Messenger-ში გაგზავნა",
      copied: "ტექსტი დაკოპირდა. ჩასვით Messenger-ში და გაგზავნეთ.",
      copyFailed: "ტექსტი ვერ დაკოპირდა. მონიშნეთ ქვემოთ, დააკოპირეთ და ჩასვით Messenger-ში:",
      message:
        "გამარჯობა! განვადების განაცხადი ({bank})\nპროდუქტი: {product}, {price}\n{url}\nსახელი, გვარი: {name}\nტელეფონი: {phone}\nპირადი ნომერი: {personalId}",
    },
    cart: {
      title: "კალათა",
      empty: "კალათა ცარიელია",
      emptyHint: "აირჩიეთ ტექნიკა კატალოგიდან და აქ დაგელოდებათ.",
      emptyCta: "კატალოგში გადასვლა",
      qty: "რაოდენობა",
      remove: "ამოღება",
      clear: "კალათის გასუფთავება",
      subtotal: "ნივთების ჯამი",
      deliveryNote: "მიწოდების ღირებულება შეკვეთის გაფორმებისას დაანგარიშდება.",
      checkout: "შეკვეთის გაფორმება",
      continueShopping: "კატალოგში დაბრუნება",
      changedTitle: "კალათა განახლდა",
      issueNotFound: "პროდუქტი აღარ არის ხელმისაწვდომი და ამოღებულია.",
      issueInactive: "პროდუქტი დროებით მიუწვდომელია და ამოღებულია.",
      issueQuoteOnly: "ამ ნივთის ფასი ინდივიდუალურად თანხმდება — გთხოვთ, დაგვიკავშირდეთ.",
      issueOutOfStock: "პროდუქტი მარაგში აღარ არის და ამოღებულია.",
      issueQtyReduced: "მარაგში ნაკლები დარჩა, რაოდენობა შემცირდა.",
      issuePriceChanged: "ფასი შეიცვალა მას შემდეგ, რაც კალათაში დაამატეთ.",
      maxAvailable: "მარაგშია {n}",
      openCart: "კალათის გახსნა",
      previewTitle: "თქვენი კალათა",
      previewMore: "და კიდევ {n}",
      previewSubtotal: "ჯამი",
      previewClose: "დახურვა",
    },
    checkout: {
      title: "შეკვეთის გაფორმება",
      directNotice: "ყიდულობთ მხოლოდ ამ ნივთს. კალათა ხელუხლებელი რჩება.",
      directCartLink: "კალათა ({n})",
      backToProduct: "ნივთზე დაბრუნება",
      stepCart: "კალათა",
      stepProduct: "ნივთი",
      stepDetails: "მონაცემები",
      stepPayment: "გადახდა",
      contactTitle: "საკონტაქტო მონაცემები",
      name: "სახელი და გვარი",
      namePlaceholder: "მაგ. გიორგი ბერიძე",
      phone: "ტელეფონი",
      phonePlaceholder: "5XX XX XX XX",
      phoneHint: "ქართული მობილური — 9 ციფრი, იწყება 5-ით",
      phoneInvalid: "ნომერი არასრულია. ქართული მობილური 9 ციფრია და 5-ით იწყება.",
      email: "ელფოსტა",
      emailOptional: "არასავალდებულო",
      deliveryTitle: "მიწოდების მისამართი",
      region: "რეგიონი",
      regionPlaceholder: "აირჩიეთ რეგიონი",
      city: "ქალაქი ან სოფელი",
      cityPlaceholder: "მაგ. ქუთაისი",
      address: "მისამართი",
      addressPlaceholder: "ქუჩა, ნომერი, ბინა",
      comment: "კომენტარი",
      commentPlaceholder: "დამატებითი ინფორმაცია კურიერისთვის",
      paymentTitle: "გადახდის მეთოდი",
      methodCash: "გადახდა კურიერთან",
      methodCard: "ბარათით ონლაინ",
      methodInstallment: "განვადება",
      installmentNote:
        "განვადება ფარავს მხოლოდ საქონლის ღირებულებას. მიწოდების საფასურს კურიერთან ცალკე იხდით.",
      installmentBank: "კრედო ბანკი",
      installmentSchedule: "ზუსტ გრაფიკსა და თვიურ შენატანს ბანკი განსაზღვრავს განაცხადის განხილვისას.",
      installmentTerm: "{from}-{to} თვე",
      installmentTitle: "განვადებით შეკვეთა",
      installmentHint: "ბანკის გვერდზე დაგჭირდებათ პირადი ნომერი და ბანკით იდენტიფიკაცია",
      submitInstallment: "განვადების გაფორმება",
      submitInstallmentNote: "გადახვალთ კრედო ბანკის გვერდზე",
      deliveryFee: "მიწოდება",
      deliveryFree: "უფასო",
      deliveryUnknown: "დასაზუსტებელი",
      deliveryFrom: "{amount}-დან",
      deliveryCourierNote:
        "მიწოდების საფასურს კურიერთან გადაიხდით — განვადება მხოლოდ საქონლის ღირებულებას ფარავს.",
      installmentBelowMin: "განვადება ხელმისაწვდომია {amount}-დან",
      installmentAboveMax: "განვადების ზედა ზღვარია {amount}",
      summaryTitle: "შეკვეთის შემადგენლობა",
      subtotal: "ნივთების ჯამი",
      deliveryPending: "მიწოდების ღირებულებას ოპერატორი დაგიდასტურებთ",
      total: "ჯამი",
      consent: "ვეთანხმები",
      consentLink: "წესებსა და პირობებს",
      consentRequired: "წესებზე დათანხმება აუცილებელია",
      submit: "შეკვეთის დადასტურება",
      submitting: "იგზავნება...",
      redirecting: "გადამისამართება ბანკის გვერდზე...",
      createdTitle: "შეკვეთა მიღებულია",
      createdText:
        "გადახდის გვერდი ვერ გაიხსნა, მაგრამ შეკვეთა დაფიქსირდა. ოპერატორი მალე დაგიკავშირდებათ.",
      errorGeneric: "შეკვეთა ვერ გაფორმდა. სცადეთ ხელახლა.",
      errorCartChanged: "კალათა შეიცვალა — გადაამოწმეთ და სცადეთ ხელახლა.",
      errorNoMethod: "გადახდის მეთოდი ამჟამად მიუწვდომელია.",
      emptyCart: "კალათა ცარიელია",
    },
    order: {
      title: "შეკვეთა {n}",
      notFound: "შეკვეთა ვერ მოიძებნა",
      placedAt: "გაფორმდა",
      paymentStatus: "გადახდის მდგომარეობა",
      orderStatus: "შეკვეთის მდგომარეობა",
      items: "ნივთები",
      customer: "მყიდველი",
      delivery: "მიწოდება",
      total: "ჯამი",
      deliveryPendingNote: "მიწოდების ღირებულება ჯამში არ შედის და ცალკე დაზუსტდება.",
      deliverySeparateNote:
        "მიწოდების ღირებულება ბანკის გადახდაში არ შედის — ის კურიერთან ცალკე იხდება.",
      continuePayment: "გადახდის გაგრძელება",
      payPending: "მიმდინარეობს განხილვა",
      payNotReceived: "განაცხადი ბანკში ჯერ არ დაფიქსირებულა",
      payActionRequired: "საჭიროა თქვენი მოქმედება",
      payApproved: "დამტკიცებულია",
      payCommitted: "დადასტურებულია, ვამზადებთ გასაგზავნად",
      paySettled: "გადახდილია",
      payDeclined: "უარყოფილია",
      payCancelled: "გაუქმებულია",
      payExpired: "ვადა ამოიწურა",
      payRefunded: "თანხა დაბრუნებულია",
      statusNew: "ახალი",
      statusConfirmed: "დადასტურებული",
      statusShipped: "გზაშია",
      statusCompleted: "დასრულებული",
      statusCancelled: "გაუქმებული",
      statusAbandoned: "მიტოვებული",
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
      buyNow: "Buy now",
      buyInstallment: "Buy in instalments",
      installmentTerm: "{from}-{to} months",
      operatorInstallment: "Instalments with our operator",
      operatorInstallmentHint: "Pick a lender and fill in a short application",
      haveQuestion: "Have a question?",
      addToCartShort: "Add to cart",
      goToCart: "View cart",
      inCartQty: "In cart: {n}",
      specs: "Specifications",
      video: "Video",
      watchOnFacebook: "Watch the video on Facebook",
      videosOnFacebook: "Videos on Facebook",
      opensInNewTab: "Opens in a new tab",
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
      phoneHint: "Georgian mobile — 9 digits, starts with 5",
      phoneInvalid: "The number is incomplete. A Georgian mobile has 9 digits and starts with 5.",
      submit: "Submit request",
      sending: "Sending...",
      successTitle: "Request sent successfully",
      successText: "Our team will contact you shortly.",
      error: "Failed to send request. Please try again.",
      consent: "I agree to the",
      consentLink: "terms and conditions",
      consentRequired: "Please accept the terms and conditions to send the request",
    },
    installmentForm: {
      title: "Instalments: {bank}",
      subtitle: "Fill in the application and our operator will send you the invoice shortly",
      fullName: "First and last name",
      fullNamePlaceholder: "e.g. Giorgi Beridze",
      nameRequired: "Please enter your first and last name",
      personalId: "Personal ID number",
      personalIdHint: "11 digits, the bank needs it for the invoice",
      personalIdInvalid: "The personal ID number must be 11 digits",
      submit: "Send application",
      successTitle: "Application received",
      successMessenger:
        "Last step: send the application to our operator on Messenger. The button copies the text for you. If the chat opens empty, paste it and press Send.",
      successNoMessenger: "Our operator will contact you shortly and send the invoice.",
      openMessenger: "Send via Messenger",
      copied: "Text copied. Paste it in Messenger and press Send.",
      copyFailed: "Couldn't copy the text. Select it below, copy it and paste it in Messenger:",
      message:
        "Hello! Instalment application ({bank})\nProduct: {product}, {price}\n{url}\nName: {name}\nPhone: {phone}\nPersonal ID: {personalId}",
    },
    cart: {
      title: "Cart",
      empty: "Your cart is empty",
      emptyHint: "Pick something from the catalogue and it will wait for you here.",
      emptyCta: "Go to the catalogue",
      qty: "Quantity",
      remove: "Remove",
      clear: "Clear cart",
      subtotal: "Items subtotal",
      deliveryNote: "Delivery cost is calculated when you place the order.",
      checkout: "Place order",
      continueShopping: "Back to catalogue",
      changedTitle: "Your cart was updated",
      issueNotFound: "This product is no longer available and has been removed.",
      issueInactive: "This product is temporarily unavailable and has been removed.",
      issueQuoteOnly: "The price of this item is agreed individually — please contact us.",
      issueOutOfStock: "This product is out of stock and has been removed.",
      issueQtyReduced: "Fewer items are left in stock, so the quantity was reduced.",
      issuePriceChanged: "The price changed after you added this item to the cart.",
      maxAvailable: "{n} in stock",
      openCart: "Open cart",
      previewTitle: "Your cart",
      previewMore: "and {n} more",
      previewSubtotal: "Subtotal",
      previewClose: "Close",
    },
    checkout: {
      title: "Checkout",
      directNotice: "You are buying only this item. Your cart stays untouched.",
      directCartLink: "Cart ({n})",
      backToProduct: "Back to product",
      stepCart: "Cart",
      stepProduct: "Item",
      stepDetails: "Details",
      stepPayment: "Payment",
      contactTitle: "Contact details",
      name: "Full name",
      namePlaceholder: "e.g. Giorgi Beridze",
      phone: "Phone",
      phonePlaceholder: "5XX XX XX XX",
      phoneHint: "Georgian mobile — 9 digits, starts with 5",
      phoneInvalid: "The number is incomplete. A Georgian mobile has 9 digits and starts with 5.",
      email: "Email",
      emailOptional: "optional",
      deliveryTitle: "Delivery address",
      region: "Region",
      regionPlaceholder: "Select a region",
      city: "City or village",
      cityPlaceholder: "e.g. Kutaisi",
      address: "Address",
      addressPlaceholder: "Street, number, apartment",
      comment: "Comment",
      commentPlaceholder: "Extra details for the courier",
      paymentTitle: "Payment method",
      methodCash: "Pay the courier",
      methodCard: "Card online",
      methodInstallment: "Installment",
      installmentNote:
        "The installment covers the goods only. Delivery is paid separately to the courier.",
      installmentBank: "Credo Bank",
      installmentSchedule:
        "The exact schedule and monthly instalment are set by the bank when your application is reviewed.",
      installmentTerm: "{from}-{to} months",
      installmentTitle: "Instalment order",
      installmentHint: "On the bank page you will need your ID number and bank identification",
      submitInstallment: "Continue to instalment",
      submitInstallmentNote: "You will be taken to the Credo Bank page",
      deliveryFee: "Delivery",
      deliveryFree: "Free",
      deliveryUnknown: "To be confirmed",
      deliveryFrom: "from {amount}",
      deliveryCourierNote:
        "The delivery fee is paid to the courier — the instalment covers the goods only.",
      installmentBelowMin: "Installments start from {amount}",
      installmentAboveMax: "The installment limit is {amount}",
      summaryTitle: "Order summary",
      subtotal: "Items subtotal",
      deliveryPending: "The operator will confirm the delivery cost",
      total: "Total",
      consent: "I agree to the",
      consentLink: "terms and conditions",
      consentRequired: "You must accept the terms",
      submit: "Place order",
      submitting: "Sending...",
      redirecting: "Redirecting to the bank...",
      createdTitle: "Order received",
      createdText:
        "The payment page could not be opened, but your order was recorded. An operator will contact you shortly.",
      errorGeneric: "The order could not be placed. Please try again.",
      errorCartChanged: "Your cart changed — please review it and try again.",
      errorNoMethod: "This payment method is currently unavailable.",
      emptyCart: "Your cart is empty",
    },
    order: {
      title: "Order {n}",
      notFound: "Order not found",
      placedAt: "Placed",
      paymentStatus: "Payment status",
      orderStatus: "Order status",
      items: "Items",
      customer: "Customer",
      delivery: "Delivery",
      total: "Total",
      deliveryPendingNote: "Delivery cost is not included in the total and will be confirmed separately.",
      deliverySeparateNote:
        "The delivery cost is not part of the bank payment — it is paid to the courier separately.",
      continuePayment: "Continue payment",
      payPending: "Under review",
      payNotReceived: "The application has not reached the bank yet",
      payActionRequired: "Action required from you",
      payApproved: "Approved",
      payCommitted: "Confirmed, preparing for dispatch",
      paySettled: "Paid",
      payDeclined: "Declined",
      payCancelled: "Cancelled",
      payExpired: "Expired",
      payRefunded: "Refunded",
      statusNew: "New",
      statusConfirmed: "Confirmed",
      statusShipped: "On the way",
      statusCompleted: "Completed",
      statusCancelled: "Cancelled",
      statusAbandoned: "Abandoned",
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
      buyNow: "Купить",
      buyInstallment: "Купить в рассрочку",
      installmentTerm: "{from}-{to} мес.",
      operatorInstallment: "Рассрочка через оператора",
      operatorInstallmentHint: "Выберите компанию и заполните короткую заявку",
      haveQuestion: "Есть вопрос?",
      addToCartShort: "В корзину",
      goToCart: "Посмотреть корзину",
      inCartQty: "В корзине: {n}",
      specs: "Характеристики",
      video: "Видео",
      watchOnFacebook: "Смотреть видео в Facebook",
      videosOnFacebook: "Видео в Facebook",
      opensInNewTab: "Откроется в новой вкладке",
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
      phoneHint: "Грузинский мобильный — 9 цифр, начинается с 5",
      phoneInvalid: "Номер неполный. Грузинский мобильный — 9 цифр и начинается с 5.",
      submit: "Отправить заявку",
      sending: "Отправка...",
      successTitle: "Заявка успешно принята",
      successText: "Наш менеджер свяжется с вами в ближайшее время.",
      error: "Не удалось отправить заявку. Пожалуйста, попробуйте снова.",
      consent: "Я согласен с",
      consentLink: "правилами и условиями",
      consentRequired: "Чтобы отправить запрос, примите правила и условия",
    },
    installmentForm: {
      title: "Рассрочка: {bank}",
      subtitle: "Заполните заявку, и оператор вскоре пришлёт вам счёт",
      fullName: "Имя и фамилия",
      fullNamePlaceholder: "напр. Георгий Беридзе",
      nameRequired: "Укажите имя и фамилию",
      personalId: "Личный номер",
      personalIdHint: "11 цифр, банку он нужен для счёта",
      personalIdInvalid: "Личный номер должен состоять из 11 цифр",
      submit: "Отправить заявку",
      successTitle: "Заявка принята",
      successMessenger:
        "Последний шаг: отправьте заявку оператору в Messenger. Кнопка скопирует текст. Если чат откроется пустым, вставьте его и нажмите «Отправить».",
      successNoMessenger: "Оператор скоро свяжется с вами и пришлёт счёт.",
      openMessenger: "Отправить через Messenger",
      copied: "Текст скопирован. Вставьте его в Messenger и отправьте.",
      copyFailed: "Не удалось скопировать текст. Выделите его ниже, скопируйте и вставьте в Messenger:",
      message:
        "Здравствуйте! Заявка на рассрочку ({bank})\nТовар: {product}, {price}\n{url}\nИмя и фамилия: {name}\nТелефон: {phone}\nЛичный номер: {personalId}",
    },
    cart: {
      title: "Корзина",
      empty: "Корзина пуста",
      emptyHint: "Выберите технику в каталоге, и она будет ждать вас здесь.",
      emptyCta: "Перейти в каталог",
      qty: "Количество",
      remove: "Убрать",
      clear: "Очистить корзину",
      subtotal: "Сумма товаров",
      deliveryNote: "Стоимость доставки рассчитывается при оформлении заказа.",
      checkout: "Оформить заказ",
      continueShopping: "Вернуться в каталог",
      changedTitle: "Корзина обновилась",
      issueNotFound: "Товар больше недоступен и был убран из корзины.",
      issueInactive: "Товар временно недоступен и был убран из корзины.",
      issueQuoteOnly: "Цена этого товара согласуется индивидуально — свяжитесь с нами.",
      issueOutOfStock: "Товара нет в наличии, он убран из корзины.",
      issueQtyReduced: "В наличии осталось меньше, количество уменьшено.",
      issuePriceChanged: "Цена изменилась после того, как вы добавили товар в корзину.",
      maxAvailable: "В наличии {n}",
      openCart: "Открыть корзину",
      previewTitle: "Ваша корзина",
      previewMore: "и ещё {n}",
      previewSubtotal: "Итого",
      previewClose: "Закрыть",
    },
    checkout: {
      title: "Оформление заказа",
      directNotice: "Вы покупаете только этот товар. Корзина остаётся без изменений.",
      directCartLink: "Корзина ({n})",
      backToProduct: "Назад к товару",
      stepCart: "Корзина",
      stepProduct: "Товар",
      stepDetails: "Данные",
      stepPayment: "Оплата",
      contactTitle: "Контактные данные",
      name: "Имя и фамилия",
      namePlaceholder: "напр. Гиорги Беридзе",
      phone: "Телефон",
      phonePlaceholder: "5XX XX XX XX",
      phoneHint: "Грузинский мобильный — 9 цифр, начинается с 5",
      phoneInvalid: "Номер неполный. Грузинский мобильный — 9 цифр и начинается с 5.",
      email: "Эл. почта",
      emailOptional: "необязательно",
      deliveryTitle: "Адрес доставки",
      region: "Регион",
      regionPlaceholder: "Выберите регион",
      city: "Город или село",
      cityPlaceholder: "напр. Кутаиси",
      address: "Адрес",
      addressPlaceholder: "Улица, номер, квартира",
      comment: "Комментарий",
      commentPlaceholder: "Дополнительная информация для курьера",
      paymentTitle: "Способ оплаты",
      methodCash: "Оплата курьеру",
      methodCard: "Картой онлайн",
      methodInstallment: "Рассрочка",
      installmentNote:
        "Рассрочка покрывает только стоимость товара. Доставка оплачивается курьеру отдельно.",
      installmentBank: "Credo Bank",
      installmentSchedule:
        "Точный график и ежемесячный платёж определяет банк при рассмотрении заявки.",
      installmentTerm: "{from}-{to} месяцев",
      installmentTitle: "Заказ в рассрочку",
      installmentHint: "На странице банка понадобится личный номер и идентификация через банк",
      submitInstallment: "Оформить рассрочку",
      submitInstallmentNote: "Вы перейдёте на страницу Credo Bank",
      deliveryFee: "Доставка",
      deliveryFree: "Бесплатно",
      deliveryUnknown: "Уточняется",
      deliveryFrom: "от {amount}",
      deliveryCourierNote:
        "Стоимость доставки оплачивается курьеру — рассрочка покрывает только стоимость товара.",
      installmentBelowMin: "Рассрочка доступна от {amount}",
      installmentAboveMax: "Верхний предел рассрочки — {amount}",
      summaryTitle: "Состав заказа",
      subtotal: "Сумма товаров",
      deliveryPending: "Стоимость доставки подтвердит оператор",
      total: "Итого",
      consent: "Я согласен с",
      consentLink: "правилами и условиями",
      consentRequired: "Необходимо принять правила",
      submit: "Подтвердить заказ",
      submitting: "Отправка...",
      redirecting: "Переход на страницу банка...",
      createdTitle: "Заказ принят",
      createdText:
        "Страница оплаты не открылась, но заказ зафиксирован. Оператор свяжется с вами в ближайшее время.",
      errorGeneric: "Не удалось оформить заказ. Попробуйте ещё раз.",
      errorCartChanged: "Корзина изменилась — проверьте её и попробуйте снова.",
      errorNoMethod: "Этот способ оплаты сейчас недоступен.",
      emptyCart: "Корзина пуста",
    },
    order: {
      title: "Заказ {n}",
      notFound: "Заказ не найден",
      placedAt: "Оформлен",
      paymentStatus: "Состояние оплаты",
      orderStatus: "Состояние заказа",
      items: "Товары",
      customer: "Покупатель",
      delivery: "Доставка",
      total: "Итого",
      deliveryPendingNote: "Стоимость доставки не входит в сумму и уточняется отдельно.",
      deliverySeparateNote:
        "Стоимость доставки не входит в банковский платёж — она оплачивается курьеру отдельно.",
      continuePayment: "Продолжить оплату",
      payPending: "На рассмотрении",
      payNotReceived: "Заявка ещё не поступила в банк",
      payActionRequired: "Требуется ваше действие",
      payApproved: "Одобрено",
      payCommitted: "Подтверждено, готовим к отправке",
      paySettled: "Оплачено",
      payDeclined: "Отказано",
      payCancelled: "Отменено",
      payExpired: "Срок истёк",
      payRefunded: "Средства возвращены",
      statusNew: "Новый",
      statusConfirmed: "Подтверждён",
      statusShipped: "В пути",
      statusCompleted: "Завершён",
      statusCancelled: "Отменён",
      statusAbandoned: "Заброшен",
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
