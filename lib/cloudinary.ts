/**
 * Cloudinary — ატვირთვა და ტრანსფორმაციები.
 *
 * §10.2: ტრანსფორმაცია URL-ში ჩაისმის (`f_auto,q_auto` + responsive `w_`),
 * ანუ WebP/AVIF-ს თავად Cloudinary არჩევს ბრაუზერის მიხედვით და Next-ის
 * ოპტიმიზატორს გვერდს ვუვლით — ერთი ქსელური ნახტომით ნაკლები.
 */

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "";

const UPLOAD_SEGMENT = "/image/upload/";

/**
 * ტრანსფორმაციას სვამს არსებულ Cloudinary secure_url-ში.
 * არა-Cloudinary URL უცვლელად ბრუნდება.
 *
 * https://res.cloudinary.com/x/image/upload/v17/abc.jpg
 *   → https://res.cloudinary.com/x/image/upload/f_auto,q_auto,c_limit,w_640/v17/abc.jpg
 */
export function cloudinaryUrl(src: string, width: number, quality?: number): string {
  const at = src.indexOf(UPLOAD_SEGMENT);
  if (at === -1) return src;

  const head = src.slice(0, at + UPLOAD_SEGMENT.length);
  const tail = src.slice(at + UPLOAD_SEGMENT.length);

  // თუ ტრანსფორმაცია უკვე ჩასმულია, ხელახლა არ ვამატებთ
  if (/^(f_auto|q_auto|c_limit|w_\d)/.test(tail)) return src;

  // q_auto ბრაუზერსა და შიგთავსზე დაყრდნობით ირჩევს ხარისხს;
  // კონკრეტული რიცხვი მხოლოდ მაშინ, თუ გამოძახებისას პირდაპირ მოგვცეს.
  const q = quality ? `q_${quality}` : "q_auto:good";
  return `${head}f_auto,${q},c_limit,w_${width}/${tail}`;
}

/**
 * next/image-ის custom loader.
 * გადაეცემა `loader` prop-ით (და არა გლობალურად next.config-ში), რომ
 * /public-ში მდებარე ლოკალური სურათები Next-ის ჩვეულებრივ ოპტიმიზაციაზე დარჩნენ.
 */
export function cloudinaryLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  return cloudinaryUrl(src, width, quality);
}

export type CloudinaryUploadResult = {
  secureUrl: string;
  publicId: string;
};

/**
 * unsigned ატვირთვა ბრაუზერიდან.
 * preset-ი unsigned-ია, ანუ API secret კლიენტამდე არ ჩამოდის.
 */
export async function uploadToCloudinary(file: File): Promise<CloudinaryUploadResult> {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error(
      "Cloudinary არ არის კონფიგურირებული: NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME / _UPLOAD_PRESET",
    );
  }

  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", UPLOAD_PRESET);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST",
    body,
  });

  if (!res.ok) {
    throw new Error(`Cloudinary ატვირთვა ჩავარდა (HTTP ${res.status})`);
  }

  const data: { secure_url?: string; public_id?: string } = await res.json();
  if (!data.secure_url || !data.public_id) {
    throw new Error("Cloudinary-მ URL არ დააბრუნა");
  }

  return { secureUrl: data.secure_url, publicId: data.public_id };
}
