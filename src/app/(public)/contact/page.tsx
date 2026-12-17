import { Mail, MessageCircle, Building2 } from "lucide-react";
import { Container, PageHeader } from "@/components/shared/headers";
import { ContactForm } from "@/features/support/contact-form";
import { siteConfig } from "@/config/site";
export const metadata = { title: "Contact" };
export default function ContactPage() {
  return (
    <Container className="max-w-5xl pt-12">
      <PageHeader
        eyebrow="Contact"
        title="Get in touch"
        description="Questions, partnerships or concerns — we read everything."
      />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <ContactForm />
        <aside className="space-y-3">
          {[
            { Icon: Mail, t: "Email", d: siteConfig.supportEmail },
            { Icon: MessageCircle, t: "Support", d: "Signed-in users can open tickets from Support." },
            { Icon: Building2, t: "Organisations", d: "Interested in running grant programmes? Choose Partnerships." },
          ].map(({ Icon, t, d }) => (
            <div key={t} className="rounded-2xl border bg-card p-5">
              <Icon className="size-5 text-muted-foreground" />
              <p className="mt-3 text-sm font-semibold">{t}</p>
              <p className="text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </aside>
      </div>
    </Container>
  );
}
