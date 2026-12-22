import { beforeAll, describe, expect, it } from "vitest";
import { CHAT_PART, chatEmail, chatName, chatParts, isChatPic } from "./chat-shared";

beforeAll(() => {
  process.env.ORBIT_SECRET = "test";
});

describe("owner chat", () => {
  it("takes real names, and nothing that could carry a message to a stranger's inbox", () => {
    for (const n of ["Ann", "José", "O'Neil", "Jean-Luc", "मोहित", "Mary Ann", "Jr."]) expect(chatName(n)).toBe(n);
    for (const n of ["", " ", "www.evil.com", "Win $500", "visit http://x.co", "a".repeat(41), "x\ny.z", 5]) expect(chatName(n)).toBe("");
  });
  it("takes one plain address", () => {
    expect(chatEmail(" Ann@Mail.co.in ")).toBe("ann@mail.co.in");
    for (const e of ["ann", "ann@mail", "a@b.co, c@d.co", "a@b.co\nBcc: x@y.co", "a..b@c.co", "<a@b.co>"]) expect(chatEmail(e)).toBe("");
  });
  it("shows only safe pictures in place", () => {
    expect(isChatPic("image/png")).toBe(true);
    for (const t of ["image/svg+xml", "text/html", "", "image/png;x"]) expect(isChatPic(t)).toBe(false);
  });
  it("splits big files into parts", () => {
    expect([1, CHAT_PART, CHAT_PART + 1].map(chatParts)).toEqual([1, 1, 2]);
  });
  it("a link opens only its own chat; text is sealed and comes back", async () => {
    const { chatOf, chatToken, sealText, openText } = await import("./chat-server");
    const a = chatToken("abcdefgh2345"), b = chatToken("abcdefgh2346");
    expect(chatOf(a)).toBe("abcdefgh2345");
    expect(a.split("-")[1]).not.toBe(b.split("-")[1]);
    for (const t of [`abcdefgh2346-${a.split("-")[1]}`, `${a}-x`, a.slice(0, -1), "", null, "abcdefgh2345"]) expect(chatOf(t)).toBeNull();
    const s = sealText("hello 👋");
    expect(s).not.toContain("hello");
    expect(openText(s)).toBe("hello 👋");
    expect(openText(s.slice(0, -4) + "AAAA")).toBe("");
  });
  it("escapes what people type in emails", async () => {
    const { mailHtml } = await import("./mail");
    expect(mailHtml({ title: "<b>x</b>", lines: ["<img src=x>"], button: ["Go", "https://a.b/"], foot: "" })).not.toMatch(/<b>x|<img/);
  });
});
