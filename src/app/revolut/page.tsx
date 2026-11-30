import type { Metadata, Viewport } from "next";
import Dashboard from "./Dashboard";
import "./revolut.css";

export const metadata: Metadata = {
  title: "Revolut",
  description: "Revolut-style mobile banking UI — demo.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Revolut", statusBarStyle: "black-translucent" },
  icons: { apple: [{ url: "/revolut/icon.png", sizes: "180x180" }] },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function Page() {
  return <Dashboard />;
}
