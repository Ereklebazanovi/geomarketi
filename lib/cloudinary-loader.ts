"use client";

import { cloudinaryUrl } from "@/lib/cloudinary";

/**
 * გლობალური loader `next/image`-ისთვის (next.config.ts → images.loaderFile).
 *
 * ⚠ რატომ გლობალურად და არა `loader` prop-ით:
 * `loader` ფუნქციაა, ფუნქცია კი Server Component-იდან Client Component-ში
 * ვერ სერიალიზდება — `<Image loader={...}>` სერვერულ ბარათში build-ს აგდებდა.
 * loaderFile ამ პრობლემას აგვარებს: Next თავად აკავშირებს კლიენტის მხარეს.
 *
 * არა-Cloudinary მისამართი (მაგ. /public-ის ფაილი) უცვლელად ბრუნდება.
 */
export default function cloudinaryImageLoader({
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
