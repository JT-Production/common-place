"use client";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, ExternalLink, Loader2, Plus, PlugZap, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { AvatarUploadButton } from "@/components/shared/avatar-upload";
import { Switch } from "@/components/ui/switch";
import { FormField } from "@/components/shared/form-field";
import { SmartImage } from "@/components/shared/smart-image";
import { useSession } from "@/stores/session-store";
import { categories } from "@/mocks/categories";
import { profileForUser, socialLabels } from "@/lib/people";
import { PortfolioEditor } from "./portfolio-editor";
import type { Creator, SocialLink, SocialPlatform } from "@/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  username: z
    .string()
    .trim()
    .min(3, "At least 3 characters")
    .max(24, "24 characters max")
    .regex(/^[a-z0-9._]+$/, "Lowercase letters, numbers, dots and underscores"),
  headline: z.string().trim().max(60, "Keep it under 60 characters").optional(),
  location: z.string().trim().optional(),
  bio: z.string().max(280, "Keep it under 280 characters").optional(),
});
type Values = z.infer<typeof schema>;
type Privacy = NonNullable<Creator["privacy"]>;

const platforms = Object.keys(socialLabels) as SocialPlatform[];
const privacyOptions: { key: keyof Privacy; label: string; hint: string; fallback: boolean }[] = [
  {
    key: "showFundingSummary",
    label: "Show funding summary",
    hint: "Raises funded, supporters and totals from completed payments.",
    fallback: true,
  },
  {
    key: "showSupported",
    label: "Show Raises I've supported",
    hint: "Amounts are never shown on your profile.",
    fallback: true,
  },
  {
    key: "onLeaderboard",
    label: "Appear on supporter leaderboards",
    hint: "Leaderboards rank breadth and participation, not amount.",
    fallback: true,
  },
  {
    key: "showContributionTotal",
    label: "Show my total contributed",
    hint: "Off by default. Only you see it otherwise.",
    fallback: false,
  },
];

