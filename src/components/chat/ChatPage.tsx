"use client";
import dynamic from "next/dynamic";

// which chat this browser has is only known in the browser
const ChatPage = dynamic(() => import("./ChatPanel"), { ssr: false, loading: () => <main className="ch-panel" /> });
export default ChatPage;
