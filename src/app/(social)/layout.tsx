import { AppShell } from "@/components/layouts/app-shell";

/** Social product pages: browsable signed out, richer when signed in (Product Direction §8). */
export default function SocialLayout({ children }: { children: React.ReactNode }) {
  return <AppShell variant="social">{children}</AppShell>;
}
