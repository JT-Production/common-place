"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { myContributions } from "@/mocks/contributions";
import { getRaiseById } from "@/mocks/raises";
import { formatMoney } from "@/lib/formatters";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { openTicket, TICKET_CATEGORIES, type TicketCategory } from "@/lib/backend/admin";

const ticketSchema = z.object({
  category: z.string().min(1, "Choose a category"),
  subject: z.string().trim().min(5, "Add a subject").max(120, "Keep the subject under 120 characters"),
  message: z.string().trim().min(20, "Describe the issue (20+ characters)").max(4000, "Keep it under 4,000 characters"),
});
const disputeSchema = z.object({
  contribution: z.string().min(1, "Choose a contribution"),
  reason: z.string().min(1, "Choose a reason"),
  details: z.string().trim().min(30, "Please give more detail (30+ characters)"),
});

export function TicketForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof ticketSchema>>({ resolver: zodResolver(ticketSchema), defaultValues: { category: "" } });
  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (v) => {
        if (BACKEND) {
          try {
            const id = await openTicket(getSupabase()!, v.category as TicketCategory, v.subject, v.message);
            toast.success("Ticket sent", { description: "We'll reply here and notify you." });
            router.push(`/support/${id}`);
          } catch (e) {
            toast.error((e as Error).message);
          }
          return;
        }
        await new Promise((r) => setTimeout(r, 700));
        toast.success("Ticket created (simulated)", { description: "Reference T-5014" });
        router.push("/support");
      })}
      className="space-y-4 rounded-[28px] border bg-card p-5 sm:p-8"
    >
      <FormField id="t-cat" label="Category" error={errors.category?.message}>
        <NativeSelect id="t-cat" aria-invalid={!!errors.category} {...register("category")}>
          <option value="">Select…</option>
          {TICKET_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField id="t-sub" label="Subject" error={errors.subject?.message}>
        <Input id="t-sub" aria-invalid={!!errors.subject} {...register("subject")} />
      </FormField>
      <FormField id="t-msg" label="How can we help?" error={errors.message?.message}>
        <Textarea id="t-msg" className="min-h-40" aria-invalid={!!errors.message} {...register("message")} />
      </FormField>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />} Submit ticket
      </Button>
    </form>
  );
}

export function DisputeForm() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof disputeSchema>>({
    resolver: zodResolver(disputeSchema),
    defaultValues: { contribution: params.get("contribution") ?? "", reason: "" },
  });
  return (
    <form
      noValidate
      onSubmit={handleSubmit(async () => {
        await new Promise((r) => setTimeout(r, 700));
        toast.success("Dispute submitted (simulated)", { description: "Reference D-211" });
        router.push("/support");
      })}
      className="space-y-4 rounded-[28px] border bg-card p-5 sm:p-8"
    >
      <FormField id="d-c" label="Contribution" error={errors.contribution?.message}>
        <NativeSelect id="d-c" aria-invalid={!!errors.contribution} {...register("contribution")}>
          <option value="">Select…</option>
          {myContributions.map((c) => (
            <option key={c.id} value={c.id}>
              {formatMoney(c.amount, c.currency)} · {getRaiseById(c.raiseId)?.title}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField id="d-r" label="Reason" error={errors.reason?.message}>
        <NativeSelect id="d-r" aria-invalid={!!errors.reason} {...register("reason")}>
          <option value="">Select…</option>
          <option>Charged twice</option>
          <option>Charged wrong amount</option>
          <option>Didn&apos;t authorise this payment</option>
          <option>Raise appears fraudulent</option>
          <option>Raise cancelled or unsuccessful</option>
        </NativeSelect>
      </FormField>
      <FormField id="d-d" label="Details" error={errors.details?.message}>
        <Textarea id="d-d" className="min-h-36" aria-invalid={!!errors.details} {...register("details")} />
      </FormField>
      <p className="rounded-2xl bg-info-soft p-4 text-xs text-info">
        Dispute outcomes depend on the refund policy, which is still being decided. You&apos;ll see the status in
        Support.
      </p>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />} Submit dispute
      </Button>
    </form>
  );
}
