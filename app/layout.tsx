import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JSONForge — JSON Formatter, Validator & Diff Tool",
  description:
    "Format, validate, explore and compare JSON — with exact error line + column, syntax highlighting, a collapsible tree view and a proper diff. Free, no sign-up, 100% client-side.",
  keywords: [
    "json formatter",
    "json validator",
    "json beautifier",
    "json minifier",
    "json diff",
    "json compare",
    "json tree viewer",
    "json parser",
    "json lint",
    "pretty print json",
  ],
  openGraph: {
    title: "JSONForge — JSON Formatter, Validator & Diff Tool",
    description:
      "Paste messy JSON, get it formatted, validated and diffed — with exact error locations and a tree explorer. Free, no sign-up, nothing uploaded.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
