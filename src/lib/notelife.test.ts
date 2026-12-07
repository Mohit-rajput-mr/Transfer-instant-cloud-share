import { describe, expect, it } from "vitest";
import { noteLife } from "./limits";

describe("how long a note may stay (owner 2026-12-07)", () => {
  it("signed out: up to 30 min", () => {
    expect(noteLife(30, "guest")).toBe(30);
    expect(noteLife(240, "guest")).toBe(30);
    expect(noteLife(undefined, "guest")).toBe(30);
  });
  it("logged in (free): up to 1 h, 1 h by default", () => {
    expect(noteLife(60, "free")).toBe(60);
    expect(noteLife(240, "free")).toBe(60);
    expect(noteLife(30, "free")).toBe(30);
    expect(noteLife(undefined, "free")).toBe(60);
  });
  it("Pro / Business: up to 4 h, never more", () => {
    expect(noteLife(240, "paid")).toBe(240);
    expect(noteLife(480, "paid")).toBe(60);
    expect(noteLife(120, "paid")).toBe(60);
    expect(noteLife(5, "guest")).toBe(5);
    expect(noteLife(10, "free")).toBe(10);
  });
});
