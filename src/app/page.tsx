"use client";

import { useLocale } from "@/i18n/LocaleProvider";
import Image from "next/image";
import Link from "next/link";

const IMG = {
  /** 原版：丝绒墙珠宝展线 — 主 Hero，最贴近拍卖行高珠厅 */
  hero: "/images/home-hero-jewelry-gallery.png",
  /** 原版：丝绒上的戒指 — 「工坊」卡 */
  cardForge: "/images/home-card-jewel-ring.png",
  /** 原版：展柜青花瓷 — 「归档」卡 */
  cardArchive: "/images/home-card-porcelain-vase.png",
} as const;

export default function HomePage() {
  const { t } = useLocale();

  return (
    <div className="relative flex flex-1 flex-col">
      {/* Hero：横版展廊全宽底图 + 左侧渐变叠字（与拍卖行首屏一致） */}
      <section className="relative min-h-[min(78vh,560px)] border-b border-line">
        <Image
          src={IMG.hero}
          alt=""
          fill
          priority
          className="object-cover object-[center_35%] sm:object-center"
          sizes="100vw"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/12"
          aria-hidden
        />
        <div className="relative z-10 mx-auto flex min-h-[min(78vh,560px)] max-w-6xl flex-col justify-end px-5 pb-16 pt-28 sm:px-8 sm:pb-20 sm:pt-32 md:justify-center md:pb-24 md:pt-24">
          <p className="font-mono text-[10px] uppercase tracking-[0.45em] text-white/65">
            YONDER · Base Sepolia
          </p>
          <h1 className="mt-6 max-w-2xl text-balance font-display text-[clamp(1.75rem,4.2vw,3rem)] font-normal leading-[1.12] tracking-tight text-white">
            {t("home_hero_title")}
          </h1>
          <p className="mt-6 max-w-xl font-serif text-lg leading-relaxed text-white/85 sm:text-xl">
            {t("home_subtitle")}
          </p>
          <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link
              href="/atelier"
              className="inline-flex items-center justify-center border border-white bg-white px-10 py-3.5 font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-ink transition hover:bg-white/90"
            >
              {t("home_cta_forge_1")}
            </Link>
            <Link
              href="/archive"
              className="inline-flex items-center justify-center border border-white/70 bg-transparent px-10 py-3.5 font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-white transition hover:border-white hover:bg-white/10"
            >
              {t("home_cta_archive_1")}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <h2 className="font-display text-xs font-semibold uppercase tracking-[0.38em] text-stone">
          {t("home_explore")}
        </h2>
        <div className="mt-10 grid gap-px bg-line md:grid-cols-2">
          <Link
            href="/atelier"
            className="group relative bg-surface p-0 transition hover:bg-paper"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-line">
              <Image
                src={IMG.cardForge}
                alt=""
                fill
                className="object-cover object-center transition duration-500 group-hover:scale-[1.02]"
                sizes="(max-width:768px) 100vw, 50vw"
              />
            </div>
            <div className="border-t border-line p-8 sm:p-10">
              <h3 className="font-display text-xl tracking-wide text-ink sm:text-2xl">
                {t("nav_atelier")}
              </h3>
              <p className="mt-4 max-w-md font-serif leading-relaxed text-stone">
                {t("home_feature_forge")}
              </p>
              <span className="mt-8 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-ink transition group-hover:gap-3">
                {t("home_cta_forge_2")}
                <span aria-hidden>→</span>
              </span>
            </div>
          </Link>
          <Link
            href="/archive"
            className="group relative bg-surface p-0 transition hover:bg-paper"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-line">
              <Image
                src={IMG.cardArchive}
                alt=""
                fill
                className="object-cover object-center transition duration-500 group-hover:scale-[1.02]"
                sizes="(max-width:768px) 100vw, 50vw"
              />
            </div>
            <div className="border-t border-line p-8 sm:p-10">
              <h3 className="font-display text-xl tracking-wide text-ink sm:text-2xl">
                {t("nav_archive")}
              </h3>
              <p className="mt-4 max-w-md font-serif leading-relaxed text-stone">
                {t("home_feature_archive")}
              </p>
              <span className="mt-8 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-ink transition group-hover:gap-3">
                {t("home_cta_archive_2")}
                <span aria-hidden>→</span>
              </span>
            </div>
          </Link>
        </div>
      </section>

      <p className="pb-16 text-center font-mono text-[9px] uppercase tracking-[0.38em] text-stone/60">
        {t("home_footer_tags")}
      </p>
    </div>
  );
}
