import { SignUpForm } from "@/features/auth/auth-forms";
export const metadata = { title: "Create account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; type?: string }> }) {
  const { next, type } = await searchParams;
  return <SignUpForm next={next} type={type} />;
}
