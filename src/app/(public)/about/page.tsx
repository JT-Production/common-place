import { ContentPage } from "@/components/shared/content-page";
export const metadata = { title: "About" };
export default function AboutPage() {
  return (
    <ContentPage
      eyebrow="About"
      title="A global network for funding and opportunity."
      intro="Someone should not need to already be famous, wealthy or well-connected to find support for something valuable they are trying to build."
    >
      <h2>Why Commonplace exists</h2>
      <p>
        Many talented people have ideas, skills or promising projects but lack funding, equipment, a network,
        visibility, or access to opportunities. Meanwhile, people and organisations who want to support emerging talent
        struggle to find it and understand what it needs.
      </p>
      <h2>Who it&apos;s for</h2>
      <ul>
        <li>
          <strong>Creators and builders</strong> — founders, developers, AI builders, designers, musicians, athletes,
          filmmakers, writers, students, educators and independent creators.
        </li>
        <li>
          <strong>Backers and supporters</strong> — individuals and fellow creators who want to help people make
          progress.
        </li>
        <li>
          <strong>Brands and organisations</strong> — who want to fund talent, run programmes and provide resources
          (planned).
        </li>
      </ul>
      <h2>What makes it different</h2>
      <ul>
        <li>Open to many kinds of talent and projects — not only influencers or one industry.</li>
        <li>No large following required to create a Raise.</li>
        <li>One person can be both a creator and a backer.</li>
        <li>Merit- and project-focused discovery rather than popularity alone.</li>
      </ul>
      <h2>Where we&apos;re starting</h2>
      <p>
        The first version focuses on one behaviour: a person can present a credible project, reach supporters and
        receive support. Grants and wider opportunities will follow once the core experience is reliable.
      </p>
    </ContentPage>
  );
}
