import { PublicNavbar } from "@/components/layouts/public-navbar";
import { PublicFooter } from "@/components/layouts/public-footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <PublicNavbar />
      <main id="main">{children}</main>
      <PublicFooter />
    </>
  );
}
