import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { rpc } from "@/lib/server";
import { allSpaces, getMeta, untag } from "@/lib/spaces";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // ?since=<time>: every number, list and globe layer only from that moment on (migration 030)
  const raw = req.nextUrl.searchParams.get("since");
  const since = raw && !Number.isNaN(Date.parse(raw)) ? new Date(raw).toISOString() : null;
  const [data, cloud, anon, anonSessions, pins] = await Promise.all([
    since
      ? rpc<{ transfers?: { name?: unknown; expiresAt?: unknown }[]; cloud?: unknown; anon?: unknown; anonSessions?: unknown }>("orbit_admin_overview_since", { p_since: since })
      : rpc<{ transfers?: { name?: unknown; expiresAt?: unknown }[]; cloud?: unknown; anon?: unknown; anonSessions?: unknown }>("orbit_admin_overview", {}),
    rpc("orbit_cloud_now", {}).catch(() => null),
    // where "Stay anonymous" was used, with the IPs (migration 020)
    rpc("orbit_admin_anon", {}).catch(() => []),
    // each anonymous session: alias, start / end (UTC + the device's time zone), how it ended (migration 021)
    rpc("orbit_admin_anon_sessions", {}).catch(() => []),
    // pins with their first / last time, and every route with its own upload and download times (migration 032):
    // with a "From" time the routes are exactly the ones since then (route_daily was per day)
    rpc<{ points?: unknown; visitors?: unknown; routes?: unknown; uploads?: unknown; notes?: unknown }>("orbit_admin_pins", { p_since: since }).catch(() => null),
  ]);
  // workspaces (migration 045): where, when and counts; the title and host come from each sealed meta
  // every workspace ever made is recorded (migration 047); ones made before that are added here once
  const listWs = () => rpc<{ slug: string }[]>("orbit_admin_workspaces", {}).catch(() => [] as { slug: string }[]);
  let ws = await listWs();
  const known = new Set((ws ?? []).map((w) => w.slug));
  const missing = (await allSpaces(400).catch(() => [])).filter((s) => s.work && !s.anon && !known.has(s.slug));
  if (missing.length) {
    await Promise.all(missing.map((s) => rpc("orbit_workspace_add", { p: { slug: s.slug, user: s.user ?? "" } }).catch(() => {})));
    ws = await listWs();
  }
  const workspaces = await Promise.all((ws ?? []).map(async (w) => {
    const m = await getMeta(w.slug).catch(() => null);
    return { ...w, title: m?.title ?? null, host: m?.host ?? null, priv: m?.priv ?? null };
  }));
  const after = (v: unknown) => !since || (typeof v === "string" && Date.parse(v) >= Date.parse(since));
  if (data) {
    if (pins) Object.assign(data, { points: pins.points ?? (data as { points?: unknown }).points, visitors: pins.visitors ?? (data as { visitors?: unknown }).visitors, routes: pins.routes ?? [], uploads: pins.uploads ?? null, notes: pins.notes ?? [] });
    Object.assign(data, { workspaces });
    data.cloud = cloud;
    data.anon = since && Array.isArray(anon) ? anon.filter((a: { last?: unknown }) => after(a.last)) : anon;
    data.anonSessions = since && Array.isArray(anonSessions) ? anonSessions.filter((a: { start?: unknown; ended?: unknown }) => after(a.start) || after(a.ended) || a.ended === null) : anonSessions;
  }
  // names carry space / lifetime / open tags: HQ sees them split out
  if (data?.transfers) data.transfers = data.transfers.map(untag);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
