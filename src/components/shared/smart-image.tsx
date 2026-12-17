"use client";
import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** next/image with a graceful, theme-aware fallback if a remote image fails. */
export function SmartImage({ className, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-sky to-lime-soft text-muted-foreground",
          className,
        )}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="size-6 opacity-50" />
      </div>
    );
  return <Image alt={alt} className={cn("object-cover", className)} onError={() => setFailed(true)} {...props} />;
}
