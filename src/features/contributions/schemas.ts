import { z } from "zod";

export const detailsSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  email: z.string().trim().email("Enter a valid email for your receipt"),
  anonymous: z.boolean(),
  hideAmount: z.boolean(),
  message: z.string().max(280, "Keep it under 280 characters").optional(),
});
export type ContributorDetails = z.infer<typeof detailsSchema>;

/** Demo-only card fields. Values are validated for shape and then discarded — never stored. */
export const cardSchema = z.object({
  number: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{16}$/, "Enter a 16-digit card number")),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Use MM/YY"),
  cvc: z.string().regex(/^\d{3,4}$/, "3–4 digits"),
});
