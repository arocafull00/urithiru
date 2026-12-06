import { AppShell } from "@/components/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell configured={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)}>
      {children}
    </AppShell>
  );
}
