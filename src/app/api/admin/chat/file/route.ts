import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { chatFile } from "@/lib/chat-server";
import { validChatId } from "@/lib/chat-shared";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return new NextResponse("unauthorized", { status: 401 });
  const q = req.nextUrl.searchParams;
  const chat = q.get("c");
  return validChatId(chat) ? chatFile(chat, q.get("f"), q.has("save")) : new NextResponse("Not found", { status: 404 });
}
