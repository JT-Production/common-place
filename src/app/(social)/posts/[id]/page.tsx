import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { PostDetail } from "@/features/social/post-detail";
import { getPost, posts } from "@/mocks/posts";
import { resolveAuthor } from "@/lib/people";

export function generateStaticParams() {
  return posts.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = getPost((await params).id);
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
