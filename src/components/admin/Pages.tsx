"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { caller } from "@/lib/chat";

// The admin's pages: one switcher in every page's top bar. Each is its own route, loading only its own data, and each
// is gated on the server (lib/admin-page.ts).
const PAGES = [
  { href: "/admin", label: "HQ" },
  { href: "/admin/chat", label: "Chat" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/void", label: "Void" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/spaces", label: "Spaces" },
] as const;

export default function AdminPages() {
  const path = usePathname();
  // people waiting for an answer, on every HQ page (the Chat page counts for itself)
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    if (path === "/admin/chat") return;
    const look = () => !document.hidden && void caller("/api/admin/chat")<{ unread: number }>("list", { unread: true }).then((r) => setWaiting(r.unread), () => {});
    look();
    const t = setInterval(look, 30_000);
    return () => clearInterval(t);
  }, [path]);
  return (
    <nav className="hq-pages" aria-label="Admin pages">
      {PAGES.map((p) => (
        <Link key={p.href} href={p.href} className={path === p.href ? "on" : ""} aria-current={path === p.href ? "page" : undefined}>{p.label}{p.href === "/admin/chat" && path !== p.href && waiting > 0 && <em>{waiting}</em>}</Link>
      ))}
    </nav>
  );
}
