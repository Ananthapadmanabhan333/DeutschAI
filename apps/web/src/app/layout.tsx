import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";

import { ErrorTracking } from "@/components/error-tracking";
import { Providers } from "@/components/providers";

import "./globals.css";

const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "DeutschAI: German exam preparation", template: "%s | DeutschAI" },
  description:
    "Prepare for the German certificate your visa, job or university asks for, with explanations in English, Hindi, Malayalam, Tamil or Telugu.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F6F3" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1513" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
        <ErrorTracking />
      </body>
    </html>
  );
}
