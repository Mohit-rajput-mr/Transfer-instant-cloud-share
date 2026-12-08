import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowLeft } from "react-icons/lu";
import "../account.css";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Log in", description: "Log in or sign up to Orbi Transfer: 1-hour files and notes, workspaces that never close, Pro and Business.", robots: { index: false, follow: true } };

// why someone was sent to log in (?why=…): one clear line, so the page never appears without context (owner 2026-12-08)
const WHY: Record<string, [string, string]> = {
  workspace: ["Log in to keep your workspace", "Without an account a workspace closes after 4 hours, with everything in it. Log in, go back, and press Keep it: it stays on your account for good."],
  notes: ["Log in for 1-hour notes", "Signed out, a note lasts up to 30 minutes. With a free account it can stay 1 hour. Nothing about your privacy changes: you can still post as anyone, or stay anonymous."],
  files: ["Log in for 1-hour files", "Signed out, a file lasts up to 30 minutes. With a free account it can stay 1 hour. Your files stay just as private, and you can still send anonymously."],
  pro: ["Log in, then pick Pro", "Pro and Business live on an account: log in first (free), then upgrade any time."],
};

export default async function Login({ searchParams }: { searchParams: Promise<{ why?: string }> }) {
  const why = WHY[(await searchParams).why ?? ""];
  return (
    <main className="doc">
      <Link href="/" className="doc-logo" aria-label="Orbi Transfer home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/lockup.svg" alt="Orbi Transfer" width={220} height={32} />
      </Link>
      <Link className="back glyph" href="/"><LuArrowLeft aria-hidden />Back to the void</Link>
      <h1 className="wide" style={{ marginTop: 24 }}>Account</h1>
      {why && (
        <div className="login-why" role="note">
          <b>{why[0]}</b>
          <span>{why[1]}</span>
        </div>
      )}
      <p>Sending stays free and needs no account. A free account adds 1-hour files and notes and workspaces that never close, and it follows you to every device. Pro and Business add more.</p>
      <LoginForm />
    </main>
  );
}
