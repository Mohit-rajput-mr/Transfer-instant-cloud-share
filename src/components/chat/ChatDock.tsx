"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { caller, savedChat, setChatUnread } from "@/lib/chat";

const PEEK_MS = 60_000;

/** One per site (root layout): a quiet check for replies, for the dot on the nav buttons. */
export default function ChatDock() {
  const off = /^\/(admin|chat)(\/|$)/.test(usePathname());
  useEffect(() => {
    if (off) return;
    const look = () => {
      const token = savedChat();
      if (!token || document.hidden) return;
      caller("/api/chat", { token })<{ unread: number }>("peek").then((r) => setChatUnread(r.unread), () => {});
    };
    look();
    const t = setInterval(look, PEEK_MS);
    return () => clearInterval(t);
  }, [off]);
  return null;
}
