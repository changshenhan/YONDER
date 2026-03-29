import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "工坊 — YONDER",
  description: "在本地加密作品并发布至 IPFS。",
};

export default function AtelierLayout({ children }: { children: ReactNode }) {
  return children;
}
