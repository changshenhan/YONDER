import type { Metadata } from "next";
import { Cormorant_Garamond, Cinzel } from "next/font/google";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { Web3Provider } from "@/components/providers/Web3Provider";
import { AmbientBackdrop } from "@/components/layout/AmbientBackdrop";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const cinzel = Cinzel({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cinzel",
  display: "swap",
});

export const metadata: Metadata = {
  title: "YONDER — digital luxury on-chain",
  description:
    "Minimal, on-chain, collectible digital luxury. Ethereum Sepolia.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${cinzel.variable}`}>
      <body className="font-serif">
        <Web3Provider>
          <LocaleProvider>
            <AmbientBackdrop />
            <div className="relative flex min-h-screen flex-col">
              <SiteHeader />
              <main className="relative z-10 flex flex-1 flex-col">{children}</main>
              <SiteFooter />
            </div>
          </LocaleProvider>
        </Web3Provider>
      </body>
    </html>
  );
}
