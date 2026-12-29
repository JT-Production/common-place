"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { RaiseWithCreator } from "@/services/types";
import { BACKEND } from "@/config/backend";
import { getSupabase } from "@/lib/supabase/client";
import { raiseErrorMessage, updateLiveRaiseText } from "@/lib/backend/raises";

const schema = z.object({
  title: z.string().trim().min(10, "Use at least 10 characters").max(80),
  excerpt: z.string().trim().min(20, "Add a short summary").max(160),
  story: z.string().trim().min(120, "Tell supporters a bit more (120+ characters)"),
  goal: z.number({ message: "Enter a number" }).min(100, "Minimum target is 100"),
});
type Values = z.infer<typeof schema>;

export function EditRaiseForm({ raise }: { raise: RaiseWithCreator }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: raise.title, excerpt: raise.excerpt, story: raise.story.join("\n\n"), goal: raise.goal },
  });
  // Real data: the target is read-only after review, so the re-review warning only applies to the demo.
  const goalChanged = !BACKEND && watch("goal") !== raise.goal;

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (isDirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [isDirty]);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/my-raises/${raise.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back
      </Link>
      <PageHeader className="mt-4" title="Edit Raise" description={raise.title} />
      <form
        noValidate
        className="mt-8 space-y-5 rounded-[28px] border bg-card p-5 sm:p-8"
        onSubmit={handleSubmit(async (v) => {
          if (BACKEND) {
            try {
              await updateLiveRaiseText(getSupabase()!, raise.id, v.excerpt.trim(), v.story.trim());
              toast.success("Changes saved");
              router.push(`/my-raises/${raise.id}`);
              router.refresh();
            } catch (e) {
              toast.error("Couldn't save your changes", { description: raiseErrorMessage(e) });
            }
            return;
          }
          await new Promise((r) => setTimeout(r, 700));
          toast.success(goalChanged ? "Changes submitted for re-review (simulated)" : "Changes saved (simulated)");
          router.push(`/my-raises/${raise.id}`);
        })}
      >
        <FormField id="title" label="Title" error={errors.title?.message}>
          <Input id="title" aria-invalid={!!errors.title} readOnly={BACKEND} {...register("title")} />
        </FormField>
        <FormField id="excerpt" label="Summary" error={errors.excerpt?.message}>
          <Textarea id="excerpt" className="min-h-20" aria-invalid={!!errors.excerpt} {...register("excerpt")} />
        </FormField>
        <FormField id="story" label="Story" error={errors.story?.message}>
          <Textarea id="story" className="min-h-60 leading-7" aria-invalid={!!errors.story} {...register("story")} />
        </FormField>
        <FormField id="goal" label={`Funding target (${raise.currency})`} error={errors.goal?.message}>
          <Input
            id="goal"
            type="number"
            className="tabular"
            aria-invalid={!!errors.goal}
            readOnly={BACKEND}
            {...register("goal", { valueAsNumber: true })}
          />
        </FormField>
        {BACKEND && (
          <p className="text-xs text-muted-foreground">
            The title, target, deadline and need were approved at review, so only the summary and story can change now.
            Need a bigger change?{" "}
            <Link href="/support/new" className="underline">
              Contact support
            </Link>
            .
          </p>
        )}
        {goalChanged && (
          <p className="flex gap-2 rounded-2xl bg-warning-soft p-4 text-sm text-warning">
            <AlertTriangle className="size-4 shrink-0" /> Changing the target of a live Raise sends it back for review.
            Supporters will see a note.
          </p>
        )}
        <div className="flex flex-col-reverse justify-between gap-2 border-t pt-6 sm:flex-row">
          {BACKEND ? (
            <span />
          ) : (
            <ConfirmDialog
              destructive
              title="Close this Raise?"
              description="It will stop accepting contributions. This can't be undone in the demo."
              confirmLabel="Close Raise"
              trigger={
                <Button type="button" variant="ghost" className="text-destructive">
                  Close Raise
                </Button>
              }
              onConfirm={() => {
                toast("Raise closed (simulated)");
                router.push("/my-raises");
              }}
            />
          )}
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href={`/my-raises/${raise.id}`}>Cancel</Link>
            </Button>
            <Button type="submit" disabled={!isDirty || isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />} Save changes
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
