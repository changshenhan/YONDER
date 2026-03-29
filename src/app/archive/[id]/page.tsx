"use client";

import { MarketplacePanel } from "@/components/archive/MarketplacePanel";
import { PublicReadingPanel } from "@/components/archive/PublicReadingPanel";
import { SovereignDashboard } from "@/components/archive/SovereignDashboard";
import { YONDER_AURA_ABI, YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { YONDER_CHAIN_ID } from "@/lib/contracts/config";
import { formatAddressShort } from "@/lib/format-address";
import { useLocale } from "@/i18n/LocaleProvider";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { useReadContract } from "wagmi";

export default function ArchiveAuraPage() {
  const { t } = useLocale();
  const params = useParams();
  const rawId = typeof params.id === "string" ? params.id : "";

  const tokenId = useMemo(() => {
    try {
      const n = BigInt(rawId || "0");
      return n > BigInt(0) ? n : null;
    } catch {
      return null;
    }
  }, [rawId]);

  const enabled = !!YONDER_CONTRACT_ADDRESS && tokenId !== null;

  const { data: auraData, error: readError, isLoading: isReadingAura } =
    useReadContract({
      address: YONDER_CONTRACT_ADDRESS,
      abi: YONDER_AURA_ABI,
      functionName: "getAura",
      args: tokenId !== null ? [tokenId] : undefined,
      chainId: YONDER_CHAIN_ID,
      query: {
        enabled: enabled && tokenId !== null,
        retry: false,
      },
    });

  const { data: ownerAddress, isLoading: isReadingOwner } = useReadContract({
    address: YONDER_CONTRACT_ADDRESS,
    abi: YONDER_AURA_ABI,
    functionName: "ownerOf",
    args: tokenId !== null ? [tokenId] : undefined,
    chainId: YONDER_CHAIN_ID,
    query: {
      enabled: enabled && tokenId !== null,
      retry: false,
    },
  });

  const aura = auraData as
    | {
        originalSha256: string;
        ipfsCid: string;
        iv: string;
        publicManifestCid: string;
        creator: `0x${string}`;
      }
    | undefined;

  const owner = ownerAddress as `0x${string}` | undefined;
  const ETH_SEPOLIA_ADDR = "https://sepolia.etherscan.io/address";

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-5 py-12 sm:px-8 sm:py-16">
      <nav className="mb-10">
        <Link
          href="/archive"
          className="font-serif text-sm text-stone transition hover:text-ink"
        >
          {t("archive_back")}
        </Link>
      </nav>

      <header className="mb-10 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.45em] text-stone">
          archive · token #{rawId || "—"}
        </p>
        <h1 className="mt-3 font-display text-2xl tracking-tight text-ink sm:text-3xl">
          {t("archive_detail_title")}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-stone">
          {t("archive_detail_intro")}
        </p>
        {enabled && aura && tokenId !== null && !aura.publicManifestCid?.trim() && (
          <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-line bg-surface px-5 py-4 text-left shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-stone">
              {t("archive_onchain_id")}
            </p>
            {isReadingOwner ? (
              <p className="mt-2 font-serif text-sm text-stone">{t("archive_reading_owner")}</p>
            ) : owner ? (
              <p className="mt-2 font-serif text-sm leading-relaxed text-ink">
                <span className="text-stone">{t("archive_holder")}</span>
                <a
                  href={`${ETH_SEPOLIA_ADDR}/${owner}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1 font-mono text-[12px] text-emerald-800 underline-offset-4 hover:underline"
                >
                  {formatAddressShort(owner)}
                </a>
              </p>
            ) : null}
            <p className="mt-2 font-serif text-sm leading-relaxed text-ink">
              <span className="text-stone">{t("archive_creator")}</span>
              <a
                href={`${ETH_SEPOLIA_ADDR}/${aura.creator}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-1 font-mono text-[12px] text-emerald-800 underline-offset-4 hover:underline"
              >
                {formatAddressShort(aura.creator)}
              </a>
            </p>
          </div>
        )}
      </header>

      {!YONDER_CONTRACT_ADDRESS && (
        <p className="mb-8 text-center font-serif text-sm text-stone">
          {t("archive_contract_env_missing")}
        </p>
      )}

      {tokenId === null && (
        <p className="text-center font-serif text-sm text-stone">
          {t("archive_invalid_token")}
        </p>
      )}

      {enabled && isReadingAura && (
        <p className="text-center font-serif text-sm text-stone">{t("archive_loading")}</p>
      )}

      {enabled && !isReadingAura && readError && (
        <p className="text-center font-serif text-sm text-stone">
          {t("archive_no_record")}
        </p>
      )}

      {enabled && aura && tokenId !== null && (
        <>
          <SovereignDashboard
            visible
            tokenId={tokenId}
            originalSha256Hex={aura.originalSha256}
          />

          {aura.publicManifestCid?.trim() && (
            <PublicReadingPanel
              publicManifestCid={aura.publicManifestCid}
              ownerAddress={owner}
              creatorAddress={aura.creator}
            />
          )}

          <section className="mb-12" aria-label="marketplace">
            <h2 className="mb-4 text-center font-mono text-[10px] uppercase tracking-[0.4em] text-stone">
              marketplace
            </h2>
            <MarketplacePanel tokenId={tokenId} />
          </section>
        </>
      )}
    </div>
  );
}
