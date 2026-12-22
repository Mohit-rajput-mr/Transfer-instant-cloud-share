import type { Metadata } from "next";
import ChatPanel from "@/components/chat/ChatPanel";

// a person's own chat link (emailed to them): never indexed, never passed on as a referrer
export const metadata: Metadata = { title: "Your chat", robots: { index: false, follow: false }, referrer: "no-referrer", alternates: {} };

export default async function ChatPage({ params }: { params: Promise<{ token: string }> }) {
  return <ChatPanel link={(await params).token} />;
}
