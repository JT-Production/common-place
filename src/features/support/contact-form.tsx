"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { getSupabase } from "@/lib/supabase/client";
import { CONTACT_TOPICS, sendContactMessage, type ContactTopic } from "@/lib/backend/verification";
import { useSession } from "@/stores/session-store";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid email").max(254),
  topic: z.enum(CONTACT_TOPICS.map((t) => t.value) as [ContactTopic, ...ContactTopic[]], {
    message: "Choose a topic",
  }),
  message: z
    .string()
    .trim()
    .min(20, "Tell us a little more (20+ characters)")
    .max(4000, "Keep it under 4,000 characters"),
  // Honeypot: real people never see or fill this.
  website: z.string().max(0).optional(),
});
type Values = z.infer<typeof schema>;

/** Public contact form. Real mode: stored in Supabase and shown to admins under Support → Contact form. */
export function ContactForm() {
  const user = useSession((s) => s.user);
  const [sent, setSent] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? "", email: user?.email ?? "", topic: undefined, website: "" },
  });
  const onSubmit = async (v: Values) => {
    const sb = getSupabase();
    if (!sb) {
      await new Promise((r) => setTimeout(r, 700));
      toast.success("Message sent (simulated)");
      reset();
      return;
    }
    try {
      const ref = await sendContactMessage(sb, { name: v.name, email: v.email, topic: v.topic, message: v.message });
      setSent(`C-${ref}`);
      reset({ name: v.name, email: v.email, topic: undefined, message: "", website: "" });
    } catch (e) {
      setError("root", { message: e instanceof Error ? e.message : String(e) });
    }
  };

  if (sent)
    return (
      <div className="space-y-3 rounded-[28px] border bg-card p-6 text-center sm:p-8" role="status">
        <CheckCircle2 className="mx-auto size-8 text-success" />
        <h2 className="text-xl font-semibold">Thanks — we&apos;ve got your message</h2>
        <p className="text-sm text-muted-foreground">
          Your reference is <span className="font-mono font-medium text-foreground">{sent}</span>. We reply by email,
          usually within 2 working days.
        </p>
        <Button variant="outline" onClick={() => setSent(null)}>
          Send another
        </Button>
      </div>
    );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-[28px] border bg-card p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" error={errors.name?.message} id="name">
          <Input id="name" {...register("name")} aria-invalid={!!errors.name} autoComplete="name" />
        </FormField>
        <FormField label="Email" error={errors.email?.message} id="email">
          <Input id="email" type="email" {...register("email")} aria-invalid={!!errors.email} autoComplete="email" />
        </FormField>
      </div>
      <FormField label="Topic" error={errors.topic?.message} id="topic">
        <NativeSelect id="topic" defaultValue="" {...register("topic")} aria-invalid={!!errors.topic}>
          <option value="" disabled>
            Select…
          </option>
          {CONTACT_TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField label="Message" error={errors.message?.message} id="message">
        <Textarea id="message" className="min-h-36" {...register("message")} aria-invalid={!!errors.message} />
      </FormField>
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
        {isSubmitting && <Loader2 className="animate-spin" />} Send message
      </Button>
      {user && (
        <p className="text-xs text-muted-foreground">
          Need help with your account, a Raise or an application? A{" "}
          <Link href="/support" className="underline">
            support ticket
          </Link>{" "}
          keeps the conversation in one place.
        </p>
      )}
    </form>
  );
}
