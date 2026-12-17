import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SmartImage } from "@/components/shared/smart-image";
import { DemoBanner } from "@/components/shared/demo-banner";
import { unsplash } from "@/mocks/media";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { DEMO_MODE } from "@/config/demo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>
        <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</main>
        {DEMO_MODE && (
          <DemoBanner className="mx-auto w-full max-w-[400px]">
            {isSupabaseConfigured()
              ? "Individual accounts are real: you'll get a confirmation email. Institution and admin accounts are demos that live only in this browser."
              : "Demo authentication — any email and password works. Accounts exist only in this browser; nothing is sent anywhere."}
          </DemoBanner>
        )}
      </div>
      <div className="relative hidden overflow-hidden p-3 lg:block">
        <div className="relative h-full overflow-hidden rounded-[32px]">
          <SmartImage src={unsplash("1488521787991-ed7bbaae773c", 1400)} alt="" fill priority sizes="50vw" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          <div className="absolute inset-x-8 bottom-8 text-white">
            <p className="max-w-md font-display text-3xl leading-tight font-semibold tracking-tight">
              “Someone should not need to already be famous, wealthy or well-connected to find support.”
            </p>
            <p className="mt-3 text-sm text-white/70">The Commonplace vision</p>
          </div>
        </div>
      </div>
    </div>
  );
}
