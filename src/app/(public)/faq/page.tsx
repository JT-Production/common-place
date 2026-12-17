import { ContentPage } from "@/components/shared/content-page";
import { FaqList } from "@/features/support/faq-list";
export const metadata = { title: "FAQ" };
export default function FaqPage() {
  return (
    <ContentPage
      eyebrow="Help"
      title="Frequently asked questions"
      intro="Straight answers — including where decisions are still being made."
    >
      <FaqList />
    </ContentPage>
  );
}
