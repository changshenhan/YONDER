"use client";

import { YONDER_AURA_ABI, YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { YONDER_CHAIN_ID } from "@/lib/contracts/config";
import { formatAddressShort } from "@/lib/format-address";
import { useLocale } from "@/i18n/LocaleProvider";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getContractEvents } from "viem/actions";
import { useChainId, usePublicClient } from "wagmi";

export type SovereignDashboardProps = {
  visible: boolean;
  tokenId: bigint;
  originalSha256Hex: string;
};

function normalizeHexDisplay(h: string): string {
  const x = h.trim().toLowerCase().replace(/^0x/i, "");
  if (x.length < 6) return `0x${x.padEnd(6, "0")}`;
  return `0x${x.slice(0, 6)}`;
}

type TimelineRow = {
  id: string;
  blockNumber: bigint;
  logIndex: number;
  ts: number | null;
  title: string;
  detail: string;
};

const ETH_SEPOLIA_EXPLORER = "https://sepolia.etherscan.io";

function formatWei(wei: bigint): string {
  const n = Number(wei) / 1e18;
  if (!Number.isFinite(n)) return wei.toString();
  return n >= 0.0001 ? n.toFixed(4) : n.toPrecision(3);
}

export function SovereignDashboard({
  visible,
  tokenId,
  originalSha256Hex,
}: SovereignDashboardProps) {
  const { locale, t } = useLocale();
  const publicClient = usePublicClient({ chainId: YONDER_CHAIN_ID });
  const chainId = useChainId();
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [timeline, setTimeline] = useState<TimelineRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fingerprintLabel = useMemo(
    () => normalizeHexDisplay(originalSha256Hex),
    [originalSha256Hex],
  );

  const loadHistory = useCallback(async () => {
    if (!YONDER_CONTRACT_ADDRESS || !publicClient) {
      setLoadError(t("sovereign_events_fail"));
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const address = YONDER_CONTRACT_ADDRESS;
      const tid = tokenId;

      const eventNames = [
        "AuraMinted",
        "AuraListedFixed",
        "AuraListedDutch",
        "AuraListingCancelled",
        "AuraSold",
        "DeliveryKeyRegistered",
        "SecretKeyDelivered",
        "Transfer",
      ] as const;

      const batches = await Promise.all(
        eventNames.map((eventName) =>
          getContractEvents(publicClient, {
            address,
            abi: YONDER_AURA_ABI,
            eventName,
            args: { tokenId: tid },
            fromBlock: BigInt(0),
            toBlock: "latest",
          }).catch(() => []),
        ),
      );

      const flat = batches.flat() as {
        blockNumber: bigint;
        logIndex: number;
        eventName: string;
        args: Record<string, unknown>;
      }[];

      const rows: TimelineRow[] = flat.map((log) => {
        const name = String(log.eventName);
        const args = log.args as Record<string, string | bigint | boolean>;
        let title = name;
        let detail = "";

        switch (name) {
          case "AuraMinted":
            title = t("tl_mint");
            detail = t("tl_mint_detail", {
              cid: `${String(args.ipfsCid ?? "").slice(0, 18)}…`,
            });
            break;
          case "AuraListedFixed":
            title = t("tl_fixed");
            detail = `${formatWei(args.price as bigint)} ETH`;
            break;
          case "AuraListedDutch":
            title = t("tl_dutch");
            detail = t("tl_dutch_detail", {
              start: formatWei(args.startingPrice as bigint),
              min: formatWei(args.minPrice as bigint),
            });
            break;
          case "AuraListingCancelled":
            title = t("tl_cancel");
            detail = t("tl_cancel_detail", {
              addr: formatAddressShort(String(args.seller ?? "")),
            });
            break;
          case "AuraSold":
            title = t("tl_sold");
            detail = t("tl_sold_detail", {
              seller: formatAddressShort(String(args.seller ?? "")),
              buyer: formatAddressShort(String(args.buyer ?? "")),
              price: formatWei(args.salePrice as bigint),
              p: formatWei(args.protocolWei as bigint),
              c: formatWei(args.creatorWei as bigint),
            });
            break;
          case "DeliveryKeyRegistered":
            title = t("tl_key_reg");
            detail = t("tl_key_reg_detail", {
              addr: formatAddressShort(String(args.owner ?? "")),
            });
            break;
          case "SecretKeyDelivered":
            title = t("tl_deliver");
            detail = t("tl_deliver_detail", {
              addr: formatAddressShort(String(args.seller ?? "")),
            });
            break;
          case "Transfer":
            title = t("tl_transfer");
            detail = t("tl_transfer_detail", {
              from: formatAddressShort(String(args.from ?? "")),
              to: formatAddressShort(String(args.to ?? "")),
            });
            break;
          default:
            detail = "";
        }

        return {
          id: `${log.blockNumber}-${log.logIndex}-${name}`,
          blockNumber: log.blockNumber,
          logIndex: log.logIndex,
          ts: null as number | null,
          title,
          detail,
        };
      });

      rows.sort((a, b) => {
        if (a.blockNumber === b.blockNumber) {
          return a.logIndex - b.logIndex;
        }
        return a.blockNumber < b.blockNumber ? -1 : 1;
      });

      const uniqueBlocks = Array.from(
        new Set(rows.map((r) => r.blockNumber)),
      );
      const blockMap = new Map<string, number>();
      await Promise.all(
        uniqueBlocks.map(async (bn) => {
          try {
            const block = await publicClient.getBlock({ blockNumber: bn });
            blockMap.set(bn.toString(), Number(block.timestamp) * 1000);
          } catch {
            blockMap.set(bn.toString(), 0);
          }
        }),
      );

      for (const r of rows) {
        r.ts = blockMap.get(r.blockNumber.toString()) ?? null;
      }

      setTimeline(rows);
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : t("sovereign_events_error"),
      );
      setTimeline([]);
    } finally {
      setLoading(false);
    }
  }, [publicClient, tokenId, t]);

  useEffect(() => {
    if (modalOpen) {
      void loadHistory();
    }
  }, [modalOpen, loadHistory]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    if (modalOpen) {
      window.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [modalOpen]);

  if (!visible) return null;

  const wrongChain =
    chainId !== undefined && chainId !== YONDER_CHAIN_ID;

  const dateLocale = locale === "zh" ? "zh-CN" : "en-US";

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="fixed left-0 right-0 top-0 z-[60] flex h-11 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-2 text-left shadow-sm backdrop-blur-md transition hover:bg-paper sm:px-8"
        aria-label={t("sovereign_bar_aria")}
      >
        <span className="font-display text-[10px] font-semibold uppercase tracking-[0.28em] text-ink sm:text-[11px]">
          SOVEREIGNTY CONFIRMED
        </span>
        <span className="min-w-0 flex-1 truncate text-center font-mono text-[10px] tracking-wider text-stone">
          {t("sovereign_hash_line", { hash: fingerprintLabel })}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span
            className="relative inline-flex h-2 w-2 shrink-0 rounded-full bg-ember"
            aria-hidden
          >
            <span className="absolute inset-0 animate-sovereign-ping rounded-full bg-ember/60" />
          </span>
          <span className="font-display text-[9px] uppercase tracking-[0.2em] text-ember sm:text-[10px]">
            AUTHENTIC ATTESTED
          </span>
        </span>
      </button>

      <div className="h-11 shrink-0" aria-hidden />

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sovereign-modal-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
            aria-label={t("sovereign_close_aria")}
            onClick={() => setModalOpen(false)}
          />
          <div className="relative z-10 max-h-[min(78vh,640px)] w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="border-b border-line px-5 py-4">
              <h2
                id="sovereign-modal-title"
                className="font-display text-sm tracking-[0.18em] text-ink"
              >
                {t("sovereign_modal_title")}
              </h2>
              <p className="mt-1 font-mono text-[10px] text-stone">
                token #{tokenId.toString()} · {fingerprintLabel}
              </p>
            </div>

            <div className="max-h-[min(62vh,520px)] overflow-y-auto px-5 py-4">
              {wrongChain && (
                <p className="mb-4 font-serif text-xs text-amber-900/85">
                  {t("sovereign_wrong_chain")}
                </p>
              )}

              {loading && (
                <p className="font-serif text-sm text-stone">{t("sovereign_loading_events")}</p>
              )}
              {!loading && loadError && (
                <p className="font-serif text-sm text-red-700" role="alert">
                  {loadError}
                </p>
              )}
              {!loading && !loadError && timeline.length === 0 && (
                <p className="font-serif text-sm text-stone">
                  {t("sovereign_no_events")}
                </p>
              )}

              {!loading && timeline.length > 0 && (
                <ol className="relative border-l border-line pl-5">
                  {timeline.map((row) => (
                    <li key={row.id} className="mb-6 last:mb-2">
                      <div className="absolute -left-[5px] mt-1.5 h-2 w-2 rounded-full bg-ember ring-4 ring-surface" />
                      <p className="font-display text-[11px] tracking-wide text-ink">
                        {row.title}
                      </p>
                      {row.detail ? (
                        <p className="mt-1 font-serif text-xs leading-relaxed text-stone">
                          {row.detail}
                        </p>
                      ) : null}
                      <p className="mt-1.5 font-mono text-[10px] text-stone">
                        {row.ts
                          ? new Date(row.ts).toLocaleString(dateLocale, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : t("sovereign_ts_unavailable")}
                        {" · "}
                        <a
                          href={`${ETH_SEPOLIA_EXPLORER}/block/${row.blockNumber.toString()}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-ember underline decoration-line underline-offset-2 hover:text-ink"
                        >
                          {t("common_block")} {row.blockNumber.toString()}
                        </a>
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="border-t border-line px-5 py-3 text-right">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="font-display text-[11px] uppercase tracking-[0.2em] text-stone transition hover:text-ink"
              >
                {t("sovereign_close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
