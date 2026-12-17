"use client";
import Link from "next/link";
import { PostCard } from "./post-card";
import { Comments } from "./comments";
import { NoResults } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { getPost } from "@/mocks/posts";
import { useSocial } from "@/stores/social-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { Skeleton } from "@/components/ui/skeleton";

/** Resolves seeded posts and posts written locally in this browser. */
export function PostDetail({ id }: { id: string }) {
  const hydrated = useHydrated();
  const local = useSocial((s) => s.localPosts.find((p) => p.id === id));
  const post = getPost(id) ?? (hydrated ? local : undefined);
  if (!post && !hydrated) return <Skeleton className="h-64 w-full rounded-3xl" />;
  if (!post)
    return (
      <NoResults
        title="This post isn't available"
        description="It may have been deleted, or it was created in a different browser (demo posts are stored locally)."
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
