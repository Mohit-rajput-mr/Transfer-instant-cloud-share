import { after, NextRequest, NextResponse } from "next/server";
import { writeTicket } from "@/lib/edge";
import { planOf } from "@/lib/account";
import { PERKS, SIGNED_IN_QUOTA, livesFor } from "@/lib/plans";
import { ANON_AREA, anonNet, areaFor, areasParam, clean, geo, isB64, isHex, netHash, newId, reap, rpc, sha256 } from "@/lib/server";
import { validSkin } from "@/lib/skin-list";
import { LIVES, burnedUp, cleanGroup, cleanHandle, getMeta, isAnonSpace, isWorkspace, member, tagName, untag, validFrom, validTask } from "@/lib/spaces";

// a workspace keeps its files while it exists, so it has a storage cap (owner's choice to change)
const WORKSPACE_CAP = 5 * 1024 ** 3;

export const dynamic = "force-dynamic";

// Same answer for everyone in an area (?a= is the area and the eight around it, lib/area.ts), so the CDN serves
// it: database load stays ~1 query/second per area no matter how many people are watching.
export async function GET(req: NextRequest) {
  // (expired rows are already filtered out by the list; the reaper runs on its own schedule, never in front of a list)
  void reap().catch(() => {});
  const areas = areasParam(req.nextUrl.searchParams.get("a"));
  const [r, bubbles, tasks] = await Promise.all([
    rpc<{ items: { name?: unknown; expiresAt?: unknown }[]; online: number }>("orbit_list3", { p_areas: areas }),
    rpc<unknown[]>("orbit_bubble_list2", { p_space: null, p_areas: areas }).catch(() => []),
    rpc<unknown[]>("orbit_task_list2", { p_space: null, p_areas: areas }).catch(() => []),
  ]);
  // objects inside a space never show in the public void; short-lived ones leave on time
  const items = (r.items ?? []).map(untag).filter((o) => !o.space && !burnedUp(o));
  return NextResponse.json(
    { ...r, items, bubbles: bubbles ?? [], tasks: tasks ?? [], now: Date.now() },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=2, stale-while-revalidate=20" } },
  );
}


