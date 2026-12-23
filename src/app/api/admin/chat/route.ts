import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { chatAction, mailTest, removeChatFiles } from "@/lib/chat-server";
import { chatEmail, validChatId, type ChatRow } from "@/lib/chat-shared";
import { MAIL_USER, mailOn, savePass } from "@/lib/mail";
import { openText } from "@/lib/chat-seal";
import { clean, rpc } from "@/lib/server";

export const dynamic = "force-dynamic";

// HQ > Chat: the list, one conversation (the same actions as the visitor, as the owner), delete, where to email.
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object") return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    if (b.action === "list") {
      const at = typeof b.at === "string" && Number.isFinite(Date.parse(b.at)) ? b.at : null;
      const [on, r] = await Promise.all([mailOn(), rpc<{ chats: ChatRow[]; state: object }>("orbit_chat_list", { p_q: clean(b.q, 80), p_unread: b.unread === true, p_at: at, p_id: at && validChatId(b.id) ? b.id : null })]);
      return NextResponse.json({ ...r, mailOn: on, mailUser: MAIL_USER, chats: r.chats.map((c) => ({ ...c, preview: openText(c.preview) })) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (b.action === "notify") {
      const list = clean(b.to, 1000).split(/[\s,;]+/).filter(Boolean);
      if (list.length > 5 || list.some((e) => !chatEmail(e))) return NextResponse.json({ error: "Up to 5 email addresses, separated by commas." }, { status: 400 });
      return NextResponse.json({ notify: await rpc<string>("orbit_chat_notify", { p_to: list.map(chatEmail).join(", ") }) });
    }
    // the Gmail app password: checked with Gmail, kept sealed, never sent back
    if (b.action === "gmail") {
      const error = await savePass(typeof b.pass === "string" ? b.pass.slice(0, 100) : "");
      if (error) return NextResponse.json({ error }, { status: 400 });
      return NextResponse.json({ sent: b.pass ? await mailTest() : null });
    }
    if (!validChatId(b.chat)) return NextResponse.json({ error: "bad request" }, { status: 400 });
    if (b.action === "delete") {
      await removeChatFiles(b.chat, await rpc<string[]>("orbit_chat_delete", { p_chat: b.chat }));
      return NextResponse.json({ ok: true });
    }
    return await chatAction(b.chat, "o", b);
  } catch (e) {
    console.error("admin chat", e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 502 });
  }
}
