"use client";
import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** next/image with a graceful, theme-aware fallback if a remote image fails. */
export function SmartImage({ className, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  // No image (e.g. a new organisation without a cover) → the same soft gradient, without the "broken" icon.
  const missing = !props.src;
  if (failed || missing)
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-sky to-lime-soft text-muted-foreground",
          props.fill && "absolute inset-0 size-full",
          className,
        )}
        role="img"
        aria-label={alt}
      >
        {!missing && <ImageOff className="size-6 opacity-50" />}
      </div>
    );
  return <Image alt={alt} className={cn("object-cover", className)} onError={() => setFailed(true)} {...props} />;
}