/** Profile editing (PD §2, WDP §5.2). Saved to the simulated session in this browser. */
export function ProfileEdit() {
  const user = useSession((s) => s.user)!;
  const updateProfile = useSession((s) => s.updateProfile);
  const creator = profileForUser(user);
  const [skills, setSkills] = useState<string[]>(creator.skills ?? []);
  const [skillDraft, setSkillDraft] = useState("");
  const [socials, setSocials] = useState<SocialLink[]>(creator.socials ?? []);
  const [cats, setCats] = useState<string[]>(creator.categories);
  const [privacy, setPrivacy] = useState<Privacy>(creator.privacy ?? {});
  const [newLink, setNewLink] = useState<{ platform: SocialPlatform; url: string }>({ platform: "instagram", url: "" });
  const {
    register,
    setError,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name,
      username: user.username,
      headline: creator.headline,
      location: creator.location,
      bio: creator.bio,
    },
  });
  const bio = watch("bio") ?? "";

  const addSkill = () => {
    const s = skillDraft.trim();
    if (s && !skills.includes(s) && skills.length < 12) setSkills([...skills, s]);
    setSkillDraft("");
  };
  const addLink = () => {
    try {
      const url = new URL(newLink.url.startsWith("http") ? newLink.url : `https://${newLink.url}`);
      setSocials([...socials, { platform: newLink.platform, url: url.toString() }]);
      setNewLink({ ...newLink, url: "" });
    } catch {
      toast.error("Enter a full link, e.g. https://instagram.com/you");
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (v) => {
        const error = await updateProfile({
          name: v.name,
          username: v.username,
          profile: {
            headline: v.headline,
            location: v.location,
            bio: v.bio,
            skills,
            socials,
            categories: cats,
            privacy,
          },
        });
        if (error) {
          if (/username/i.test(error)) setError("username", { message: error });
          return;
        }
        toast.success("Profile updated", {
          description: user.authSource === "supabase" ? "Saved to your account." : "Saved in this browser (simulated).",
        });
      })}
      className="mx-auto max-w-4xl space-y-6"
    >
      <PageHeader
        title="Edit profile"
        description="Your profile is public by default. Privacy controls are below."
        actions={
          <Button asChild variant="outline" type="button">
            <Link href="/profile">
              <ExternalLink /> View profile
            </Link>
          </Button>
        }
      />

      <section className="overflow-hidden rounded-[28px] border bg-card">
        <div className="relative h-36 bg-gradient-to-br from-sky to-lime-soft">
          {creator.cover && <SmartImage src={creator.cover} alt="" fill sizes="900px" />}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="absolute top-4 right-4"
            onClick={() => toast("Cover photos are coming soon")}
          >
            <Camera /> Change cover
          </Button>
        </div>
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-10 flex items-end gap-4">
            <Avatar src={user.avatar || undefined} name={user.name} className="size-24 ring-4 ring-card" />
            <AvatarUploadButton />
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <FormField id="name" label="Display name" error={errors.name?.message}>
              <Input id="name" aria-invalid={!!errors.name} {...register("name")} />
            </FormField>
            <FormField
              id="username"
              label="Username"
              error={errors.username?.message}
              hint={`commonplace.example/u/${watch("username")}`}
            >
              <Input id="username" aria-invalid={!!errors.username} {...register("username")} />
            </FormField>
            <FormField id="headline" label="Headline" optional error={errors.headline?.message}>
              <Input id="headline" placeholder="e.g. Photographer & visual storyteller" {...register("headline")} />
            </FormField>
            <FormField id="location" label="Location" optional>
              <Input id="location" {...register("location")} />
            </FormField>
            <FormField
              id="bio"
              label="Bio"
              hint={`${bio.length}/280`}
              error={errors.bio?.message}
              className="sm:col-span-2"
            >
              <Textarea id="bio" aria-invalid={!!errors.bio} {...register("bio")} />
            </FormField>
          </div>
        </div>
      </section>

      <PortfolioEditor />

      <section className="rounded-[28px] border bg-card p-5 sm:p-8">
        <h2 className="font-sans text-base font-semibold tracking-normal">Skills & interests</h2>
        <p className="mt-1 text-sm text-muted-foreground">Helps people and organisations find you in Discover.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {skills.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pr-1.5 pl-3 text-xs font-medium"
            >
              {s}
              <button
                type="button"
                onClick={() => setSkills(skills.filter((x) => x !== s))}
                aria-label={`Remove ${s}`}
                className="cursor-pointer rounded-full p-0.5 hover:bg-accent"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="mt-3 flex max-w-md gap-2">
          <Input
            value={skillDraft}
            onChange={(e) => setSkillDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSkill();
              }
            }}
            placeholder="Add a skill, e.g. Cinematography"
            aria-label="New skill"
          />
          <Button type="button" variant="outline" onClick={addSkill}>
            Add
          </Button>
        </div>
        <fieldset className="mt-6">
          <legend className="text-sm font-medium">Categories</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((c) => (
              <label key={c.id} className="cursor-pointer">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={cats.includes(c.slug)}
                  onChange={(e) => setCats(e.target.checked ? [...cats, c.slug] : cats.filter((x) => x !== c.slug))}
                />
                <span className="inline-flex rounded-full border px-3 py-1.5 text-xs font-medium transition-colors peer-checked:border-transparent peer-checked:bg-lime peer-checked:text-lime-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  {c.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="rounded-[28px] border bg-card p-5 sm:p-8">
        <h2 className="font-sans text-base font-semibold tracking-normal">Social links</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Added links are shown as unverified. Connecting an account (OAuth) is planned for a later phase — the button
          below simulates it.
        </p>
        <ul className="mt-4 divide-y rounded-2xl border">
          {socials.length === 0 && <li className="p-4 text-sm text-muted-foreground">No links yet.</li>}
          {socials.map((l, i) => (
            <li key={`${l.url}-${i}`} className="flex flex-wrap items-center gap-3 p-3">
              <span className="w-24 text-sm font-medium">{socialLabels[l.platform]}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{l.handle ?? l.url}</span>
              {l.authenticated ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                  <PlugZap className="size-3.5" /> Connected
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSocials(socials.map((x, j) => (j === i ? { ...x, authenticated: true } : x)));
                    toast("Account connected (simulated OAuth)");
                  }}
                >
                  Connect
                </Button>
              )}
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove ${socialLabels[l.platform]} link`}
                onClick={() => setSocials(socials.filter((_, j) => j !== i))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <select
            value={newLink.platform}
            onChange={(e) => setNewLink({ ...newLink, platform: e.target.value as SocialPlatform })}
            aria-label="Platform"
            className="h-10 rounded-xl border bg-background px-3 text-sm"
          >
            {platforms.map((p) => (
              <option key={p} value={p}>
                {socialLabels[p]}
              </option>
            ))}
          </select>
          <Input
            value={newLink.url}
            onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
            placeholder="https://"
            aria-label="Link URL"
            className="flex-1"
          />
          <Button type="button" variant="outline" onClick={addLink} disabled={!newLink.url.trim()}>
            <Plus /> Add link
          </Button>
        </div>
      </section>

      <section className="rounded-[28px] border bg-card p-5 sm:p-8">
        <h2 className="font-sans text-base font-semibold tracking-normal">Privacy</h2>
        <ul className="mt-4 divide-y">
          {privacyOptions.map((o) => {
            const checked = privacy[o.key] ?? o.fallback;
            return (
              <li key={o.key} className="flex items-center justify-between gap-4 py-3">
                <label htmlFor={`pv-${o.key}`} className="cursor-pointer">
                  <span className="block text-sm font-medium">{o.label}</span>
                  <span className="block text-xs text-muted-foreground">{o.hint}</span>
                </label>
                <Switch
                  id={`pv-${o.key}`}
                  checked={checked}
                  onCheckedChange={(v) => setPrivacy({ ...privacy, [o.key]: v })}
                />
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          You can also contribute anonymously or hide the amount on each contribution at checkout.
        </p>
      </section>

      <div className="sticky bottom-24 z-10 flex justify-end lg:bottom-6">
        <Button type="submit" size="lg" pill disabled={isSubmitting} className="shadow-lg">
          {isSubmitting && <Loader2 className="animate-spin" />} Save profile
        </Button>
      </div>
    </form>
  );
}
