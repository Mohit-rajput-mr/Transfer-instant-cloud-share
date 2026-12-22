"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { openChat, useChatState } from "@/lib/chat";
import { HoodIcon } from "./Hooded";

/** any nav's way to the chat page; a dot when the developer replied */
export default function ChatButton({ className, children = "Chat", label }: { className?: string; children?: ReactNode; label?: string }) {
  const { unread } = useChatState();
  return (
    <Link href="/chat" className={`ch-btn ${className ?? ""}`} onClick={openChat} aria-label={label ? (unread ? `${label}, new reply` : label) : undefined} title="Chat with the developer">
      <HoodIcon />
      {children}
      {unread > 0 && <i className="ch-dot" aria-label={label ? undefined : "new reply"} />}
    </Link>
  );
}
