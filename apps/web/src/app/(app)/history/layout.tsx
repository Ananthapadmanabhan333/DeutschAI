import type { Metadata } from "next";

export const metadata: Metadata = { title: "Learning history" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
