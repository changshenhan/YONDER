import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "藏品 — YONDER",
  description: "悬浮于虚空中的灵光碑文。",
};

export default function ArchiveLayout({ children }: { children: ReactNode }) {
  return children;
}
