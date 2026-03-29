"use client";

import { YONDER_AURA_ABI, YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { YONDER_CHAIN_ID } from "@/lib/contracts/config";
import { useLocale } from "@/i18n/LocaleProvider";
import type { Locale } from "@/i18n/types";
import { ConnectKitButton } from "connectkit";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { useAccount, useReadContract } from "wagmi";

function NavLink({
  href,
  children,
  subtitle,
}: {
  href: string;
  children: ReactNode;
  subtitle: string;
}) {
  return (
    <Link
      href={href}
      className="group relative inline-flex flex-col gap-0.5 text-ink transition hover:text-stone"
    >
      <span className="font-display text-[11px] font-semibold uppercase tracking-[0.28em]">
        {children}
      </span>
      <span className="font-serif text-[11px] tracking-wide text-stone transition group-hover:text-ink/80">
        {subtitle}
      </span>
      <span
        className="pointer-events-none absolute -bottom-1 left-0 h-px w-0 bg-ink transition-all duration-300 ease-out group-hover:w-full"
        aria-hidden
      />
    </Link>
  );
}

export function SiteHeader() {
  const { address, isConnected } = useAccount();
  const { locale, setLocale, t } = useLocale();

  const { data: auraBalance } = useReadContract({
    address: YONDER_CONTRACT_ADDRESS,
    abi: YONDER_AURA_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: YONDER_CHAIN_ID,
    query: {
      enabled: Boolean(isConnected && address && YONDER_CONTRACT_ADDRESS),
    },
  });

  const balanceNum = useMemo(() => {
    if (auraBalance === undefined || auraBalance === null) return null;
    try {
      return Number(auraBalance as bigint);
    } catch {
      return null;
    }
  }, [auraBalance]);

  const langBtn = (code: Locale, label: string) => (
    <button
      type="button"
      onClick={() => setLocale(code)}
      className={`rounded-sm px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
        locale === code
          ? "bg-ink text-surface"
          : "text-stone hover:bg-line/80 hover:text-ink"
      }`}
      aria-pressed={locale === code}
    >
      {label}
    </button>
  );

  return (
    <header className="relative z-20 border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
        <Link
          href="/"
          className="font-display text-lg tracking-[0.42em] text-ink transition hover:opacity-80"
        >
          YONDER
        </Link>
        <nav
          className="flex flex-wrap items-center gap-x-10 gap-y-4 text-sm sm:gap-x-12"
          aria-label={t("nav_aria_main")}
        >
          <NavLink href="/archive" subtitle="Collection">
            {t("nav_archive")}
          </NavLink>
          <NavLink href="/narrative" subtitle="Lore">
            {t("nav_narrative")}
          </NavLink>
          <NavLink href="/atelier" subtitle="Forge">
            {t("nav_atelier")}
          </NavLink>

          <div
            className="flex items-center gap-0.5 rounded-sm border border-line bg-paper p-0.5"
            role="group"
            aria-label={t("lang_label")}
          >
            {langBtn("zh", t("lang_zh"))}
            {langBtn("en", t("lang_en"))}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {isConnected && balanceNum !== null && (
              <span
                className="rounded-sm border border-line bg-paper px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-ink"
                title={t("nav_balance_title")}
              >
                {balanceNum}
              </span>
            )}
            <div className="[&_button]:font-display [&_button]:text-[11px] [&_button]:uppercase [&_button]:tracking-[0.2em]">
              <ConnectKitButton />
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
