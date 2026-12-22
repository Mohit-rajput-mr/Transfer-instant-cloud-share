import { NextRequest, NextResponse } from "next/server";
import { chatAction, chatOf, chatToken } from "@/lib/chat-server";
import { chatEmail, chatName } from "@/lib/chat-shared";
import { netHash, newId, rpc } from "@/lib/server";

export const dynamic = "force-dynamic";

// The visitor's side of "Chat with me". `open` starts a conversation (name and email required) and returns its private
// token; everything else needs that token. POST only: the token never sits in a request log's URL.
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object") return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    if (b.action === "online") return NextResponse.json({ online: await rpc<boolean>("orbit_chat_online", {}) }, { headers: { "Cache-Control": "no-store" } });
    if (b.action === "open") {
      const first = chatName(b.first), last = chatName(b.last), email = chatEmail(b.email);
      if (!first || !last || !email) return NextResponse.json({ error: !email ? "Check your email address." : "Check your first and last name (letters only)." }, { status: 400 });
      const id = newId(12);
      const r = await rpc<string>("orbit_chat_open", { p: { id, first, last, email, net: netHash(req) } });
      if (r !== "ok") return NextResponse.json({ error: "Too many new chats. Use the link in your email, or try again later." }, { status: 429 });
      return NextResponse.json({ token: chatToken(id) });
    }
    const chat = chatOf(b.token);
    if (!chat) return NextResponse.json({ error: "This chat link isn't right." }, { status: 404 });
    return await chatAction(chat, "v", b);
  } catch (e) {
    console.error("chat", e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 502 });
  }
}
