import { patch } from "./.patch.mjs";

const edits = [
  // ── ka ──
  [
    `      installmentMonthly: "თვეში {amount}-დან",
      installmentTerm: "{from}-{to} თვე",
      installmentApprox: "სავარაუდო გაანგარიშებაა. ზუსტ გრაფიკს ბანკი განსაზღვრავს განაცხადის განხილვის შემდეგ.",`,
    `      installmentSchedule: "ზუსტ გრაფიკსა და თვიურ შენატანს ბანკი განსაზღვრავს განაცხადის განხილვისას.",
      installmentTerm: "{from}-{to} თვე",
      deliveryFee: "მიწოდება",
      deliveryFree: "უფასო",
      deliveryUnknown: "დასაზუსტებელი",
      deliveryCourierNote:
        "მიწოდების საფასურს კურიერთან გადაიხდით — განვადება მხოლოდ საქონლის ღირებულებას ფარავს.",`,
  ],
  // ── en ──
  [
    `      installmentMonthly: "from {amount} / month",
      installmentTerm: "{from}-{to} months",
      installmentApprox: "Indicative figure. The exact schedule is set by the bank once the application is reviewed.",`,
    `      installmentSchedule:
        "The exact schedule and monthly instalment are set by the bank when your application is reviewed.",
      installmentTerm: "{from}-{to} months",
      deliveryFee: "Delivery",
      deliveryFree: "Free",
      deliveryUnknown: "To be confirmed",
      deliveryCourierNote:
        "The delivery fee is paid to the courier — the instalment covers the goods only.",`,
  ],
];

patch("lib/ui-strings.ts", edits);
