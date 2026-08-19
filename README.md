# Geo Marti

საყოფაცხოვრებო და ციფრული ტექნიკის ონლაინ მაღაზია. Next.js 16 (App Router), TypeScript, Tailwind v4, Firebase Firestore, Cloudinary.

შპს გეო გრუპი, ს/კ 440891670

## გაშვება ლოკალურად

```bash
npm install
cp .env.example .env.local   # შემდეგ შეავსე მნიშვნელობები
npm run dev
```

საიტი: http://localhost:3000 (ავტომატურად გადადის `/ka`-ზე)
ადმინი: http://localhost:3000/admin/login

## გარემოს ცვლადები

ყველა ჩამოთვლილია [.env.example](.env.example)-ში. Vercel-ზე იმავე სახელებით უნდა დაემატოს.

| ცვლადი | წყარო |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | პროდაქშენში `https://geomarti.ge` |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase Console → Project settings → Web app |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | Firebase Console → Service accounts → Generate new private key |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` / `_UPLOAD_PRESET` | Cloudinary, preset **unsigned** უნდა იყოს |
| `MYMEMORY_EMAIL` | ავტო-თარგმანის დღიური ლიმიტის გასაზრდელად |
| `NEXT_PUBLIC_GA_ID` / `NEXT_PUBLIC_GSC_VERIFICATION` | ანალიტიკა (გაშვების დღეს) |

`FIREBASE_PRIVATE_KEY` ერთ ხაზზე, ბრჭყალებში, `\n` თანმიმდევრობებით.

## სკრიპტები

| ბრძანება | რას აკეთებს |
|---|---|
| `npm run dev` | დეველოპმენტ სერვერი |
| `npm run build` | პროდაქშენ build |
| `npm run typecheck` | route-ტიპების გენერაცია + `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run seed:categories` | 19 კატეგორია |
| `npm run seed:settings` | `settings/general` და `settings/home` |
| `npm run seed:images` | კატეგორიების და ბანერის ფოტოები Cloudinary-ში |
| `npm run seed:demo` | სატესტო პროდუქტები (`-- --remove` წაშლის) |
| `npm run create:admin -- <email> "<password>"` | ადმინის შექმნა |
| `npm run check:rules` | Firestore-ის წესების შემოწმება ანონიმური ვიზიტორით |
| `npm run check:admin -- <email> <password> [url]` | ადმინის სრული ჯაჭვის შემოწმება |
| `npm run fix:dashes` | გრძელი ტირის ამოღება ბაზის ტექსტებიდან |

## არქიტექტურა

```
app/
  [locale]/          საჯარო საიტი (ka | en | ru), root layout აქაა
    catalog/         კატალოგი ფილტრებით
    category/[slug]/ კატეგორიის გვერდი
    products/[slug]/ პროდუქტის გვერდი
    search/          ძებნა
    (legal)/[doc]/   terms | returns | delivery | privacy
  admin/             მართვის პანელი, საკუთარი root layout
  api/admin/         translate, revalidate
lib/                 firebase, i18n, cloudinary, server-data
content/             იურიდიული და "ჩვენს შესახებ" ტექსტები
scripts/             seed და შემოწმების სკრიპტები
proxy.ts             ლოკალის მარშრუტიზაცია (Next 16: middleware → proxy)
firestore.rules      უსაფრთხოების წესები
```

**ISR:** საჯარო გვერდები `revalidate = 300`-ზეა. ადმინის ჩაწერის შემდეგ
`/api/admin/revalidate` ასუფთავებს ქეშს, ანუ ცვლილება მაშინვე ჩანს.

**უსაფრთხოება:** ჩაწერას მხოლოდ ადმინი ასრულებს. ადმინობა განისაზღვრება
`admins/{uid}` დოკუმენტის არსებობით და მოწმდება ორივე მხარეს:
[firestore.rules](firestore.rules)-ში და [lib/firebase-admin.ts](lib/firebase-admin.ts)-ის
`verifyAdmin()`-ში. Firebase Console-ში self-signup გამორთული უნდა იყოს.

## Vercel-ზე გაშვება

1. რეპოზიტორია Vercel-ში იმპორტი (Framework: Next.js, ავტომატურად ამოიცნობს)
2. Environment Variables: `.env.example`-ის ყველა ცვლადი, `NEXT_PUBLIC_SITE_URL=https://geomarti.ge`
3. Deploy
4. Domains → `geomarti.ge` და DNS-ის მიმართვა
5. Firebase Console → Authentication → Settings → Authorized domains → დომენის დამატება

## გაშვებამდე

- [ ] სატესტო პროდუქტების წაშლა: `npm run seed:demo -- --remove`
- [ ] კატეგორიების ილუსტრაციული ფოტოების ჩანაცვლება რეალურით
- [ ] იურიდიული ტექსტების იურისტთან შეთანხმება
- [ ] GA4 და Search Console
