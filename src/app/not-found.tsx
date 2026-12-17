import Link from "next/link";
import { Compass } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-hero">
      <header className="px-6 py-5">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-6 pb-20 text-center">
        <p className="font-display text-[120px] leading-none font-semibold tracking-tighter text-foreground/10 tabular sm:text-[180px]">
          404
        </p>
        <h1 className="-mt-6 text-3xl font-semibold tracking-tight">This page wandered off</h1>
        <p className="mt-2 max-w-sm text-muted-foreground">
          The page or Raise you&apos;re looking for doesn&apos;t exist, or isn&apos;t public yet.
        </p>
        <div className="mt-8 flex gap-2">
          <Button asChild>
            <Link href="/">Home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/raises">
              <Compass /> Explore Raises
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
