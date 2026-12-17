import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/shared/headers";
import { CategoryGrid } from "@/components/shared/category";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <Container className="pt-10">
      <PageHeader
        eyebrow="Categories"
        title="Browse by category"
        description="Raises can belong to one primary category, with flexible tags for specifics."
      />
      <div className="mt-8">
        <CategoryGrid />
      </div>
    </Container>
  );
}
