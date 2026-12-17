import { AppShell } from "@/components/layouts/app-shell";

export const metadata = { title: { default: "Workspace", template: "%s · Workspace · Commonplace" } };

/** Institution workspace (Development Proposal §4.3). Requires an institution account (simulated). */
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <AppShell variant="workspace">{children}</AppShell>;
}
