import { Container } from "./headers";
import { DemoBanner } from "./demo-banner";

/** Layout for long-form public pages (legal, policies, about). */
export function ContentPage({
  eyebrow,
  title,
  intro,
  updated,
  children,
  draftNotice,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  updated?: string;
  children: React.ReactNode;
  draftNotice?: string;
}) {
  return (
    <>
      <section className="bg-hero">
        <Container className="max-w-3xl pt-14 pb-12">
          {eyebrow && <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">{eyebrow}</p>}
          <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
          {intro && <p className="mt-4 text-lg text-muted-foreground">{intro}</p>}
          {updated && <p className="mt-4 text-xs text-muted-foreground">Last updated {updated}</p>}
        </Container>
      </section>
      <Container className="max-w-3xl pt-10">
        {draftNotice && <DemoBanner className="mb-8">{draftNotice}</DemoBanner>}
        <div className="space-y-5 text-[15px] leading-7 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:font-sans [&_h3]:text-base [&_h3]:font-semibold [&_h3]:tracking-normal [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_li]:text-muted-foreground [&_p]:text-muted-foreground [&_ul]:space-y-1.5">
          {children}
        </div>
      </Container>
    </>
  );
}
