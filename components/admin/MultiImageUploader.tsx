"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, X } from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { compressImage, readImageSize } from "@/lib/image-compress";

/**
 * ამაზე პატარა ფოტო პროდუქტის გვერდზე იჭიმება.
 *
 * ჩარჩო 608px-ია, ტელეფონის ეკრანი კი ორმაგი სიმკვრივის, ანუ სიმკვეთრისთვის
 * 1200px სჭირდება. ატვირთვას არ ვკეტავთ: ხშირად სხვა ფოტო უბრალოდ არ არსებობს
 * და ცარიელი ბარათი უარესია, ვიდრე რბილი ფოტო.
 */
const MIN_PHOTO_PX = 1200;

/**
 * პროდუქტის ფოტოგალერეა: ატვირთვა, თანმიმდევრობა, წაშლა.
 *
 * პირველი ფოტო მთავარია — ის ჩანს ბარათზე, ძებნაში და OG-სურათად.
 * ატვირთვა თანმიმდევრობითია და არა პარალელური: მობილურზე რამდენიმე
 * ერთდროული canvas-ოპერაცია მეხსიერებას ჭამს და ბრაუზერს აგდებს.
 */
export default function MultiImageUploader({
  value,
  onChange,
  max = 10,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  /** გაფრთხილება პატარა ფოტოზე — შეცდომა არ არის, ატვირთვა გრძელდება */
  const [smallPhotos, setSmallPhotos] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const room = max - value.length;
    if (room <= 0) {
      setError(`მაქსიმუმ ${max} ფოტოა`);
      return;
    }

    const queue = files.slice(0, room);
    setError(files.length > room ? `დაემატა პირველი ${room} ფოტო (ლიმიტი ${max})` : "");
    setProgress({ done: 0, total: queue.length });
    setSmallPhotos([]);

    const uploaded: string[] = [];
    const small: string[] = [];
    for (const [i, file] of queue.entries()) {
      try {
        const size = await readImageSize(file);
        if (size && Math.max(size.width, size.height) < MIN_PHOTO_PX) {
          small.push(`${size.width}×${size.height}`);
        }

        const compressed = await compressImage(file);
        const { secureUrl } = await uploadToCloudinary(compressed);
        uploaded.push(secureUrl);
      } catch (err) {
        setError(err instanceof Error ? err.message : "ატვირთვა ვერ მოხერხდა");
      }
      setProgress({ done: i + 1, total: queue.length });
    }

    if (uploaded.length > 0) onChange([...value, ...uploaded]);
    setSmallPhotos(small);
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...value];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  const uploading = progress !== null;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-ink">
          ფოტოები <span className="font-normal text-muted">({value.length}/{max})</span>
        </span>
        {value.length > 0 && (
          <span className="text-xs text-muted">პირველი ფოტო მთავარია</span>
        )}
      </div>

      {value.length > 0 && (
        <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {value.map((url, index) => (
            <li
              key={url}
              className="group relative aspect-square overflow-hidden rounded-md border border-border bg-surface-alt"
            >
              <Image
                src={url}
                alt=""
                fill
                sizes="(max-width: 640px) 33vw, 160px"
                className="object-contain"
              />

              {index === 0 && (
                <span className="absolute left-1 top-1 flex items-center gap-1 rounded-sm bg-accent px-1.5 py-0.5 text-2xs font-medium text-accent-ink">
                  <Star className="h-2.5 w-2.5" />
                  მთავარი
                </span>
              )}

              <button
                type="button"
                onClick={() => remove(index)}
                className="absolute right-1 top-1 rounded-sm bg-ink/70 p-1 text-white transition-colors hover:bg-danger"
                aria-label="ფოტოს წაშლა"
              >
                <X className="h-3 w-3" />
              </button>

              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-ink/60 p-1">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  className="rounded-sm p-0.5 text-white disabled:opacity-30"
                  aria-label="წინ გადატანა"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === value.length - 1}
                  className="rounded-sm p-0.5 text-white disabled:opacity-30"
                  aria-label="უკან გადატანა"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading || value.length >= max}
        className="flex w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-surface-alt py-6 text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
      >
        {uploading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm">
              იტვირთება {progress.done}/{progress.total}
            </span>
          </>
        ) : (
          <>
            <ImagePlus className="h-5 w-5" />
            <span className="text-sm">ფოტოების დამატება</span>
          </>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFiles}
        className="hidden"
      />

      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}

      {smallPhotos.length > 0 && (
        <p className="mt-1.5 rounded-sm bg-surface-alt px-2.5 py-2 text-xs text-body">
          {smallPhotos.length === 1
            ? `ატვირთული ფოტო პატარაა (${smallPhotos[0]} px). `
            : `${smallPhotos.length} ფოტო პატარაა (${smallPhotos.join(", ")} px). `}
          პროდუქტის გვერდზე ისინი გაიჭიმება და დაბუნდოვნდება. თუ მომწოდებელს
          უფრო დიდი ფოტო აქვს, სჯობს {MIN_PHOTO_PX} px ან მეტი.
        </p>
      )}
    </div>
  );
}
