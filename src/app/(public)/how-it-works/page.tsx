import Link from "next/link";
import { Compass, HandCoins, Megaphone, Rocket, UserRound, Check } from "lucide-react";
import { Container } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";

export const metadata = { title: "How it works" };

const steps = [
  {
    Icon: UserRound,
    t: "Create a profile",
    d: "Introduce yourself, your skills, interests and links to your work or portfolio. One account lets you both raise and support.",
    points: ["Choose multiple categories", "Add links and a short bio", "Optional verification"],
  },
  {
    Icon: Rocket,
    t: "Publish a Raise",
    d: "Explain what you're building, what support you need, your target and exactly how the money will be used.",
    points: ["Guided step-by-step editor", "Save drafts and resume anytime", "Submitted for review before going live"],
  },
  {
    Icon: Compass,
    t: "Get discovered",
    d: "Your Raise appears in categories, search and recommendations — and you get a shareable link for anywhere else.",
    points: ["Category and tag discovery", "Shareable public page", "No minimum following required"],
  },
  {
    Icon: HandCoins,
    t: "Receive support",
    d: "Supporters contribute directly. They see every applicable fee before confirming.",
    points: ["Transparent fee breakdown", "Anonymous option for supporters", "Contributions are not investments"],
  },
  {
    Icon: Megaphone,
    t: "Share progress",
    d: "Post updates so supporters can follow along and see what their support made possible.",
    points: ["Updates notify supporters", "Build trust for future Raises", "Public progress history"],
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <section className="bg-hero">
        <Container className="max-w-3xl pt-16 pb-14 text-center">
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">How it works</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-6xl">Simple to start. Built on trust.</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
            Share what you&apos;re working on and what you need. Supporters discover you and decide how they can help.
          </p>
        </Container>
      </section>
      <Container className="max-w-4xl pt-12">
        <ol className="space-y-4">
          {steps.map(({ Icon, t, d, points }, i) => (
            <li key={t} className="grid gap-6 rounded-[28px] border bg-card p-6 sm:grid-cols-[auto_1fr_1fr] sm:p-8">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-lime text-lime-foreground">
                <Icon className="size-5" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground tabular">Step {i + 1}</p>
                <h2 className="mt-1 text-xl font-semibold">{t}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{d}</p>
              </div>
              <ul className="space-y-2 self-center">
                {points.map((p) => (
                  <li key={p} className="flex items-center gap-2 text-sm">
                    <Check className="size-4 text-success" />
                    {p}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <div className="mt-12 rounded-[28px] bg-secondary p-8 text-center">
          <h2 className="text-2xl font-semibold">Ready when you are</h2>
          <p className="mt-2 text-muted-foreground">Creating an account and publishing a Raise is free.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild variant="lime" pill size="lg">
              <Link href="/create-raise">Start a Raise</Link>
            </Button>
            <Button asChild variant="outline" pill size="lg">
              <Link href="/raises">Explore</Link>
            </Button>
          </div>
        </div>
      </Container>
    </>
  );
}
