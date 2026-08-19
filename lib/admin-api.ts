"use client";

/**
 * ადმინის ჩაწერების შემდეგ ISR ქეშის გასუფთავება.
 *
 * ჩავარდნა განზრახ არ არის ფატალური: მონაცემი Firestore-ში უკვე ჩაწერილია,
 * ქეში კი ისედაც თავისით განახლდება `revalidate = 300`-ის შემდეგ.
 */
export async function revalidatePublicPages(
  getIdToken: () => Promise<string | null>,
  scope: "categories" | "products" | "blog" | "home" | "all" = "all",
): Promise<void> {
  try {
    const token = await getIdToken();
    if (!token) return;
    await fetch("/api/admin/revalidate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ scope }),
    });
  } catch {
    // ჩუმად ვტოვებთ — მომხმარებლისთვის ეს შეცდომა არ არის
  }
}
