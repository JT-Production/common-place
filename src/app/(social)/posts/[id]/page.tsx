import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { PostDetail } from "@/features/social/post-detail";
import { getPost, posts } from "@/mocks/posts";
import { resolveAuthor } from "@/lib/people";
import { BACKEND, isUuid } from "@/config/backend";
import { getPublicPostServer } from "@/lib/backend/orgs-server";

export const revalidate = 300;

export function generateStaticParams() {
  // Real posts load on demand; the demo pre-renders its seeded posts.
  return BACKEND ? [] : posts.map((p) => ({ id: p.id }));
}

const snippet = (body: string, n: number) => (body.length > n ? `${body.slice(0, n).trimEnd()}…` : body);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = (await params).id;
  if (BACKEND) {
    const row = isUuid(id) ? await getPublicPostServer(id).catch(() => null) : null;
    if (!row) return { title: "Post", robots: { index: false } };
    const name = row.author?.name ?? "Someone";
    const title = `${name}: “${snippet(row.body, 60)}”`;
    const description = snippet(row.body, 200);
    return {
      title,
      description,
      alternates: { canonical: `/posts/${id}` },
      openGraph: { title, description, type: "article", url: `/posts/${id}` },
      twitter: { card: "summary_large_image", title, description },
    };
  }
  const p = getPost(id);
  const a = p ? resolveAuthor(p.author) : null;
  return p && a
    ? { title: `${a.name}: “${p.body.slice(0, 60)}…”`, description: p.body.slice(0, 160) }
    : { title: "Post" };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-[640px] space-y-4">
      <Link href="/feed" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Back to feed
      </Link>
      <h1 className="sr-only">Post</h1>
      <PostDetail id={id} />
    </div>
  );
}
