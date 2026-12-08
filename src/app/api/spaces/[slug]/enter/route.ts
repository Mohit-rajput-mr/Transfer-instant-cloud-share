import { NextRequest, NextResponse } from "next/server";
import { rpc } from "@/lib/server";
import { chanFor, closesAt, getMeta, isOwner, isWorkspace, member, roster } from "@/lib/spaces";

export const dynamic = "force-dynamic";

// re-enter a saved space (and refresh its member list)
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await req.json().catch(() => null);
  const me = await member(slug, b?.deviceId, b?.token);
  const meta = me && (await getMeta(me.slug));
  if (!me || !meta) return NextResponse.json({ error: "You are not in this space (removed, or it is gone)" }, { status: 403 });
  const owner = isOwner(meta, b?.owner);
  // members re-enter every ~15 s while the space is open: that stamp is "live now" on the admin's Spaces page
  const [{ members }] = await Promise.all([roster(slug), rpc("orbit_space_seen", { p_slug: me.slug, p_dh: me.dh }).catch(() => {})]);
  return NextResponse.json(
    {
      slug, title: meta.title, priv: meta.priv, work: !!meta.work, handle: me.handle, chan: chanFor(slug), owner, host: meta.host ?? null, kept: isWorkspace(meta),
      // anonymous spaces and their member lists go 7 days after they were made (migration 020 orbit_reap_anon)
      // a private space closes 8 hours after it was made (lib/spaces.ts closesAt)
      anon: !!meta.anon, ends: meta.anon ? meta.at + 7 * 864e5 : closesAt(meta),
      members: members.map((m) => ({ id: m.dh, handle: m.handle, you: m.dh === me.dh })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
