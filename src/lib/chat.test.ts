import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { chatStay, leaveChat, openChat } from "./chat";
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
    const { chatOf, chatToken } = await import("./chat-server");
    const { sealText, openText } = await import("./chat-seal");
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

describe("the way to the chat page", () => {
  const click = (o = {}) => ({ preventDefault: vi.fn(), ...o });
  afterEach(() => {
    chatStay.busy = () => false;
    vi.unstubAllGlobals();
  });
  it("opens in this tab, and Close goes back to the page before", () => {
    const back = vi.fn(), open = vi.fn(), home = vi.fn(), e = click();
    vi.stubGlobal("window", { open, history: { back } });
    openChat(e);
    expect(e.preventDefault).not.toHaveBeenCalled();
    leaveChat(home);
    expect([back.mock.calls.length, home.mock.calls.length, open.mock.calls.length]).toEqual([1, 0, 0]);
    leaveChat(home); // opened by its address: nothing to go back to
    expect([back.mock.calls.length, home.mock.calls.length]).toEqual([1, 1]);
  });
  it("opens in a new tab while a file is still being saved, unless the browser blocks that", () => {
    const open = vi.fn(() => ({}) as unknown), a = click(), b = click();
    vi.stubGlobal("window", { open });
    chatStay.busy = () => true;
    openChat(a);
    expect(a.preventDefault).toHaveBeenCalled();
    open.mockReturnValue(null);
    openChat(b);
    expect(b.preventDefault).not.toHaveBeenCalled();
  });
});
