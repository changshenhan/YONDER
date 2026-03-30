"use client";

import { fetchPublicManifest } from "@/lib/public-manifest/fetch-manifest";
import { formatAddressShort } from "@/lib/format-address";
import { useLocale } from "@/i18n/LocaleProvider";
import {
  hasConfiguredStoragePublicBase,
  publicUrlForStorageKey,
} from "@/lib/storage/urls";
import { YONDER_EXPLORER_BASE } from "@/lib/contracts/config";
import { useEffect, useState } from "react";

export type PublicReadingPanelProps = {
  publicManifestCid: string;
  ownerAddress?: `0x${string}` | null;
  creatorAddress?: `0x${string}` | null;
};

export function PublicReadingPanel({
  publicManifestCid,
  ownerAddress,
  creatorAddress,
}: PublicReadingPanelProps) {
  const { locale, t } = useLocale();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const [plainText, setPlainText] = useState<string | null>(null);
  const [plainTextStorageKey, setPlainTextStorageKey] = useState<string | null>(
    null,
  );
  const [previewCid, setPreviewCid] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cid = publicManifestCid.trim();
    if (!cid) {
      setLoading(false);
      setError(t("pr_no_manifest_key"));
      setErrorHint(null);
      return;
    }

    void (async () => {
      setLoading(true);
      setError(null);
      setErrorHint(null);
      const url = publicUrlForStorageKey(cid);
      if (!url) {
        if (cancelled) return;
        setError(t("pr_bad_url"));
        setErrorHint(t("pr_bad_url_hint"));
        setPlainText(null);
        setLoading(false);
        return;
      }

      const m = await fetchPublicManifest(cid);
      if (cancelled) return;
      if (!m) {
        setError(t("pr_fetch_fail"));
        const u =
          url.length > 80 ? `${url.slice(0, 80)}…` : url;
        setErrorHint(t("pr_manifest_url_detail", { url: u }));
        setPlainText(null);
        setPlainTextStorageKey(null);
        setPreviewCid(null);
      } else {
        setPlainText(m.plainText);
        setPlainTextStorageKey(m.plainTextStorageKey ?? null);
        setPreviewCid(m.previewImageCid);
        setFileName(m.originalFileName);
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [publicManifestCid, locale, t]);

  if (!publicManifestCid.trim()) return null;

  const showGatewayFallback =
    !hasConfiguredStoragePublicBase() && Boolean(publicUrlForStorageKey(publicManifestCid.trim()));

  const articleLang = locale === "zh" ? "zh-Hans" : "en";

  return (
    <section
      className="mb-12 rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8"
      aria-label={t("pr_section_aria")}
    >
      <h2 className="text-center font-mono text-[10px] uppercase tracking-[0.45em] text-stone">
        {t("pr_title")}
      </h2>
      <p className="mt-2 text-center font-serif text-xs leading-relaxed text-stone/85">
        {t("pr_intro")}
      </p>

      {(ownerAddress || creatorAddress) && (
        <div className="mx-auto mt-5 max-w-lg rounded-xl border border-line bg-paper px-4 py-3 text-center">
          {ownerAddress && (
            <p className="font-serif text-xs leading-relaxed text-ink">
              <span className="text-stone">{t("archive_holder")}</span>
              <a
                href={`${YONDER_EXPLORER_BASE}/address/${ownerAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-emerald-800 underline-offset-4 hover:underline"
              >
                {formatAddressShort(ownerAddress)}
              </a>
            </p>
          )}
          {creatorAddress && (
            <p
              className={`font-serif text-xs leading-relaxed text-ink ${ownerAddress ? "mt-2" : ""}`}
            >
              <span className="text-stone">{t("archive_creator")}</span>
              <a
                href={`${YONDER_EXPLORER_BASE}/address/${creatorAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-emerald-800 underline-offset-4 hover:underline"
              >
                {formatAddressShort(creatorAddress)}
              </a>
            </p>
          )}
        </div>
      )}

      {showGatewayFallback && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-center font-serif text-[11px] leading-relaxed text-amber-900/85">
          {t("pr_gateway_hint")}
        </p>
      )}

      {loading && (
        <p className="mt-8 text-center font-serif text-sm text-stone">{t("pr_loading")}</p>
      )}

      {error && !loading && (
        <div className="mt-8 space-y-3 text-center">
          <p className="font-serif text-sm text-amber-900/90">{error}</p>
          {errorHint && (
            <p className="mx-auto max-w-xl font-serif text-[11px] leading-relaxed text-stone/80">
              {errorHint}
            </p>
          )}
        </div>
      )}

      {!loading && !error && plainText !== null && (
        <div className="mt-10 space-y-8">
          {fileName && (
            <p className="text-center font-mono text-[11px] text-stone">
              {t("pr_source_file")} {fileName}
            </p>
          )}

          {previewCid && !publicUrlForStorageKey(previewCid) && (
            <p className="text-center font-serif text-xs text-amber-900/75">
              {t("pr_preview_recorded")}
            </p>
          )}
          {plainTextStorageKey && publicUrlForStorageKey(plainTextStorageKey) && (
            <p className="text-center">
              <a
                href={publicUrlForStorageKey(plainTextStorageKey)}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="font-serif text-sm text-emerald-800 underline-offset-4 hover:underline"
              >
                {t("pr_txt_download")}
              </a>
            </p>
          )}
          {plainTextStorageKey && !publicUrlForStorageKey(plainTextStorageKey) && (
            <p className="text-center font-serif text-xs text-amber-900/75">
              {t("pr_txt_key_hint")}
            </p>
          )}
          {previewCid && publicUrlForStorageKey(previewCid) && (
            <div className="flex justify-center">
              <img
                src={publicUrlForStorageKey(previewCid)}
                alt={t("pr_preview_alt")}
                className="max-h-[min(50vh,420px)] max-w-full rounded-lg border border-line object-contain opacity-95"
                loading="lazy"
              />
            </div>
          )}

          <div className="relative mx-auto max-w-2xl">
            <div
              className="pointer-events-none absolute -left-1 top-0 hidden h-full w-px bg-gradient-to-b from-line via-line/50 to-transparent sm:block"
              aria-hidden
            />
            <div className="sm:pl-8">
              <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.35em] text-stone/70">
                {t("pr_body")}
              </p>
              <article
                className="rounded-xl border border-line bg-paper px-5 py-6 sm:px-8 sm:py-8"
                lang={articleLang}
              >
                <div className="font-serif text-[15px] leading-[1.9] tracking-[0.02em] text-ink sm:text-base">
                  {plainText.split("\n").map((para, i) => (
                    <p key={i} className="mb-5 last:mb-0 whitespace-pre-wrap break-words">
                      {para || "\u00a0"}
                    </p>
                  ))}
                </div>
              </article>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
