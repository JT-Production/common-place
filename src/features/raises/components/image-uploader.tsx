"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { SmartImage } from "@/components/shared/smart-image";
import { Button } from "@/components/ui/button";
import { unsplash } from "@/mocks/media";
import { cn } from "@/lib/utils";

const SAMPLES = [
  "1516035069371-29a1b244cc32",
  "1492691527719-9d1e07e534b4",
  "1513364776144-60967b0f800f",
  "1455390582262-044cdead277a",
].map((id) => unsplash(id));
const MAX = 6;

/**
 * Raise image uploader.
 * - Real-DB mode: pass `upload` (shrinks + uploads to the raise-media bucket and returns the object path) and
 *   `resolve` (path → public URL). Values are Storage paths.
 * - Demo: local files get an object URL preview + simulated progress; samples are offered.
 */
export function ImageUploader({
  value,
  onChange,
  upload,
  resolve = (v) => v,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  upload?: (file: File) => Promise<string>;
  resolve?: (v: string) => string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ name: string; progress: number }[]>([]);
  const [drag, setDrag] = useState(false);
  // Latest value for async upload callbacks (avoids stale closures).
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files)
      .filter((f) => {
        if (!f.type.startsWith("image/")) {
          toast.error(`${f.name} isn't an image`);
          return false;
        }
        if (f.size > 8 * 1024 * 1024) {
          toast.error(`${f.name} is over 8MB`);
          return false;
        }
        return true;
      })
      .slice(0, MAX - value.length);
    if (upload) {
      list.forEach(async (file) => {
        setUploading((u) => [...u, { name: file.name, progress: 35 }]);
        try {
          const path = await upload(file);
          onChange([...valueRef.current, path]);
        } catch (e) {
          toast.error(`Couldn't upload ${file.name}`, { description: (e as Error).message });
        } finally {
          setUploading((u) => u.filter((x) => x.name !== file.name));
        }
      });
      return;
    }
    list.forEach((file) => {
      setUploading((u) => [...u, { name: file.name, progress: 0 }]);
      let p = 0;
      const t = setInterval(() => {
        p += 20 + Math.random() * 25;
        setUploading((u) => u.map((x) => (x.name === file.name ? { ...x, progress: Math.min(100, p) } : x)));
        if (p >= 100) {
          clearInterval(t);
          setUploading((u) => u.filter((x) => x.name !== file.name));
          onChange([...valueRef.current, URL.createObjectURL(file)]);
        }
      }, 250);
    });
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          drag ? "border-foreground bg-secondary" : "border-border",
        )}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary">
          <ImagePlus className="size-5" />
        </span>
        <p className="mt-4 text-sm font-medium">
          Drag images here, or{" "}
          <button type="button" onClick={() => input.current?.click()} className="cursor-pointer underline">
            browse
          </button>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          JPG, PNG or WebP · up to 8MB · {MAX} max · first image is the cover
        </p>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
          aria-label="Upload images"
        />
      </div>

      {uploading.map((u) => (
        <div key={u.name} className="mt-3 flex items-center gap-3 rounded-xl border p-3 text-sm">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{u.name}</span>
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-secondary">
            <div className="h-full bg-chart-2 transition-all" style={{ width: `${u.progress}%` }} />
          </div>
        </div>
      ))}

      {value.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {value.map((src, i) => (
            <li key={src} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary">
              {src.startsWith("blob:") ? (
                <Image src={src} alt={`Upload ${i + 1}`} fill unoptimized className="object-cover" />
              ) : (
                <SmartImage src={resolve(src)} alt={`Image ${i + 1}`} fill sizes="200px" />
              )}
              {i === 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-lime px-2 py-0.5 text-[10px] font-semibold text-lime-foreground">
                  Cover
                </span>
              )}
              <div className="absolute top-2 right-2 flex gap-1">
                {i !== 0 && (
                  <button
                    type="button"
                    onClick={() => onChange([src, ...value.filter((x) => x !== src)])}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#141414]"
                    aria-label="Make cover"
                  >
                    <Star className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((x) => x !== src))}
                  className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#141414]"
                  aria-label="Remove image"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!upload && (
        <div className="mt-5">
          <p className="text-xs text-muted-foreground">No photos handy? Use a sample:</p>
          <div className="mt-2 flex gap-2">
            {SAMPLES.map((s) => (
              <Button
                key={s}
                type="button"
                variant="outline"
                className="relative size-14 overflow-hidden p-0"
                disabled={value.includes(s) || value.length >= MAX}
                onClick={() => onChange([...value, s])}
                aria-label="Add sample image"
              >
                <SmartImage src={s} alt="" fill sizes="56px" />
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
