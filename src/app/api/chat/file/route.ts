import { NextRequest, NextResponse } from "next/server";
import { chatFile, chatOf } from "@/lib/chat-server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const chat = chatOf(q.get("t"));
  return chat ? chatFile(chat, q.get("f"), q.has("save")) : new NextResponse("Not found", { status: 404 });
}
