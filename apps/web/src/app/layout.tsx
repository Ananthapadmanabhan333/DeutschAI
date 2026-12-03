import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "DeutschAI",
  description: "German exam preparation for adults moving to Germany (in development).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
