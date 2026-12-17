"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  email: z.string().trim().email("Enter a valid email"),
  topic: z.string().min(1, "Choose a topic"),
  message: z.string().trim().min(20, "Tell us a little more (20+ characters)"),
});
type Values = z.infer<typeof schema>;

export function ContactForm() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { topic: "" } });
  const onSubmit = async () => {
    await new Promise((r) => setTimeout(r, 700));
    toast.success("Message sent (simulated)", { description: "In production this would create a support ticket." });
    reset();
  };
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
        <NativeSelect id="topic" {...register("topic")} aria-invalid={!!errors.topic}>
          <option value="">Select…</option>
          <option>General question</option>
          <option>Press</option>
          <option>Partnerships & organisations</option>
          <option>Report a concern</option>
        </NativeSelect>
      </FormField>
      <FormField label="Message" error={errors.message?.message} id="message">
        <Textarea id="message" {...register("message")} aria-invalid={!!errors.message} />
      </FormField>
      <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
        {isSubmitting && <Loader2 className="animate-spin" />} Send message
      </Button>
    </form>
  );
}
