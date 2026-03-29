"use client";

import {
  buildSecondaryMarketLegalHeader,
  secondaryMarketTermsPath,
} from "@/lib/legal/bundled-market-terms";
import { useLocale } from "@/i18n/LocaleProvider";
import type { LegalTermsAction, LegalTermsRole } from "@/lib/legal/terms-url";
import { downloadTextFile } from "@/lib/legal/transfer-deed";
import { useCallback, useEffect, useId, useRef, useState } from "react";

export type LegalTermsAckProps = {
  chainId: number;
  contractAddress: `0x${string}`;
  tokenId: bigint;
  role: LegalTermsRole;
  action: LegalTermsAction;
  onTradingAllowedChange: (allowed: boolean) => void;
  disabled?: boolean;
};

export function tradeLegalAckComplete(allowed: boolean): boolean {
  return allowed;
}

export function LegalTermsAck({
  chainId,
  contractAddress,
  tokenId,
  role,
  action,
  onTradingAllowedChange,
  disabled,
}: LegalTermsAckProps) {
  const { locale, t } = useLocale();
  const id = useId();
  const [acknowledged, setAcknowledged] = useState(false);
  const [downloadOk, setDownloadOk] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const attemptRef = useRef(0);

  const runDownload = useCallback(() => {
    attemptRef.current += 1;
    const myAttempt = attemptRef.current;
    setFetchError(null);
    setDownloadOk(false);
    setLoading(true);
    void (async () => {
      try {
        const path = secondaryMarketTermsPath(locale);
        const res = await fetch(path, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const body = await res.text();
        if (myAttempt !== attemptRef.current) return;
        const header = buildSecondaryMarketLegalHeader({
          chainId,
          contractAddress,
          tokenId,
          role,
          action,
          locale,
        });
        const full = `${header}${body}`;
        const safeAction = action.replace(/[^a-z0-9_-]/gi, "_");
        const lang = locale === "en" ? "en" : "zh";
        downloadTextFile(
          `yonder-secondary-market-legal-token-${tokenId.toString()}-${safeAction}-${lang}.txt`,
          full,
        );
        setDownloadOk(true);
      } catch {
        if (myAttempt !== attemptRef.current) return;
        setFetchError(t("legal_ack_fetch_fail"));
        setDownloadOk(false);
      } finally {
        if (myAttempt === attemptRef.current) {
          setLoading(false);
        }
      }
    })();
  }, [
    action,
    chainId,
    contractAddress,
    locale,
    role,
    t,
    tokenId,
  ]);

  useEffect(() => {
    setAcknowledged(false);
    runDownload();
  }, [runDownload]);

  const allowRef = useRef(onTradingAllowedChange);
  allowRef.current = onTradingAllowedChange;

  useEffect(() => {
    allowRef.current(downloadOk && acknowledged);
  }, [downloadOk, acknowledged]);

  useEffect(() => {
    return () => {
      allowRef.current(false);
    };
  }, []);

  return (
    <div className="space-y-4 rounded-lg border border-line bg-paper px-4 py-4">
      <p className="font-serif text-sm leading-relaxed text-stone">
        {t("legal_ack_intro")}
      </p>
      {fetchError && (
        <p className="font-serif text-sm text-red-700" role="alert">
          {fetchError}
        </p>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={runDownload}
        className="w-full rounded-lg border border-line bg-surface py-2 font-serif text-sm text-ink transition hover:bg-paper disabled:opacity-50"
      >
        {t("legal_ack_retry")}
      </button>
      <div className="flex items-start gap-3">
        <input
          id={`${id}-ack`}
          type="checkbox"
          checked={acknowledged}
          disabled={disabled || !downloadOk}
          onChange={(e) => setAcknowledged(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 rounded border-line bg-surface text-ember focus:ring-ink/20 disabled:opacity-50"
        />
        <label
          htmlFor={`${id}-ack`}
          className="cursor-pointer font-serif text-sm leading-snug text-stone"
        >
          {t("legal_ack_checkbox")}
        </label>
      </div>
      {loading && !fetchError && (
        <p className="font-serif text-xs text-stone/80">{t("legal_ack_loading")}</p>
      )}
    </div>
  );
}
