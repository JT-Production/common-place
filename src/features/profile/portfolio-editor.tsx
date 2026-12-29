"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FormField } from "@/components/shared/form-field";
import { SmartImage } from "@/components/shared/smart-image";
import { getSupabase } from "@/lib/supabase/client";
import { blobToDataUrl, prepareImage } from "@/lib/supabase/storage";
import { uploadPostImage } from "@/lib/backend/social";
import { useSession } from "@/stores/session-store";
import { profileForUser } from "@/lib/people";
import { cn } from "@/lib/utils";
import type { PortfolioItem, PortfolioKind } from "@/types";

export const MAX_PORTFOLIO = 12;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const portfolioKinds: { value: PortfolioKind; label: string }[] = [
  { value: "project", label: "Project" },
  { value: "image", label: "Photography / image" },
  { value: "video", label: "Video / film" },
  { value: "design", label: "Design" },
  { value: "writing", label: "Writing" },
  { value: "product", label: "Product" },
];

type Draft = {
  id?: string;
  title: string;
  kind: PortfolioKind;
  year: string;
  description: string;
  link: string;
  cover: string;
  featured: boolean;
};
const emptyDraft = (): Draft => ({
  title: "",
  kind: "project",
  year: String(new Date().getFullYear()),
  description: "",
  link: "",
  cover: "",
  featured: false,
});
const toDraft = (w: PortfolioItem): Draft => ({
  id: w.id,
  title: w.title,
  kind: w.kind,
  year: String(w.year),
  description: w.description,
  link: w.link ?? "",
  cover: w.cover,
  featured: !!w.featured,
});

