"use client";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Receipt, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { blobToDataUrl, prepareImage } from "@/lib/supabase/storage";
import { useProofs } from "@/stores/proof-store";

const MAX_IMAGES = 4;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Creator posts proof of purchase after payout (MVP). Photos of the item and/or receipts, plus a short note.
 * Raises are sample data until Phase 3, so images are shrunk and kept in this browser.
 */
export function ProofForm({ raiseId, onDone }: { raiseId: string; onDone?: () => void }) {
  const submitProof = useProofs((s) => s.submitProof);
  const [images, setImages] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ images?: string; note?: string }>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    const picked = [...files].slice(0, MAX_IMAGES - images.length);
    if (picked.some((f) => !TYPES.includes(f.type))) return toast.error("Use JPG, PNG or WebP images.");
    setBusy(true);
    try {
      const urls = await Promise.all(
        picked.map(async (f) => blobToDataUrl(await prepareImage(f, { max: 1000, square: false }))),
      );
      setImages((cur) => [...cur, ...urls].slice(0, MAX_IMAGES));
      setError((e) => ({ ...e, images: undefined }));
    } catch {
      toast.error("Couldn't read that image. Try another.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = () => {
    const e: typeof error = {};
    if (images.length === 0) e.images = "Add at least one photo or receipt";
    if (note.trim().length < 20) e.note = "Describe what you bought in at least 20 characters";
    setError(e);
    if (Object.keys(e).length) return;
    submitProof(raiseId, { images, note: note.trim() });
    toast.success("Proof posted", {
      description: "Supporters can now see it on your Raise. Commonplace will review it.",
    });
    setImages([]);
    setNote("");
    onDone?.();
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-medium">
          <Receipt className="size-4" /> Photos or receipts
        </p>
        <p className="text-xs text-muted-foreground">
          Show the item you bought and/or the receipt. Up to {MAX_IMAGES}. Hide card numbers and home addresses.
        </p>
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((src, i) => (
            <li key={i} className="relative aspect-square overflow-hidden rounded-xl border bg-secondary">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
              <img src={src} alt={`Proof ${i + 1}`} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => setImages(images.filter((_, j) => j !== i))}
                aria-label={`Remove proof ${i + 1}`}
                className="absolute top-1 right-1 cursor-pointer rounded-full bg-black/60 p-1 text-white"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
          {images.length < MAX_IMAGES && (
            <li>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-xs text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              >
                {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                Add
              </button>
            </li>
          )}
        </ul>
        <input
          ref={fileRef}
          type="file"
          accept={TYPES.join(",")}
          multiple
          className="sr-only"
          aria-label="Proof images"
          onChange={(e) => void add(e.target.files)}
        />
        {error.images && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">
            {error.images}
          </p>
        )}
      </div>
      <FormField id="proof-note" label="What did you buy?" hint={`${note.length}/500`} error={error.note}>
        <Textarea
          id="proof-note"
          value={note}
          maxLength={500}
          aria-invalid={!!error.note}
          onChange={(e) => {
            setNote(e.target.value);
            if (error.note) setError((x) => ({ ...x, note: undefined }));
          }}
          placeholder="e.g. Bought the Canon R50 kit and two batteries from Jumia on 14 Nov. Receipt attached."
        />
      </FormField>
      <div className="flex justify-end">
        <Button type="button" onClick={submit} disabled={busy}>
          Post proof
        </Button>
      </div>
    </div>
  );
}
