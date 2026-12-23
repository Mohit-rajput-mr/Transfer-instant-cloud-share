import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// What the owner's chat stores is sealed with a key made from ORBIT_SECRET, so the database alone gives nothing away.
const key = () => createHash("sha256").update(`${process.env.ORBIT_SECRET!}:chat-text`).digest();
export const sealText = (s: string) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
};
export const openText = (v: unknown) => {
  if (typeof v !== "string" || !v) return "";
  try {
    const b = Buffer.from(v, "base64");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "";
  }
};