const newWorkId = () => `w-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function normaliseUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * "Your work" on Edit profile. Changes save straight away (separately from the main "Save profile"
 * button) so an added piece of work is never lost. Stored in `profiles.details.portfolio`.
 */
export function PortfolioEditor() {
  const user = useSession((s) => s.user)!;
  const updateProfile = useSession((s) => s.updateProfile);
  // Same source as the public profile (seeded demo creators included).
  const items = profileForUser(user).portfolio ?? [];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [busy, setBusy] = useState<"upload" | "save" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  // Arriving from "Add work" on the profile (/profile/edit#work): the page renders after sign-in loads,
  // so the browser's own hash jump has already happened. Scroll here once mounted.
  useEffect(() => {
    if (window.location.hash === "#work") sectionRef.current?.scrollIntoView({ block: "start" });
  }, []);

  const persist = async (next: PortfolioItem[], success: string) => {
    const error = await updateProfile({ profile: { portfolio: next } });
    if (error) {
      toast.error("Couldn't save your work", { description: error });
      return false;
    }
    toast.success(success);
    return true;
  };

  const onPickCover = async (file: File | undefined) => {
    if (!file || !draft) return;
    if (!IMAGE_TYPES.includes(file.type)) return toast.error("Use a JPG, PNG, WebP or GIF image.");
    if (file.size > 15 * 1024 * 1024) return toast.error("That image is over 15MB. Try a smaller one.");
    setBusy("upload");
    try {
      let url: string;
      if (user.authSource === "supabase") {
        const sb = getSupabase();
        if (!sb) throw new Error("Not connected to the server.");
        url = await uploadPostImage(sb, user.id, file);
      } else {
        // Demo accounts keep a small copy in this browser.
        url = await blobToDataUrl(await prepareImage(file, { max: 900, square: false }));
      }
      setDraft((d) => (d ? { ...d, cover: url } : d));
    } catch (e) {
      toast.error("Upload failed", { description: (e as Error).message });
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    if (!draft) return;
    const e: typeof errors = {};
    const title = draft.title.trim();
    const year = Number(draft.year);
    const link = normaliseUrl(draft.link);
    const thisYear = new Date().getFullYear();
    if (title.length < 2) e.title = "Give it a title";
    else if (title.length > 80) e.title = "80 characters max";
    if (!Number.isInteger(year) || year < 1950 || year > thisYear + 1)
      e.year = `Enter a year between 1950 and ${thisYear + 1}`;
    if (draft.description.length > 300) e.description = "300 characters max";
    if (link === null) e.link = "Enter a full link, e.g. https://behance.net/you/project";
    setErrors(e);
    if (Object.keys(e).length) return;

    const item: PortfolioItem = {
      id: draft.id ?? newWorkId(),
      title,
      kind: draft.kind,
      year,
      description: draft.description.trim(),
      cover: draft.cover,
      featured: draft.featured,
      ...(link ? { link } : {}),
      createdAt: (draft.id && items.find((w) => w.id === draft.id)?.createdAt) || new Date().toISOString(),
    };
    const next = draft.id ? items.map((w) => (w.id === draft.id ? item : w)) : [item, ...items];
    setBusy("save");
    const ok = await persist(next, draft.id ? "Work updated" : "Work added to your profile");
    setBusy(null);
    if (ok) setDraft(null);
  };

  /** Update one field and clear its error message. */
  const edit = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  };

  const open = (d: Draft) => {
    setErrors({});
    setDraft(d);
  };

  return (
    <section ref={sectionRef} id="work" className="scroll-mt-24 rounded-[28px] border bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-sans text-base font-semibold tracking-normal">Your work</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Projects, photos, films, designs or writing you want people to see first. Shown on the Work tab of your
            profile. Changes save straight away.
          </p>
        </div>
        <Button
          type="button"
          variant="lime"
          onClick={() => open(emptyDraft())}
          disabled={items.length >= MAX_PORTFOLIO}
        >
          <Plus /> Add work
        </Button>
      </div>

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => open(emptyDraft())}
          className="mt-4 flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <ImagePlus className="size-6" />
          <span className="font-medium text-foreground">Add your first piece of work</span>
          <span>A cover image, a title and a line about it is enough.</span>
        </button>
      ) : (
        <ul className="mt-4 divide-y rounded-2xl border">
          {items.map((w) => (
            <li key={w.id} className="flex items-center gap-3 p-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-sky to-lime-soft">
                {w.cover && <SmartImage src={w.cover} alt="" fill sizes="56px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{w.title}</p>
                <p className="truncate text-xs text-muted-foreground capitalize">
                  {w.kind} · {w.year}
                  {w.featured && " · Featured"}
                </p>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={w.featured ? `Unfeature ${w.title}` : `Feature ${w.title}`}
                aria-pressed={!!w.featured}
                onClick={() =>
                  void persist(
                    items.map((x) => (x.id === w.id ? { ...x, featured: !x.featured } : x)),
                    w.featured ? "Removed from featured" : "Featured on your profile",
                  )
                }
              >
                <Star className={cn(w.featured && "fill-current text-amber-500")} />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`Edit ${w.title}`}
                onClick={() => open(toDraft(w))}
              >
                <Pencil />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove ${w.title}`}
                onClick={() => {
                  if (window.confirm(`Remove "${w.title}" from your profile?`))
                    void persist(
                      items.filter((x) => x.id !== w.id),
                      "Work removed",
                    );
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {items.length >= MAX_PORTFOLIO && (
        <p className="mt-2 text-xs text-muted-foreground">
          You can show up to {MAX_PORTFOLIO} pieces. Remove one to add another.
        </p>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => !o && busy === null && setDraft(null)}>
        {draft && (
          <DialogContent
            title={draft.id ? "Edit work" : "Add work"}
            description="Shown on the Work tab of your profile."
            className="sm:max-w-lg"
          >
            <div className="space-y-4">
              <div>
                <span className="text-sm font-medium">Cover image</span>
                <div className="relative mt-1.5 aspect-[4/3] overflow-hidden rounded-2xl border bg-gradient-to-br from-sky to-lime-soft">
                  {draft.cover && (
                    <SmartImage src={draft.cover} alt="Cover preview" fill sizes="480px" className="object-cover" />
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex gap-2 p-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => fileRef.current?.click()}
                      disabled={busy !== null}
                    >
                      {busy === "upload" ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                      {draft.cover ? "Change image" : "Upload image"}
                    </Button>
                    {draft.cover && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => edit("cover", "")}
                        disabled={busy !== null}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  className="sr-only"
                  aria-label="Cover image file"
                  onChange={(e) => void onPickCover(e.target.files?.[0])}
                />
              </div>
              <FormField id="w-title" label="Title" error={errors.title}>
                <Input
                  id="w-title"
                  value={draft.title}
                  aria-invalid={!!errors.title}
                  onChange={(e) => edit("title", e.target.value)}
                  placeholder="e.g. Lagos at Night — photo series"
                />
              </FormField>
              <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
                <FormField id="w-kind" label="Type" className="min-w-0">
                  <select
                    id="w-kind"
                    value={draft.kind}
                    onChange={(e) => edit("kind", e.target.value as PortfolioKind)}
                    className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                  >
                    {portfolioKinds.map((k) => (
                      <option key={k.value} value={k.value}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField id="w-year" label="Year" error={errors.year}>
                  <Input
                    id="w-year"
                    inputMode="numeric"
                    value={draft.year}
                    aria-invalid={!!errors.year}
                    onChange={(e) => edit("year", e.target.value.replace(/\D/g, "").slice(0, 4))}
                  />
                </FormField>
              </div>
              <FormField
                id="w-desc"
                label="Description"
                optional
                hint={`${draft.description.length}/300`}
                error={errors.description}
              >
                <Textarea
                  id="w-desc"
                  value={draft.description}
                  aria-invalid={!!errors.description}
                  onChange={(e) => edit("description", e.target.value)}
                  placeholder="What it is, your role, and anything notable."
                />
              </FormField>
              <FormField id="w-link" label="Link" optional error={errors.link} hint="Behance, YouTube, a website…">
                <Input
                  id="w-link"
                  value={draft.link}
                  aria-invalid={!!errors.link}
                  onChange={(e) => edit("link", e.target.value)}
                  placeholder="https://"
                />
              </FormField>
              <label htmlFor="w-featured" className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  <span className="block text-sm font-medium">Feature this</span>
                  <span className="block text-xs text-muted-foreground">Featured work is shown first.</span>
                </span>
                <Switch id="w-featured" checked={draft.featured} onCheckedChange={(v) => edit("featured", v)} />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setDraft(null)} disabled={busy !== null}>
                  Cancel
                </Button>
                <Button type="button" onClick={() => void save()} disabled={busy !== null}>
                  {busy === "save" && <Loader2 className="animate-spin" />}
                  {draft.id ? "Save changes" : "Add to profile"}
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
