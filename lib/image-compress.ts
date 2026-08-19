"use client";

/**
 * ბრაუზერში სურათის შემცირება ატვირთვამდე.
 *
 * კლიენტი პროდუქციას ტელეფონიდან შეავსებს, სადაც ერთი ფოტო 5-10MB-ია.
 * 400 პროდუქტზე ეს ატვირთვის დროსაც და Cloudinary-ს კვოტასაც ჭამს.
 *
 * ძველი პროექტისგან განსხვავებით WebP-ში ვწერთ და არა JPEG-ში: ტექნიკის
 * ნაწილი ფოტო გამჭვირვალე ფონითაა და JPEG-ად გადაყვანა მათ შავ ფონს აძლევდა.
 * თუ ბრაუზერმა WebP ვერ დააბრუნა, JPEG-ზე ვვარდებით.
 */

const MAX_PX = 1920;
const QUALITY = 0.85;

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressImage(
  file: File,
  maxPx = MAX_PX,
  quality = QUALITY,
): Promise<File> {
  // SVG-ს და უკვე პატარა ფაილს არ ვეხებით
  if (file.type === "image/svg+xml") return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  let { width, height } = bitmap;
  if (width > maxPx || height > maxPx) {
    if (width >= height) {
      height = Math.round((height * maxPx) / width);
      width = maxPx;
    } else {
      width = Math.round((width * maxPx) / height);
      height = maxPx;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob =
    (await canvasToBlob(canvas, "image/webp", quality)) ??
    (await canvasToBlob(canvas, "image/jpeg", quality));

  if (!blob) return file;

  // შემცირებულმა ვერსიამ ორიგინალზე დიდი რომ არ გამოვიდეს
  if (blob.size >= file.size) return file;

  const ext = blob.type === "image/webp" ? ".webp" : ".jpg";
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ext, { type: blob.type });
}
