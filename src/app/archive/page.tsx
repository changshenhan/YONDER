"use client";

import { AuraCard } from "@/components/archive/AuraCard";
import {
  EditorialBannerImage,
  EditorialPageHeader,
  EditorialPageLayout,
} from "@/components/layout/EditorialPageLayout";
import { YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { useLocale } from "@/i18n/LocaleProvider";
import { useCallback, useMemo, useState } from "react";

function parseTokenIds(input: string): bigint[] {
  return input
    .split(/[\s,，;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      try {
        return BigInt(s);
      } catch {
        return null;
      }
    })
    .filter((v): v is bigint => v !== null && v > BigInt(0));
}

export default function ArchivePage() {
  const { t } = useLocale();
  const [rawInput, setRawInput] = useState("");
  const [tokenIds, setTokenIds] = useState<bigint[]>([]);

  const addPreview = useCallback(() => {
    const next = parseTokenIds(rawInput);
    if (next.length === 0) return;
    setTokenIds((prev) => {
      const merged = [...prev];
      for (const id of next) {
        if (!merged.some((x) => x === id)) merged.push(id);
      }
      return merged.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    });
    setRawInput("");
  }, [rawInput]);

  const removeId = useCallback((id: bigint) => {
    setTokenIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const hasContract = useMemo(
    () => Boolean(YONDER_CONTRACT_ADDRESS),
    [],
  );

  return (
    <EditorialPageLayout
      maxWidth="6xl"
      header={
        <EditorialPageHeader
          eyebrow={t("archive_eyebrow")}
          title={t("archive_title")}
          intro={t("archive_intro")}
        />
      }
      banner={<EditorialBannerImage src="/images/editorial-library-study.png" />}
    >
      {!hasContract && (
        <p className="mb-10 rounded-sm border border-line bg-paper px-4 py-3 text-center font-serif text-sm text-stone">
          {t("archive_contract_missing")}
        </p>
      )}

      <section className="mb-14 border border-line bg-paper/80 p-6 sm:p-8">
        <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.38em] text-stone">
          {t("archive_section_inquiry")}
        </h2>
        <label
          htmlFor="token-preview"
          className="mt-6 block font-serif text-sm font-medium text-ink"
        >
          {t("archive_label_token")}
        </label>
        <p className="mt-1 font-serif text-xs text-stone/90">
          {t("archive_hint_token")}
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <input
            id="token-preview"
            type="text"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addPreview();
            }}
            placeholder={t("archive_placeholder_token")}
            className="min-w-0 flex-1 rounded-sm border border-line bg-surface px-4 py-3 font-mono text-sm text-ink placeholder:text-stone/45 focus:border-ink/50 focus:outline-none focus:ring-1 focus:ring-ink/10"
          />
          <button
            type="button"
            onClick={addPreview}
            disabled={!rawInput.trim()}
            className="shrink-0 rounded-sm border border-ink bg-ink px-8 py-3 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-surface transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("archive_add")}
          </button>
        </div>

        {tokenIds.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2 border-t border-line/80 pt-6">
            {tokenIds.map((id) => (
              <li key={id.toString()}>
                <button
                  type="button"
                  onClick={() => removeId(id)}
                  className="group inline-flex items-center gap-2 rounded-sm border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink transition hover:border-stone/40 hover:bg-paper"
                  title={t("archive_remove_title")}
                >
                  #{id.toString()}
                  <span className="text-stone group-hover:text-red-700">×</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {tokenIds.length === 0 ? (
        <div className="rounded-sm border border-dashed border-line bg-paper/50 px-6 py-16 text-center">
          <p className="font-serif text-sm italic text-stone/80">
            {t("archive_grid_empty")}
          </p>
        </div>
      ) : (
        <>
          <div className="mb-8 border-t border-line pt-10">
            <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-stone">
              {t("archive_title")}
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-10 sm:grid-cols-2 sm:gap-x-12 sm:gap-y-14 lg:grid-cols-3 lg:gap-x-10">
            {tokenIds.map((id) => (
              <li key={id.toString()} className="flex justify-center">
                <AuraCard tokenId={id} />
              </li>
            ))}
          </ul>
        </>
      )}
    </EditorialPageLayout>
  );
}
