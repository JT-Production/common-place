import { VerifyEmail } from "@/features/auth/auth-forms";
export const metadata = { title: "Verify email" };
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string; next?: string }> }) {
  const { email = "", next } = await searchParams;
  return <VerifyEmail email={email} next={next} />;
}
