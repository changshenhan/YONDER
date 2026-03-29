"use client";

import {
  EditorialBannerImage,
  EditorialPageHeader,
  EditorialPageLayout,
} from "@/components/layout/EditorialPageLayout";
import { useLocale } from "@/i18n/LocaleProvider";
import Link from "next/link";

export default function NarrativePage() {
  const { t } = useLocale();
  return (
    <EditorialPageLayout
      maxWidth="3xl"
      header={
        <EditorialPageHeader
          eyebrow={t("narrative_eyebrow")}
          title={t("narrative_title")}
          align="left"
        />
      }
      banner={<EditorialBannerImage src="/images/editorial-bridge-lore.png" />}
    >
      <div className="border-l-2 border-ink/10 pl-7 md:pl-9">
        <div className="space-y-8 font-serif text-[17px] leading-[1.9] tracking-[0.01em] text-ink/90 md:text-lg md:leading-[2]">
          <p>{t("narrative_p1")}</p>
          <p>{t("narrative_p2")}</p>
        </div>
      </div>

      <p className="mt-16 border-t border-line pt-10 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-display text-[11px] uppercase tracking-[0.28em] text-ink underline decoration-line underline-offset-[6px] transition hover:text-stone"
        >
          {t("narrative_back")}
        </Link>
      </p>
    </EditorialPageLayout>
  );
}
