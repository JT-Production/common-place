import { z } from "zod";
export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
export const signUpSchema = z
  .object({
    accountType: z.enum(["individual", "institution"]),
    orgName: z.string().optional(),
    orgKind: z.enum(["company", "ngo", "foundation", "university", "government", "research", "other"]).optional(),
    name: z.string().trim().min(2, "Enter your full name"),
    email: z.string().trim().email("Enter a valid email"),
    password: z.string().min(8, "Use at least 8 characters").regex(/[0-9]/, "Include at least one number"),
    terms: z.literal(true, { message: "You need to accept the terms" }),
  })
  .refine((v) => v.accountType === "individual" || (v.orgName ?? "").trim().length >= 2, {
    path: ["orgName"],
    message: "Enter your organisation's name",
  });
export const emailSchema = z.object({ email: z.string().trim().email("Enter a valid email") });
export const resetSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").regex(/[0-9]/, "Include at least one number"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });
