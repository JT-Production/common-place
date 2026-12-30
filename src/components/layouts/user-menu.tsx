"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, LayoutGrid, LogOut, Settings, Shield, UserRound, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession, type Persona } from "@/stores/session-store";
import { useHydrated } from "@/hooks/use-hydrated";
import { DEMO_MODE } from "@/config/demo";
import { useMyOrg } from "@/features/workspace/use-org-data";

const personaLabel: Record<Persona, string> = { member: "individual", institution: "institution", admin: "admin" };
const personaHome: Record<Persona, string> = { member: "/feed", institution: "/workspace", admin: "/admin" };

export function UserMenu() {
  const hydrated = useHydrated();
  const { user, signOut, signIn } = useSession();
  const router = useRouter();
  const { org: myOrg } = useMyOrg();
  if (!hydrated || !user) return null;
  const org = user.accountType === "institution" ? myOrg : undefined;
  const current: Persona =
    user.role === "admin" ? "admin" : user.accountType === "institution" ? "institution" : "member";
  const switchTo = (["member", "institution", "admin"] as Persona[]).filter((p) => p !== current);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="cursor-pointer rounded-full" aria-label="Account menu">
        <Avatar src={user.avatar} name={user.name} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuLabel>
          <span className="block text-sm font-medium text-foreground">{user.name}</span>
          <span className="block">{org ? `${org.name} · institution` : user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {user.accountType === "institution" ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/workspace">
                <Building2 /> Workspace
              </Link>
            </DropdownMenuItem>
            {org && (
              <DropdownMenuItem asChild>
                <Link href={`/org/${org.slug}`}>
                  <UserRound /> Public org page
                </Link>
              </DropdownMenuItem>
            )}
          </>
        ) : (
          user.role !== "admin" && (
            <>
              <DropdownMenuItem asChild>
                <Link href="/profile">
                  <UserRound /> Your profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard">
                  <LayoutGrid /> Dashboard
                </Link>
              </DropdownMenuItem>
            </>
          )
        )}
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        {user.role === "admin" && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <Shield /> Admin console
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {DEMO_MODE &&
          !user.newAccount &&
          switchTo.map((p) => (
            <DropdownMenuItem
              key={p}
              onSelect={() => {
                signIn(p);
                toast(`Now viewing as the demo ${personaLabel[p]} (simulated)`);
                router.push(personaHome[p]);
              }}
            >
              <Repeat /> Switch to {personaLabel[p]} view
            </DropdownMenuItem>
          ))}
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            toast(user.authSource === "supabase" ? "Signed out" : "Signed out of the demo");
            router.push("/");
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
