import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "DeutschAI Admin",
  description: "Internal content and operations console (in development).",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
