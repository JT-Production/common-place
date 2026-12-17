import Link from "next/link";
import { BookOpen, CreditCard, Flag, LifeBuoy, Rocket, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { Container } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { FaqList } from "@/features/support/faq-list";

export const metadata = { title: "Help centre" };

const topics = [
  { Icon: Rocket, t: "Creating a Raise", d: "Drafts, review, editing and updates", href: "/faq" },
  { Icon: CreditCard, t: "Contributing", d: "Payments, receipts and privacy", href: "/faq" },
  { Icon: Wallet, t: "Fulfilment & refunds", d: "How funded needs are delivered", href: "/how-it-works" },
  { Icon: UserRound, t: "Your account", d: "Profile, security and settings", href: "/settings" },
  { Icon: ShieldCheck, t: "Trust & safety", d: "Verification, reviews and reporting", href: "/trust-safety" },
  { Icon: BookOpen, t: "Guidelines", d: "What's allowed on Commonplace", href: "/guidelines" },
];

export default function HelpPage() {
  return (
    <>
      <section className="bg-hero">
        <Container className="max-w-3xl pt-16 pb-12 text-center">
          <LifeBuoy className="mx-auto size-8" />
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">How can we help?</h1>
          <p className="mt-3 text-muted-foreground">Guides, answers, and a way to reach our team.</p>
        </Container>
      </section>
      <Container className="max-w-5xl pt-10">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map(({ Icon, t, d, href }) => (
            <Link
              key={t}
              href={href}
              className="rounded-2xl border bg-card p-5 transition-colors hover:border-foreground/20"
            >
              <Icon className="size-5 text-muted-foreground" />
              <h2 className="mt-4 font-sans text-[15px] font-semibold tracking-normal">{t}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </Link>
          ))}
        </div>
        <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_320px]">
          <div>
            <h2 className="mb-5 text-2xl font-semibold">Popular questions</h2>
            <FaqList limit={2} />
          </div>
          <aside className="space-y-4">
            <div className="rounded-[24px] bg-lime p-6 text-lime-foreground">
              <h2 className="text-lg font-semibold">Still stuck?</h2>
              <p className="mt-1 text-sm opacity-80">Open a ticket and we&apos;ll get back to you.</p>
              <Button asChild className="mt-4 bg-[#141414] text-white hover:bg-black">
                <Link href="/support/new">Contact support</Link>
              </Button>
            </div>
            <div id="report" className="scroll-mt-24 rounded-[24px] border bg-card p-6">
              <Flag className="size-5 text-muted-foreground" />
              <h2 className="mt-3 text-lg font-semibold">Report a concern</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Use &ldquo;Report&rdquo; on any Raise or profile, or tell us directly.
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/contact">Contact us</Link>
              </Button>
            </div>
          </aside>
        </div>
      </Container>
    </>
  );
}
