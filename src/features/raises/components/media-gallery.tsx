"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SmartImage } from "@/components/shared/smart-image";
import { cn } from "@/lib/utils";

export function RaiseMediaGallery({
  images,
  title,
  overlay,
}: {
  images: string[];
  title: string;
  overlay?: React.ReactNode;
}) {
  const [i, setI] = useState(0);
  const go = (d: number) => setI((p) => (p + d + images.length) % images.length);
  return (
    <div>
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-[28px] bg-secondary"
        aria-roledescription="carousel"
        aria-label={`${title} gallery`}
      >
        {images.map((src, idx) => (
          <SmartImage
            key={src}
            src={src}
            alt={`${title} — image ${idx + 1} of ${images.length}`}
            fill
            priority={idx === 0}
            sizes="(max-width:1024px) 100vw, 760px"
            className={cn("transition-opacity duration-500", idx === i ? "opacity-100" : "opacity-0")}
            aria-hidden={idx !== i}
          />
        ))}
        {overlay}
        {images.length > 1 && (
          <>
            <button
              onClick={() => go(-1)}
              aria-label="Previous image"
              className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#141414] shadow"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              onClick={() => go(1)}
              aria-label="Next image"
              className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#141414] shadow"
            >
              <ChevronRight className="size-5" />
            </button>
            <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white tabular backdrop-blur">
              {String(i + 1).padStart(2, "0")}/{String(images.length).padStart(2, "0")}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2">
          {images.map((src, idx) => (
            <button
              key={src}
              onClick={() => setI(idx)}
              aria-label={`Show image ${idx + 1}`}
              aria-current={idx === i}
              className={cn(
                "relative h-16 w-24 cursor-pointer overflow-hidden rounded-xl ring-2 transition",
                idx === i ? "ring-foreground" : "opacity-60 ring-transparent hover:opacity-100",
              )}
            >
              <SmartImage src={src} alt="" fill sizes="96px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
