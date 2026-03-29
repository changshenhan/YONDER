"use client";

import { useLocale } from "@/i18n/LocaleProvider";
import { useAccount } from "wagmi";
import { useId, useState, type ReactNode } from "react";

export type AuraMintState = {
  onMint: () => void;
  isSigning: boolean;
  isConfirming: boolean;
  isSuccess: boolean;
  txHash?: `0x${string}`;
  errorMessage: string | null;
  errorDetail?: string | null;
  contractMissing?: boolean;
};

export type AuraContractProps = {
  originalSha256Hex: string;
  ipfsCid: string;
  ivBase64: string;
  anchoredAt?: Date | string;
  onRitualAckChange?: (acknowledged: boolean) => void;
  mint?: AuraMintState;
  renderMintAction?: (canMint: boolean) => ReactNode;
  skipKeyStorageAck?: boolean;
};

function formatRitualTimestamp(
  input: Date | string,
  locale: "zh" | "en",
): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) {
    return String(input);
  }
  return d.toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
    dateStyle: "full",
    timeStyle: "medium",
    hour12: false,
  });
}

const ETH_SEPOLIA_EXPLORER_TX = "https://sepolia.etherscan.io/tx";

export function AuraContract({
  originalSha256Hex,
  ipfsCid,
  ivBase64,
  anchoredAt,
  onRitualAckChange,
  mint,
  renderMintAction,
  skipKeyStorageAck = false,
}: AuraContractProps) {
  const { locale, t } = useLocale();
  const { address, isConnected } = useAccount();
  const ackId = useId();
  const [keyAck, setKeyAck] = useState(false);

  const [ritualAnchor] = useState(() =>
    anchoredAt === undefined
      ? new Date()
      : typeof anchoredAt === "string"
        ? new Date(anchoredAt)
        : anchoredAt,
  );
  const ritualTime = formatRitualTimestamp(ritualAnchor, locale);

  const toggleAck = (next: boolean) => {
    setKeyAck(next);
    onRitualAckChange?.(next);
  };

  const canMint = skipKeyStorageAck ? true : keyAck;

  const mintDisabled =
    !canMint ||
    !!mint?.contractMissing ||
    mint?.isSigning ||
    mint?.isConfirming ||
    mint?.isSuccess;

  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-8 shadow-sm sm:px-8">
        <h2 className="font-display text-center text-[11px] font-semibold uppercase tracking-[0.45em] text-ink sm:text-xs">
          YONDER GENESIS CONTRACT
        </h2>

        <dl className="mt-8 space-y-5 font-serif text-sm leading-relaxed text-ink">
          <div>
            <dt className="text-[11px] uppercase tracking-[0.2em] text-stone">
              originalSha256Hex
            </dt>
            <dd className="mt-1.5 break-all font-mono text-[11px] leading-snug text-ink/90">
              {originalSha256Hex}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.2em] text-stone">
              ipfsCid
            </dt>
            <dd className="mt-1.5 break-all font-mono text-[11px] leading-snug text-ink/90">
              {ipfsCid}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.2em] text-stone">
              ivBase64
            </dt>
            <dd className="mt-1.5 break-all font-mono text-[11px] leading-snug text-ink/90">
              {ivBase64}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-[0.2em] text-stone">
              {t("aura_wallet_connect")}
            </dt>
            <dd className="mt-1.5 break-all font-mono text-[11px] text-ember">
              {isConnected && address
                ? address
                : t("aura_wallet_disconnected")}
            </dd>
          </div>
        </dl>

        <p className="mt-8 border-t border-line pt-6 font-serif text-sm leading-[1.85] text-stone">
          {t("aura_witness", { hash: originalSha256Hex, time: ritualTime })}
        </p>

        {!skipKeyStorageAck && (
          <div className="mt-8 flex items-start gap-3 rounded-lg border border-line bg-paper px-3 py-3">
            <input
              id={ackId}
              type="checkbox"
              checked={keyAck}
              disabled={!!mint && (mint.isSigning || mint.isConfirming)}
              onChange={(e) => toggleAck(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 rounded border-line bg-surface text-ember focus:ring-ink/20 disabled:opacity-50"
            />
            <label
              htmlFor={ackId}
              className="cursor-pointer font-serif text-sm leading-snug text-stone"
            >
              {t("aura_key_ack")}
            </label>
          </div>
        )}

        {mint ? (
          <div className="mt-8 flex flex-col items-stretch gap-4">
            {mint.contractMissing && (
              <p className="text-center font-serif text-sm text-stone">
                {t("aura_contract_missing")}
              </p>
            )}

            <button
              type="button"
              disabled={mintDisabled || !isConnected}
              onClick={() => mint.onMint()}
              className="w-full rounded-lg border border-ink bg-ink py-3.5 font-display text-xs uppercase tracking-[0.35em] text-surface transition enabled:hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {mint.isSigning
                ? t("aura_mint_signing")
                : mint.isConfirming
                  ? t("aura_mint_confirming")
                  : t("aura_mint_cta")}
            </button>

            {!skipKeyStorageAck &&
              !canMint &&
              !mint.isSigning &&
              !mint.contractMissing && (
                <p className="text-center font-serif text-xs text-stone">
                  {t("aura_mint_need_ack")}
                </p>
              )}

            {mint.isConfirming && (
              <div
                className="flex flex-col items-center gap-3 py-2"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-ember/25 border-t-ember/90"
                    aria-hidden
                  />
                  <span className="font-serif text-sm text-ember/90">
                    {t("aura_mint_progress")}
                  </span>
                </div>
              </div>
            )}

            {mint.errorMessage && (
              <div
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-center"
                role="alert"
              >
                <p className="font-serif text-sm leading-relaxed text-red-950">
                  {mint.errorMessage}
                </p>
                {mint.errorDetail?.trim() && (
                  <p className="mt-3 break-all text-left font-mono text-[10px] leading-relaxed text-red-800/90">
                    {mint.errorDetail}
                  </p>
                )}
              </div>
            )}

            {mint.isSuccess && mint.txHash && (
              <div className="space-y-3 rounded-lg border border-line bg-paper px-4 py-4 text-center">
                <p className="font-serif text-sm text-ink">
                  {t("aura_mint_success")}
                </p>
                <p className="break-all font-mono text-[11px] text-stone">
                  {mint.txHash}
                </p>
                <a
                  href={`${ETH_SEPOLIA_EXPLORER_TX}/${mint.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-serif text-sm text-ember underline-offset-4 transition hover:text-ink hover:underline"
                >
                  {t("aura_mint_explorer")}
                </a>
              </div>
            )}
          </div>
        ) : (
          renderMintAction && (
            <div className="mt-8 flex flex-col items-stretch gap-2">
              {renderMintAction(canMint)}
              {!skipKeyStorageAck && !canMint && (
                <p className="text-center font-serif text-xs text-stone">
                  {t("aura_mint_need_ack")}
                </p>
              )}
            </div>
          )
        )}
    </div>
  );
}
