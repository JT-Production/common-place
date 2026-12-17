import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Container } from "@/components/shared/headers";
import { ExploreView } from "@/features/discovery/explore-view";
import { RaiseGridSkeleton } from "@/components/shared/raise-grid";
import { Icon } from "@/components/shared/icon";
import { categories, getCategory } from "@/mocks/categories";
import { CategoryChip } from "@/components/shared/category";

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const c = getCategory((await params).slug);
  return { title: c?.name ?? "Category" };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = getCategory(slug);
  if (!cat) notFound();
  return (
    <>
      <section className="bg-hero">
        <Container className="pt-8 pb-10">
          <Link
            href="/categories"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-4" /> All categories
          </Link>
          <div className="mt-6 flex items-center gap-4">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-lime text-lime-foreground">
              <Icon name={cat.icon} className="size-6" />
            </span>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{cat.name}</h1>
              <p className="mt-1 text-muted-foreground">{cat.description}</p>
            </div>
          </div>
          <div className="-mx-4 mt-8 no-scrollbar flex gap-2 overflow-x-auto px-4">
            {categories.map((c) => (
              <CategoryChip key={c.id} category={c} href={`/categories/${c.slug}`} active={c.slug === slug} />
            ))}
          </div>
        </Container>
      </section>
      <Container className="pt-6">
        <Suspense fallback={<RaiseGridSkeleton />}>
          <ExploreView lockedCategory={slug} />
        </Suspense>
      </Container>
    </>
  );
}
