import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    // Filters and ids come from the URL, so every screen streams in.
    <Suspense>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
