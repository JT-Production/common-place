import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { DemoBanner } from "@/components/shared/demo-banner";
import { OnboardingFlow } from "@/features/onboarding/onboarding-flow";

export const metadata = { title: "Welcome" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="min-h-dvh bg-hero">
      <header className="flex items-center justify-between px-5 py-5 sm:px-10">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="px-5 pt-6 pb-16 sm:px-10">
        <OnboardingFlow next={next} />
        <DemoBanner className="mx-auto mt-12 max-w-2xl">
          Your profile is saved in this browser only (demo). In production it would be stored in your account.
        </DemoBanner>
      </main>
    </div>
  );
}
