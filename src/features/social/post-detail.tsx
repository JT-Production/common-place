"use client";
import Link from "next/link";
import { PostCard } from "./post-card";
import { Comments } from "./comments";
import { NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { usePost } from "./use-posts";
import { BACKEND } from "@/config/backend";
import { Skeleton } from "@/components/ui/skeleton";

/** Resolves a post from Supabase (BACKEND) or from seeded/locally-written posts (demo). */
export function PostDetail({ id }: { id: string }) {
  const { post, loading } = usePost(id);
  if (!post && loading) return <Skeleton className="h-64 w-full rounded-3xl" />;
  if (!post)
    return (
      <NoResults
        title="This post isn't available"
        description={
          BACKEND
            ? "It may have been deleted by its author."
            : "It may have been deleted, or it was created in a different browser (demo posts are stored locally)."
        }
        action={
          <Button asChild variant="outline">
            <Link href="/feed">Back to feed</Link>
          </Button>
        }
      />
    );
  return (
    <>
      <PostCard post={post} linkBody={false} />
      <Comments postId={post.id} />
    </>
  );
}
