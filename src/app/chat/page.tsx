import type { Metadata } from "next";
import ChatPage from "@/components/chat/ChatPage";
import "@/components/chat/chat.css";

export const metadata: Metadata = { title: "Chat with me", description: "Talk to the developer of Orbi Transfer: a real human, not a bot.", alternates: { canonical: "/chat" } };

export default function Page() {
  return <ChatPage />;
}
