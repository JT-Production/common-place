import { z } from "zod";
import { TODAY } from "@/lib/formatters";

const TODAY_ISO = TODAY.toISOString().slice(0, 10);

/** Validation for each step of Create a Raise. Steps validate only their own fields. */
export const basicsSchema = z.object({
  categorySlug: z.string().min(1, "Choose a category"),
  title: z.string().trim().min(10, "Use at least 10 characters").max(80, "Keep it under 80 characters"),
  excerpt: z.string().trim().min(20, "Add a short summary (20+ characters)").max(160, "Keep it under 160 characters"),
  location: z.string().trim().min(2, "Where are you based?"),
});

export const fundingSchema = z
  .object({
    /** USD only at launch (docs/decisions.md). */
    currency: z.enum(["USD"]),
    goal: z.coerce
      .number({ message: "Enter a number" })
      .min(100, "Minimum target is 100")
      .max(10_000_000, "That's above the limit"),
    fundingModel: z.enum(["fixed", "flexible"]),
    flexibleOutcome: z.string().optional(),
    deadline: z.string().min(1, "Pick an end date"),
  })
  .refine((v) => v.fundingModel === "fixed" || (v.flexibleOutcome ?? "").trim().length >= 20, {
    path: ["flexibleOutcome"],
    message: "Explain what a partial amount still achieves (20+ characters)",
  })
  .refine((v) => !v.deadline || v.deadline > TODAY_ISO, {
    path: ["deadline"],
    message: "The deadline must be in the future",
  });

export const storySchema = z.object({
  story: z.string().trim().min(120, "Tell supporters a bit more (120+ characters)"),
});

export const breakdownSchema = z.object({
  breakdown: z
    .array(
      z.object({
        label: z.string().trim().min(2, "Describe this item"),
        amount: z.coerce.number().min(1, "Enter an amount"),
        spec: z.string().optional(),
      }),
    )
    .min(1, "Add at least one item"),
});

/** WDP §4.2 / §6.4 — the exact need, accepted substitutions and supporting evidence, confirmed at approval. */
export const needSchema = z.object({
  needSummary: z.string().trim().min(20, "Describe exactly what's needed (20+ characters)"),
  substitutions: z.string().optional(),
  evidence: z
    .array(
      z.object({
        name: z.string(),
        kind: z.enum(["image", "document", "quote"]),
        /** Private Storage path once uploaded (real-DB mode). */
        path: z.string().optional(),
      }),
    )
    .min(1, "Add at least one piece of evidence"),
});

export type RaiseDraft = z.infer<typeof basicsSchema> &
  z.infer<typeof fundingSchema> &
  z.infer<typeof storySchema> &
  z.infer<typeof breakdownSchema> &
  z.infer<typeof needSchema> & {
    images: string[];
    agreeGuidelines: boolean;
  };
