import { NextRequest, NextResponse } from "next/server";
import { userOf } from "@/lib/account";
import { geo, rpc } from "@/lib/server";
import { getMeta, isOwner, keepWorkspace, member } from "@/lib/spaces";

export const dynamic = "force-dynamic";

// "Keep it" (owner 2026-12-08): a workspace opened without an account closes after 4 hours. Its creator logs in and
// presses Keep: from then on it is the account's, never closes, and everything already in it stays (migration 046).
// Only the creator's own device (it holds the owner key) with a logged-in account may do this.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await req.json().catch(() => null);
  const user = await userOf(req);
  if (!user) return NextResponse.json({ error: "Log in first: the workspace is kept on your account", login: true }, { status: 401 });
  const me = await member(slug, b?.deviceId, b?.token);
  const meta = me && (await getMeta(me.slug));
  if (!me || !meta) return NextResponse.json({ error: "You are not in this workspace" }, { status: 403 });
  if (!meta.work) return NextResponse.json({ error: "Only a workspace can be kept" }, { status: 400 });
  if (!isOwner(meta, b?.owner)) return NextResponse.json({ error: "Only the person who opened this workspace can keep it" }, { status: 403 });
  const kept = await keepWorkspace(me.slug, user.id);
  if (!kept) return NextResponse.json({ error: "This workspace is already kept on another account" }, { status: 409 });
  await rpc("orbit_workspace_add", { p: { slug: me.slug, user: user.id, email: user.email ?? "", ...geo(req) } }).catch(() => {});
  await rpc("orbit_workspace_keep_all", { p_slug: me.slug }).catch(() => {});
  return NextResponse.json({ ok: true, ends: null });
}
