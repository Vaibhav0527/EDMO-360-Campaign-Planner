import { requireAuthenticatedPageAccess } from "@/lib/auth/session";
import { AppShell } from "@/components/workspace/AppShell";

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireAuthenticatedPageAccess();

  return <AppShell user={user}>{children}</AppShell>;
}
