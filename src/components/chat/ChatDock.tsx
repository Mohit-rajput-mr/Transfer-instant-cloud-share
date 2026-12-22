"use client";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { caller, closeChat, savedChat, setChatUnread, useChatState } from "@/lib/chat";

const ChatPanel = dynamic(() => import("./ChatPanel"), { ssr: false });
const PEEK_MS = 60_000;

/** One per site (root layout): the panel when a nav button opens it, and a quiet check for replies while it is closed. */
export default function ChatDock() {
  const path = usePathname();
  const { open } = useChatState();
  const off = /^\/(admin|chat)(\/|$)/.test(path);
  useEffect(() => {
    if (open || off) return;
    const look = () => {
      const token = savedChat();
      if (!token || document.hidden) return;
      caller("/api/chat", { token })<{ unread: number }>("peek").then((r) => setChatUnread(r.unread), () => {});
    };
    look();
    const t = setInterval(look, PEEK_MS);
    return () => clearInterval(t);
  }, [open, off]);
  return open && !off ? <ChatPanel onClose={closeChat} /> : null;
}
