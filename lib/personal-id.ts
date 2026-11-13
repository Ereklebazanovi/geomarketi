/**
 * საქართველოს მოქალაქის პირადი ნომერი: ზუსტად 11 ციფრი.
 *
 * ⚠ საკონტროლო ციფრი არ მოწმდება, რადგან მისი ალგორითმი საჯაროდ
 * დოკუმენტირებული არ არის. სიგრძე საკმარისია აკრეფის შეცდომების
 * უმეტესობის დასაჭერად, დანარჩენს ბანკი ინვოისზე დაიჭერს.
 *
 * ერთი წესი ბრაუზერსა და სერვერზე, როგორც `lib/phone.ts`-ში.
 */

/** ციფრების გარდა ყველაფერი იშლება, სიგრძე 11-ზე იჭრება. */
export function normalizePersonalId(value: string): string {
  return value.replace(/\D/g, "").slice(0, 11);
}

export function isValidPersonalId(value: string): boolean {
  return /^\d{11}$/.test(value.trim());
}