export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const size = Number(b.size);
  const chunkSize = Number(b.chunkSize);
  const iterations = Number(b.iterations);
  const maxDownloads = b.maxDownloads == null ? null : Number(b.maxDownloads);
  // the plan decides the largest file and the longest life (lib/plans.ts); signed-out senders are Free
  const { user, plan, account } = await planOf(req);
  const perks = PERKS[plan];
  if (!Number.isSafeInteger(size) || size < 0 || size > perks.maxFile)
    return NextResponse.json({ error: `File is larger than ${perks.maxFileLabel}${plan === "free" ? " (Pro takes 100 GB)" : ""}` }, { status: 413 });
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1 << 20 || chunkSize > 64 << 20) return bad("chunk");
  if (!Number.isSafeInteger(iterations) || iterations < 100_000 || iterations > 2_000_000) return bad("iterations");
  if (maxDownloads !== null && (!Number.isSafeInteger(maxDownloads) || maxDownloads < 1 || maxDownloads > 999)) return bad("max");
  if (!isB64(b.salt) || !isB64(b.nonce)) return bad("crypto");
  if (!isHex(b.auth, 64) || !isHex(b.owner, 64)) return bad("keys");

  let name = (clean(b.name, 60) || "untitled").replace(/^⟪/, "(");
  // long lives are for the public void (a space keeps its own clock; anonymous sends stay short)
  const long = b.anon !== true && b.space == null && livesFor(plan, !!user).some(([m]) => m === Number(b.life)) ? Number(b.life) : 0;
  const life = long || (LIVES.includes(Number(b.life)) ? Number(b.life) : 30);
  // anonymous (lib/anon.ts): no device, no place, no style, no preview, a rotating rate-limit key
  let anon = b.anon === true;
  const tags = { life: long ? 30 : life, long: long || undefined, open: b.open === true, from: validFrom(b.from) ? b.from : undefined, group: cleanGroup(b.group) || undefined, skin: validSkin(b.skin) ? b.skin : undefined, thumb: b.thumb === true, task: validTask(b.task) ? b.task : undefined } as Parameters<typeof tagName>[1];
  if (b.space != null) {
    const me = await member(b.space, b.deviceId, b.spaceToken);
    if (!me) return NextResponse.json({ error: "You are no longer in this space" }, { status: 403 });
    tags.space = me.slug;
    tags.by = me.handle;
    // an anonymous space makes every send anonymous (old clients too)
    if (await isAnonSpace(me.slug)) anon = true;
    if (isWorkspace(await getMeta(me.slug))) {
      const used = Number(await rpc<number>("orbit_workspace_used", { p_slug: me.slug }).catch(() => 0)) || 0;
      if (used + size > WORKSPACE_CAP) return NextResponse.json({ error: "This workspace's 5 GB is full. Delete a file to make room." }, { status: 507 });
    }
  }
  // who sent it, so everyone sees it on the ball / container (a space signs with the member's name instead; never anonymous).
  // Logged in: the account's bubble name and colour, marked as an account (the browser can't claim someone else's)
  // A logged-in user who keeps the name hidden (the default, owner 2026-11-19) sends with no name at all.
  if (!anon && b.space == null && !(user && !user.showName)) {
    // the account's unique bubble name, never its profile name (names repeat; bubble names don't)
    const own = account?.handle ? cleanHandle(account.handle) : "";
    const by = own || cleanHandle(b.by);
    if (by) tags.by = by;
    if (own) {
      tags.verified = true;
      if (user?.hue != null) tags.hue = user.hue;
    }
  }
  // the public void pins everything to an area, and an area is a place
  if (anon && b.space == null) return NextResponse.json({ error: "Anonymous sends go into an anonymous space" }, { status: 400 });
  if (anon) {
    tags.skin = undefined;
    tags.thumb = false;
    tags.anon = true;
  }
  name = tagName(name, tags);
  const fileName = clean(b.fileName, 180) || "file";
  const mime = clean(b.mime, 120) || "application/octet-stream";

  const id = newId();
  // a logged-in sender: the send is recorded (history on paid plans; a long life must fit the storage left)
  // (every logged-in send is recorded, Free too: renaming the bubble name renames what is still floating, migration 042)
  if (user && account && !anon) {
    const ok = await rpc<string>("orbit_send_open", {
      p: { id, user: user.id, pool: account.pool, name: untagged(name), fileName, size, life: long || life, quota: perks.quota || SIGNED_IN_QUOTA },
    }).catch(() => "ok");
    if (ok === "quota")
      return NextResponse.json({ error: `Your ${perks.quota ? perks.quotaLabel : "5 GB"} of storage is full. Delete something, or pick 30 minutes or less.` }, { status: 507 });
  }
  // no storage: the sender's device serves the file directly (lib/p2p.ts)
  const pathname = `p2p/${id}`;

  try {
    await rpc("orbit_create", {
    p: {
      id, name, fileName, mime, size, pathname, chunkSize, iterations,
      salt: b.salt, nonce: b.nonce,
      authHash: sha256(b.auth), ownerHash: sha256(b.owner),
      netHash: anon ? anonNet(req) : netHash(req), device: anon ? "" : clean(b.device, 60),
      maxDownloads: maxDownloads ?? "",
      // the sender picks the colour (spread away from what's already floating); every device draws exactly this hue
      hue: Number.isInteger(b.hue) && b.hue >= 0 && b.hue < 360 ? b.hue : Math.floor(Math.random() * 360),
      ...(anon ? {} : geo(req)),
      area: anon ? ANON_AREA : areaFor(req, b.area),
    },
    });
  } catch (e) {
    if (String(e).includes("rate_limited"))
      return NextResponse.json({ error: "Too many uploads from your network. Try again in an hour." }, { status: 429 });
    throw e;
  }

  // its edge-download ticket (lib/edge.ts), after the reply: the send never waits on it
  after(() => writeTicket(id).catch(() => {}));
  return NextResponse.json({ id });
}

/** the name as people see it (the tags are internal) */
const untagged = (name: string) => untag({ name }).name as string;

const bad = (what: string) => NextResponse.json({ error: `invalid ${what}` }, { status: 400 });
