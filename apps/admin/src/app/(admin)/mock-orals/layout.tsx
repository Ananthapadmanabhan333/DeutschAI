import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mock orals" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
