"use client";
import type { ReactNode } from "react";
import { openChat, useChatState } from "@/lib/chat";
import { HoodIcon } from "./Hooded";

/** any nav's way into the chat; a dot when the developer replied */
export default function ChatButton({ className, children = "Chat", label, onClick }: { className?: string; children?: ReactNode; label?: string; onClick?: () => void }) {
  const { unread } = useChatState();
  return (
    <button type="button" className={`ch-btn ${className ?? ""}`} onClick={() => (onClick?.(), openChat())} aria-label={label ? (unread ? `${label}, new reply` : label) : undefined} title="Chat with the developer">
      <HoodIcon />
      {children}
      {unread > 0 && <i className="ch-dot" aria-label={label ? undefined : "new reply"} />}
    </button>
  );
}
