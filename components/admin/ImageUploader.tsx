"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";

/**
 * ერთი სურათის ატვირთვა Cloudinary-ში.
 *
 * ატვირთვა unsigned preset-ით ხდება, ანუ API secret ბრაუზერამდე არ ჩამოდის.
 * ჩვენება `next/image`-ით და Cloudinary loader-ით — §10.1/§10.2.
 */
export default function ImageUploader({
  value,
  onChange,
  label = "სურათი",
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setUploading(true);
    try {
      const { secureUrl } = await uploadToCloudinary(file);
      onChange(secureUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ატვირთვა ვერ მოხერხდა");
    } finally {
      setUploading(false);
      // იმავე ფაილის ხელახლა არჩევა რომ მუშაობდეს
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>

      {value ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border bg-surface-alt">
          <Image
            src={value}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 400px"
            className="object-contain"
          />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute right-2 top-2 rounded-sm bg-ink/70 p-1.5 text-white transition-colors hover:bg-danger"
            aria-label="სურათის წაშლა"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-surface-alt text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="text-sm">იტვირთება...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-6 w-6" />
              <span className="text-sm">სურათის ატვირთვა</span>
            </>
          )}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}
