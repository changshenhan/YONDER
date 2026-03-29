import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "原文解密 — YONDER",
  description: "上传密钥包解密所持文稿原件。",
};

export default function ArchiveAuraLayout({ children }: { children: ReactNode }) {
  return children;
}
