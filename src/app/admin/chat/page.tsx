import type { Metadata } from "next";
import AdminChat from "@/components/admin/AdminChat";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminShell from "@/components/admin/AdminShell";
import { adminIn } from "@/lib/admin-page";

export const metadata: Metadata = { title: "Chat · Mission HQ", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// checked on the server: without an HQ session only the sign-in is sent
export default async function AdminChatPage() {
  if (!(await adminIn())) return <AdminLogin />;
  return (
    <AdminShell>
      <AdminChat />
    </AdminShell>
  );
}
