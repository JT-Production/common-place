import { Avatar } from "@/components/ui/avatar";
import type { Author } from "@/lib/people";
import { cn } from "@/lib/utils";

/** People get round avatars; organisations get rounded-square tiles (initials when no logo). */
export function AuthorAvatar({
  author,
  className,
}: {
  author: Pick<Author, "type" | "name" | "avatar">;
  className?: string;
}) {
  return (
    <Avatar
      src={author.avatar || undefined}
      name={author.name}
      className={cn(author.type === "org" && "rounded-xl bg-lime-soft", className)}
    />
  );
}
