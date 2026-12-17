import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { siteConfig } from "@/config/site";

const cols = [
  {
    title: "Product",
    links: [
      ["Feed", "/feed"],
      ["Discover people", "/discover"],
      ["Raises", "/raises"],
      ["Opportunities", "/opportunities"],
      ["Leaderboard", "/leaderboard"],
      ["How it works", "/how-it-works"],
      ["Pricing & fees", "/pricing"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["For organisations", "/sign-up?type=institution"],
      ["Contact", "/contact"],
      ["Trust & safety", "/trust-safety"],
    ],
  },
  {
    title: "Support",
    links: [
      ["Help centre", "/help"],
      ["FAQ", "/faq"],
      ["Community guidelines", "/guidelines"],
      ["Report a concern", "/help#report"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="mt-24 border-t bg-card">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.4fr_repeat(4,1fr)] lg:px-8">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm text-muted-foreground">{siteConfig.description}</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="font-sans text-sm font-semibold tracking-normal">{c.title}</h3>
            <ul className="mt-3 space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-muted-foreground hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <p>© 2026 Commonplace (working name). All content shown is demonstration data.</p>
          <p>{siteConfig.demoNotice}</p>
        </div>
      </div>
    </footer>
  );
}
