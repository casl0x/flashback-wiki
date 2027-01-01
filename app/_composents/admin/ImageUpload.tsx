"use client";

import { cloudinaryUrl, CLOUDINARY_FOLDER } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";
import { CldUploadWidget } from "next-cloudinary";

type Props = {
  value: string | null;
  onChange: (publicId: string | null) => void;
  label: string;
  hint?: string;
  /** Transformation Cloudinary de l'aperçu. */
  preview?: string;
  aspect?: "square" | "wide" | "portrait";
};

/** Envoi d'image vers Cloudinary (même preset que l'ancien admin). */
export default function ImageUpload({ value, onChange, label, hint, preview = "w_480,h_480,c_fill,g_face", aspect = "square" }: Props) {
  return (
    <div className="flex flex-col gap-2.5">
      <CldUploadWidget
        uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!}
        options={{ folder: CLOUDINARY_FOLDER }}
        onSuccess={(result) => {
          const info = result?.info;
          const publicId = typeof info === "object" && info && "public_id" in info ? String(info.public_id) : "";
          if (publicId) onChange(publicId);
        }}
      >
        {({ open }) => (
          <button
            type="button"
            onClick={() => open()}
            aria-label={value ? `Changer : ${label}` : `Ajouter : ${label}`}
            className={cn(
              "relative flex w-full items-center justify-center overflow-hidden rounded-md bg-panel bg-[#0B0710] text-center text-[14px] text-soft hover:border-[#9486AB]",
              aspect === "wide" ? "aspect-[16/7]" : aspect === "portrait" ? "aspect-[3/4]" : "aspect-square max-h-64",
            )}
          >
            {value ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cloudinaryUrl(value, preview)} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <span className="px-4">
                Cliquer pour envoyer une image
                {hint && <span className="mt-1 block text-[14px]">{hint}</span>}
              </span>
            )}
          </button>
        )}
      </CldUploadWidget>
      {value && (
        <button type="button" onClick={() => onChange(null)} className="self-start text-[14px] text-[#FF8A8E] underline-offset-4 hover:underline focus-visible:underline hover:text-foreground">
          Retirer l’image
        </button>
      )}
    </div>
  );
}
