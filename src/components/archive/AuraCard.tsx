"use client";

import { YONDER_AURA_ABI, YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { YONDER_CHAIN_ID } from "@/lib/contracts/config";
import { useLocale } from "@/i18n/LocaleProvider";
import Link from "next/link";
import { useReadContract } from "wagmi";

export type AuraCardProps = {
  tokenId: bigint;
};

function truncateCid(cid: string, head = 10, tail = 4): string {
  if (cid.length <= head + tail + 1) return cid;
  return `${cid.slice(0, head)}…${cid.slice(-tail)}`;
}

function shaPrefix(hex: string, len = 8): string {
  const s = hex.startsWith("0x") ? hex.slice(2) : hex;
  return s.slice(0, len).toUpperCase();
}

export function AuraCard({ tokenId }: AuraCardProps) {
  const { t } = useLocale();
  const enabled = !!YONDER_CONTRACT_ADDRESS && tokenId > BigInt(0);

  const { data, error, isLoading, isFetching } = useReadContract({
    address: YONDER_CONTRACT_ADDRESS,
    abi: YONDER_AURA_ABI,
    functionName: "getAura",
    args: [tokenId],
    chainId: YONDER_CHAIN_ID,
    query: {
      enabled,
      retry: false,
    },
  });

  const aura = data as
    | {
        originalSha256: string;
        ipfsCid: string;
        iv: string;
        publicManifestCid: string;
        creator: `0x${string}`;
      }
    | undefined;

  const busy = isLoading || isFetching;

  if (!YONDER_CONTRACT_ADDRESS) {
    return (
      <article className="flex aspect-[3/4] w-full max-w-sm items-center justify-center rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <p className="text-center font-serif text-sm text-stone">
          {t("aura_card_contract")}
        </p>
      </article>
    );
  }

  return (
    <article
      className="group relative aspect-[3/4] w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
    >
      <div
        className="pointer-events-none absolute inset-[-35%] z-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        aria-hidden
      >
        <div
          className="absolute inset-0 animate-[spin_32s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0%,rgba(251,191,36,0.14)_18%,transparent_40%,rgba(245,158,11,0.1)_62%,transparent_78%,rgba(251,191,36,0.11)_92%,transparent_100%)] blur-3xl [animation-direction:reverse]"
        />
        <div className="absolute inset-[18%] rounded-full bg-gradient-to-br from-amber-500/20 via-transparent to-amber-600/10 blur-2xl" />
      </div>

      <div className="relative z-10 flex h-full min-h-0 flex-col p-6">
        <p className="font-mono text-[9px] uppercase tracking-[0.35em] text-stone/70">
          token #{tokenId.toString()}
        </p>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          {busy && (
            <div className="space-y-3">
              <div className="mx-auto h-8 w-8 animate-pulse rounded-full border border-ember/20 border-t-ember/60" />
              <p className="font-serif text-xs text-stone">{t("aura_card_loading")}</p>
            </div>
          )}

          {!busy && error && (
            <p className="max-w-[14rem] font-serif text-sm leading-relaxed text-stone">
              {t("aura_card_void")}
            </p>
          )}

          {!busy && !error && aura && (
            <>
              <span className="font-display text-4xl font-medium tracking-[0.2em] text-ink sm:text-5xl">
                {shaPrefix(aura.originalSha256)}
              </span>
              <p className="mt-6 max-w-[90%] font-mono text-[10px] leading-relaxed text-stone opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                {truncateCid(aura.ipfsCid)}
              </p>
            </>
          )}

          {!busy && !error && !aura && (
            <p className="max-w-[14rem] font-serif text-xs leading-relaxed text-stone">
              {t("aura_card_no_data")}
            </p>
          )}
        </div>

        <div className="mt-auto border-t border-line pt-4">
          <Link
            href={`/archive/${tokenId.toString()}`}
            className="block w-full rounded-lg border border-ink bg-ink py-2.5 text-center font-display text-[10px] uppercase tracking-[0.2em] text-surface transition hover:bg-ink/90"
          >
            {t("aura_card_cta")}
          </Link>
          <p className="mt-2 text-center font-serif text-[10px] text-stone/80">
            {t("aura_card_hint")}
          </p>
        </div>
      </div>
    </article>
  );
}
