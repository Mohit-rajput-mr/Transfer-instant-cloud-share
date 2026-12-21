export interface Overview {
  now: string;
  /** set when HQ shows only what happened from a chosen time on (migration 030) */
  since?: string;
  /** devices first seen since then (filtered view only) */
  newDevices?: number;
  /** devices active since then that shared GPS, and those that didn't (filtered view only) */
  gps?: { on: number; off: number };
  online: number;
  devices: number;
  visits: number;
  countries: number;
  orbit: { objects: number; uploading: number; bytes: number; downloads: number };
  today: Partial<Day>;
  days: Day[];
  totals: { uploads: number; downloads: number; bytes_up: number; bytes_down: number; views: number };
  hourly: { h: string; up: number; down: number; visit: number }[];
  topCountries: { country: string; devices: number; live: number }[];
  cities: { city: string; country: string; n: number }[];
  browsers: Record<string, number>;
  os: Record<string, number>;
  forms: Record<string, number>;
  live: Pt[];
  /** online devices that shared their location: their exact spot (migration 017) */
  exact?: Exact[];
  /** every device that ever shared GPS, at its most recent exact spot, online or not (migration 018) */
  exactSeen?: Exact[];
  /** where "Stay anonymous" was used: the IP's rough area, with the IPs (migration 020, admin only) */
  anon?: AnonPlace[];
  /** every anonymous session, newest first (migration 021) */
  anonSessions?: AnonSessionRec[];
  visitors: Pt[];
  /** where public notes were posted (IP city, migration 045) */
  notes?: Pt[];
  /** every workspace (account spaces that never close): where, when, and counts only (migration 045) */
  workspaces?: WorkspaceRec[];
  points: (Pt & { k: "upload" | "download" })[];
  arcs: { a: number; b: number; c: number; d: number }[];
  /** every route (one download of one upload) with its own times, since the "From" time or the last 24 h (migration 032) */
  routes?: RouteRec[];
  /** when each object listed went up and how long that took (migration 032, once applied) */
  uploads?: { id: string; at: string; ms: number | null }[] | null;
  feed: { kind: string; label: string | null; country: string | null; city: string | null; bytes: number | null; at: string }[];
  transfers: AdminTransfer[];
  /** objects with a complete copy in cloud storage (R2) */
  cloud?: { ids: string[]; bytes: number; today: { copies: number; bytes: number }; total: { copies: number; bytes: number } } | null;
}

export interface Day {
  day: string;
  uploads: number;
  downloads: number;
  bytes_up: number;
  bytes_down: number;
  views: number;
  reports: number;
}

export interface Exact {
  lat: number;
  lon: number;
  /** metres, as the device reported it */
  acc: number | null;
  label: string | null;
  city: string | null;
  cc: string | null;
  at: string;
  /** exactSeen only: whether the device is online right now */
  online?: boolean;
}

export interface WorkspaceRec {
  slug: string;
  title: string | null;
  host: string | null;
  priv: boolean | null;
  email: string | null;
  country: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  created_at: string;
  /** on an account: never closes (else a guest workspace, closes 4 h after it was made) */
  kept?: boolean;
  closed?: boolean;
  people: number;
  files: number;
  bytes: number;
  downloads: number;
  notes: number;
  tasks: number;
  last_active: string | null;
}

export interface Pt {
  lat: number;
  lon: number;
  n: number;
  city?: string | null;
  cc?: string | null;
  /** first and last time something happened at this pin (migration 032) */
  first?: string | null;
  last?: string | null;
  bytes?: number | null;
}

/** One transfer route: the upload of a file and one download of it, each with when and how long (migration 032) */
export interface RouteRec {
  id: string;
  bytes: number | null;
  down_at: string;
  down_ms: number | null;
  to_label: string | null;
  to_cc: string | null;
  to_city: string | null;
  to_lat: number;
  to_lon: number;
  from_lat: number;
  from_lon: number;
  up_at: string | null;
  up_ms: number | null;
  from_label: string | null;
  from_cc: string | null;
  from_city: string | null;
}

export interface AdminTransfer {
  id: string;
  name: string;
  fileName: string;
  size: number;
  status: string;
  downloads: number;
  failed: number;
  views: number;
  reports: number;
  watchers: number;
  country: string | null;
  city: string | null;
  device: string | null;
  createdAt: string;
  expiresAt: string;
  space?: string | null;
  by?: string | null;
  life?: number;
  open?: boolean;
  /** sender group (same device = same value) and the container name it was sent in */
  from?: string | null;
  groupName?: string | null;
}

export interface AdminSpace {
  slug: string;
  title: string;
  priv: boolean;
  at: number;
  members: string[];
  kicked: number;
}

export interface AnonPlace {
  lat: number;
  lon: number;
  city: string | null;
  cc: string | null;
  /** anonymous devices (throwaway ids) seen here in 90 days */
  n: number;
  online: number;
  last: string;
  first: string;
  ips: string[] | null;
}

export interface AnonSessionRec {
  alias: string;
  min: number;
  start: string;
  ends: string;
  ended: string | null;
  /** exit: turned off; timer: ran out (or the tab was closed) */
  reason: "exit" | "timer" | null;
  tz: string | null;
  /** minutes east of UTC */
  offset: number | null;
  ip: string | null;
  cc: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  spaces: number;
}
