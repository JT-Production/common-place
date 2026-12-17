import { AuthCallback } from "@/features/auth/auth-forms";
export const metadata = { title: "Signing in", robots: { index: false } };
export default function Page() {
  return <AuthCallback />;
}
