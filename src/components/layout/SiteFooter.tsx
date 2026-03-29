"use client";

import { useLocale } from "@/i18n/LocaleProvider";
import Link from "next/link";

export function SiteFooter() {
  const { t } = useLocale();
  return (
    <footer className="relative z-10 border-t border-line bg-paper">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-8 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-5">
          <p className="font-display text-xs uppercase tracking-[0.35em] text-ink">
            YONDER
          </p>
          <p className="mt-5 max-w-sm font-serif text-sm leading-relaxed text-stone">
            {t("footer_tagline")}
          </p>
        </div>
        <div className="md:col-span-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">
            {t("footer_explore")}
          </p>
          <ul className="mt-4 space-y-2.5 font-serif text-sm text-ink">
            <li>
              <Link
                href="/archive"
                className="transition hover:text-stone hover:underline hover:underline-offset-4"
              >
                {t("nav_archive")}
              </Link>
            </li>
            <li>
              <Link
                href="/narrative"
                className="transition hover:text-stone hover:underline hover:underline-offset-4"
              >
                {t("nav_narrative")}
              </Link>
            </li>
            <li>
              <Link
                href="/atelier"
                className="transition hover:text-stone hover:underline hover:underline-offset-4"
              >
                {t("nav_atelier")}
              </Link>
            </li>
          </ul>
        </div>
        <div className="flex flex-col justify-end md:col-span-4 md:text-right">
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-stone/90">
            © {new Date().getFullYear()} YONDER
          </p>
        </div>
      </div>
    </footer>
  );
}
