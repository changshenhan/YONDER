"use client";

import { LegalTermsAck, tradeLegalAckComplete } from "@/components/legal/LegalTermsAck";
import { YONDER_AURA_ABI, YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { YONDER_CHAIN_ID } from "@/lib/contracts/config";
import { formatAddressShort } from "@/lib/format-address";
import { useLocale } from "@/i18n/LocaleProvider";
import {
  buildTransferDeedText,
  downloadTextFile,
} from "@/lib/legal/transfer-deed";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatEther, parseEther, parseEventLogs } from "viem";
import {
  useAccount,
  usePublicClient,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";

export type MarketplacePanelProps = {
  tokenId: bigint;
};

type ListingView = {
  seller: `0x${string}`;
  price: bigint;
  isFixedPrice: boolean;
  auctionStartTime: bigint;
  startingPrice: bigint;
  auctionMinPrice: bigint;
  auctionDuration: bigint;
  isListed: boolean;
};

type ListingTab = "fixed" | "auction";

const DEFAULT_FIXED_ETH = "0.01";
const DEFAULT_DUTCH_START_ETH = "1";
const DEFAULT_DUTCH_MIN_ETH = "0.1";
const DEFAULT_DUTCH_HOURS = "24";

function DutchHourglassBar({
  startTimeSec,
  durationSec,
}: {
  startTimeSec: bigint;
  durationSec: bigint;
}) {
  const { t } = useLocale();
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const now = BigInt(nowSec);
  const start = startTimeSec;
  const dur = durationSec;
  let progressPct = 0;
  if (dur !== BigInt(0)) {
    if (now > start) {
      const elapsed = now - start;
      if (elapsed >= dur) progressPct = 100;
      else progressPct = Number((elapsed * BigInt(100)) / dur);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.35em] text-ember/70">
        {t("mp_hourglass")}
      </p>
      <div className="relative h-3 w-full overflow-hidden rounded-full border border-line bg-paper">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-700/50 via-ember/70 to-amber-600/50 transition-[width] duration-1000 ease-linear"
          style={{ width: `${Math.min(100, progressPct)}%` }}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/25 to-transparent bg-[length:200%_100%] opacity-80 animate-sand-flow"
          aria-hidden
        />
      </div>
    </div>
  );
}

function DutchAuctionFormSandPreview() {
  const { t } = useLocale();
  return (
    <div className="space-y-2">
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.35em] text-ember/60">
        {t("mp_dutch_flow")}
      </p>
      <div className="relative h-3 w-full overflow-hidden rounded-full border border-line bg-paper">
        <div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/30 to-transparent bg-[length:200%_100%] animate-sand-flow"
          aria-hidden
        />
      </div>
    </div>
  );
}

export function MarketplacePanel({ tokenId }: MarketplacePanelProps) {
  const { locale, t } = useLocale();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: YONDER_CHAIN_ID });
  const deedDoneForHash = useRef<`0x${string}` | null>(null);
  const [tab, setTab] = useState<ListingTab>("fixed");
  const [fixedEth, setFixedEth] = useState(DEFAULT_FIXED_ETH);
  const [startEth, setStartEth] = useState(DEFAULT_DUTCH_START_ETH);
  const [minEth, setMinEth] = useState(DEFAULT_DUTCH_MIN_ETH);
  const [hoursStr, setHoursStr] = useState(DEFAULT_DUTCH_HOURS);

  const [listLegalOk, setListLegalOk] = useState(false);
  const [cancelLegalOk, setCancelLegalOk] = useState(false);
  const [buyLegalOk, setBuyLegalOk] = useState(false);

  useEffect(() => {
    setListLegalOk(false);
    setCancelLegalOk(false);
    setBuyLegalOk(false);
  }, [tokenId]);

  useEffect(() => {
    setListLegalOk(false);
  }, [tab]);

  const enabled = !!YONDER_CONTRACT_ADDRESS && tokenId > BigInt(0);

  const {
    data: owner,
    error: ownerReadError,
    isLoading: isOwnerLoading,
    isFetching: isOwnerFetching,
    refetch: refetchOwner,
  } = useReadContract({
    address: YONDER_CONTRACT_ADDRESS,
    abi: YONDER_AURA_ABI,
    functionName: "ownerOf",
    args: [tokenId],
    chainId: YONDER_CHAIN_ID,
    query: { enabled },
  });

  const ownerReadDone = !isOwnerLoading && !isOwnerFetching;

  const { data: listingRaw, refetch: refetchListing } = useReadContract({
    address: YONDER_CONTRACT_ADDRESS,
    abi: YONDER_AURA_ABI,
    functionName: "getListing",
    args: [tokenId],
    chainId: YONDER_CHAIN_ID,
    query: { enabled },
  });

  const listing = listingRaw as ListingView | undefined;

  const { data: currentPriceWei, refetch: refetchPrice } = useReadContract({
    address: YONDER_CONTRACT_ADDRESS,
    abi: YONDER_AURA_ABI,
    functionName: "currentListingPrice",
    args: [tokenId],
    chainId: YONDER_CHAIN_ID,
    query: {
      enabled: enabled && !!listing?.isListed,
      refetchInterval:
        listing?.isListed && !listing.isFixedPrice ? 4_000 : false,
    },
  });

  const {
    writeContract,
    data: txHash,
    isPending: isWritePending,
    error: writeError,
    reset: resetWrite,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({
      hash: txHash,
    });

  useEffect(() => {
    if (isConfirmed) {
      void refetchOwner();
      void refetchListing();
      void refetchPrice();
      resetWrite();
    }
  }, [isConfirmed, refetchOwner, refetchListing, refetchPrice, resetWrite]);

  useEffect(() => {
    if (
      !isConfirmed ||
      !txHash ||
      !publicClient ||
      !address ||
      !YONDER_CONTRACT_ADDRESS
    ) {
      return;
    }
    if (deedDoneForHash.current === txHash) return;

    void (async () => {
      try {
        const receipt = await publicClient.getTransactionReceipt({
          hash: txHash,
        });
        if (receipt.status !== "success") return;

        const auraSold = parseEventLogs({
          abi: YONDER_AURA_ABI,
          logs: receipt.logs,
          eventName: "AuraSold",
        });
        const hit = auraSold.find(
          (l) =>
            l.args.tokenId === tokenId &&
            typeof l.args.buyer === "string" &&
            (l.args.buyer as string).toLowerCase() === address.toLowerCase(),
        );
        if (!hit?.args) return;

        const seller = hit.args.seller as `0x${string}`;
        const salePrice = hit.args.salePrice as bigint;

        const fees = await publicClient.readContract({
          address: YONDER_CONTRACT_ADDRESS,
          abi: YONDER_AURA_ABI,
          functionName: "getSecondaryMarketFees",
          args: [tokenId, salePrice],
        });
        const [protocolRecipient, protocolWei, creator, creatorWei] = fees as [
          `0x${string}`,
          bigint,
          `0x${string}`,
          bigint,
        ];

        const text = buildTransferDeedText(
          {
            chainName: "Ethereum Sepolia",
            chainId: YONDER_CHAIN_ID,
            tokenId,
            buyer: address,
            seller,
            protocolRecipient,
            protocolWei,
            creator,
            creatorWei,
            salePriceWei: salePrice,
            txHash,
          },
          locale,
        );
        downloadTextFile(
          `yonder-transfer-deed-token-${tokenId.toString()}-${txHash.slice(0, 10)}.txt`,
          text,
        );
        deedDoneForHash.current = txHash;
      } catch {
        void 0;
      }
    })();
  }, [isConfirmed, txHash, publicClient, address, tokenId, locale]);

  const isListed = listing?.isListed === true;
  const isSeller =
    !!address &&
    !!listing?.seller &&
    listing.seller.toLowerCase() === address.toLowerCase();
  const isOnChainHolder =
    !!address &&
    owner &&
    typeof owner === "string" &&
    owner.toLowerCase() === address.toLowerCase();
  const showOpenMarket = isConnected && !isListed && isOnChainHolder;
  const showCancel = isConnected && isListed && isSeller;
  const showBuy =
    isConnected && isListed && !isSeller && currentPriceWei !== undefined;

  const legalOkList = tradeLegalAckComplete(listLegalOk);
  const legalOkCancel = tradeLegalAckComplete(cancelLegalOk);
  const legalOkBuy = tradeLegalAckComplete(buyLegalOk);

  const submitFixed = useCallback(() => {
    if (!legalOkList || !YONDER_CONTRACT_ADDRESS) return;
    const raw = fixedEth.trim() || DEFAULT_FIXED_ETH;
    let wei: bigint;
    try {
      wei = parseEther(raw);
    } catch {
      return;
    }
    if (wei <= BigInt(0)) return;
    writeContract({
      address: YONDER_CONTRACT_ADDRESS,
      abi: YONDER_AURA_ABI,
      functionName: "listFixedPrice",
      args: [tokenId, wei],
    });
  }, [fixedEth, legalOkList, tokenId, writeContract]);

  const submitDutch = useCallback(() => {
    if (!legalOkList || !YONDER_CONTRACT_ADDRESS) return;
    const hoursRaw = hoursStr.trim() || DEFAULT_DUTCH_HOURS;
    const h = Number.parseFloat(hoursRaw);
    if (!Number.isFinite(h) || h <= 0) return;
    let startW: bigint;
    let minW: bigint;
    try {
      startW = parseEther(startEth.trim() || DEFAULT_DUTCH_START_ETH);
      minW = parseEther(minEth.trim() || DEFAULT_DUTCH_MIN_ETH);
    } catch {
      return;
    }
    if (startW <= minW) return;
    const duration = BigInt(Math.floor(h * 3600));
    writeContract({
      address: YONDER_CONTRACT_ADDRESS,
      abi: YONDER_AURA_ABI,
      functionName: "listDutchAuction",
      args: [tokenId, startW, minW, duration],
    });
  }, [hoursStr, legalOkList, minEth, startEth, tokenId, writeContract]);

  const submitCancel = useCallback(() => {
    if (!legalOkCancel || !YONDER_CONTRACT_ADDRESS) return;
    writeContract({
      address: YONDER_CONTRACT_ADDRESS,
      abi: YONDER_AURA_ABI,
      functionName: "cancelListing",
      args: [tokenId],
    });
  }, [legalOkCancel, tokenId, writeContract]);

  const submitBuy = useCallback(() => {
    if (
      !legalOkBuy ||
      !YONDER_CONTRACT_ADDRESS ||
      currentPriceWei === undefined
    )
      return;
    writeContract({
      address: YONDER_CONTRACT_ADDRESS,
      abi: YONDER_AURA_ABI,
      functionName: "buyAura",
      args: [tokenId],
      value: currentPriceWei,
    });
  }, [currentPriceWei, legalOkBuy, tokenId, writeContract]);

  const busy = isWritePending || isConfirming;

  if (!YONDER_CONTRACT_ADDRESS) {
    return (
      <p className="font-serif text-sm text-stone">
        {t("mp_no_contract")}
      </p>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
      {isListed && !listing?.isFixedPrice && listing && (
        <div className="mb-8">
          <DutchHourglassBar
            startTimeSec={listing.auctionStartTime}
            durationSec={listing.auctionDuration}
          />
        </div>
      )}

      {!isConnected && (
        <p className="text-center font-serif text-sm text-stone">
          {t("mp_connect")}
        </p>
      )}

      {isConnected && showOpenMarket && YONDER_CONTRACT_ADDRESS && (
        <div className="space-y-6">
          <LegalTermsAck
            key={`list-${tab}`}
            chainId={YONDER_CHAIN_ID}
            contractAddress={YONDER_CONTRACT_ADDRESS}
            tokenId={tokenId}
            role="seller"
            action={tab === "fixed" ? "list_fixed" : "list_dutch"}
            onTradingAllowedChange={setListLegalOk}
            disabled={busy}
          />
          <div className="flex justify-center gap-2 rounded-lg border border-line bg-paper p-1">
            <button
              type="button"
              onClick={() => setTab("fixed")}
              className={`flex-1 rounded-md px-4 py-2 font-serif text-sm transition ${
                tab === "fixed"
                  ? "bg-ink text-surface"
                  : "text-stone hover:text-ink"
              }`}
            >
              {t("mp_tab_fixed")}
            </button>
            <button
              type="button"
              onClick={() => setTab("auction")}
              className={`flex-1 rounded-md px-4 py-2 font-serif text-sm transition ${
                tab === "auction"
                  ? "bg-ink text-surface"
                  : "text-stone hover:text-ink"
              }`}
            >
              {t("mp_tab_dutch")}
            </button>
          </div>

          {tab === "fixed" && (
            <div className="space-y-4">
              <label className="block">
                <span className="font-serif text-xs text-stone">{t("mp_price_eth")}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={fixedEth}
                  onChange={(e) => setFixedEth(e.target.value)}
                  placeholder="0.01"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ink/40 focus:outline-none"
                />
              </label>
              <button
                type="button"
                disabled={busy || !legalOkList}
                onClick={submitFixed}
                className="w-full rounded-lg border border-ink bg-ink py-3 font-serif text-sm text-surface transition hover:bg-ink/90 disabled:opacity-40"
              >
                {busy ? t("mp_submit_busy") : t("mp_submit_list")}
              </button>
            </div>
          )}

          {tab === "auction" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-paper p-4">
                <DutchAuctionFormSandPreview />
                <p className="mt-2 text-center font-serif text-[11px] text-stone/80">
                  {t("mp_dutch_hint")}
                </p>
              </div>
              <label className="block">
                <span className="font-serif text-xs text-stone">{t("mp_start_eth")}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={startEth}
                  onChange={(e) => setStartEth(e.target.value)}
                  placeholder="1"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ink/40 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-serif text-xs text-stone">{t("mp_min_eth")}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={minEth}
                  onChange={(e) => setMinEth(e.target.value)}
                  placeholder="0.1"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ink/40 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-serif text-xs text-stone">{t("mp_hours")}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={hoursStr}
                  onChange={(e) => setHoursStr(e.target.value)}
                  placeholder="24"
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-sm text-ink focus:border-ink/40 focus:outline-none"
                />
              </label>
              <button
                type="button"
                disabled={busy || !legalOkList}
                onClick={submitDutch}
                className="w-full rounded-lg border border-ink bg-ink py-3 font-serif text-sm text-surface transition hover:bg-ink/90 disabled:opacity-40"
              >
                {busy ? t("mp_submit_busy") : t("mp_submit_list_dutch")}
              </button>
            </div>
          )}
        </div>
      )}

      {isConnected && showCancel && YONDER_CONTRACT_ADDRESS && (
        <div className="space-y-6 text-center">
          <p className="font-serif text-sm text-stone">
            {t("mp_cancel_intro")}
          </p>
          <LegalTermsAck
            chainId={YONDER_CHAIN_ID}
            contractAddress={YONDER_CONTRACT_ADDRESS}
            tokenId={tokenId}
            role="seller"
            action="cancel"
            onTradingAllowedChange={setCancelLegalOk}
            disabled={busy}
          />
          <button
            type="button"
            disabled={busy || !legalOkCancel}
            onClick={submitCancel}
            className="w-full rounded-lg border border-red-300 bg-red-50 py-3 font-serif text-sm text-red-900 transition hover:bg-red-100 disabled:opacity-40"
          >
            {busy ? t("mp_submit_busy") : t("mp_cancel_cta")}
          </button>
        </div>
      )}

      {isConnected &&
        showBuy &&
        currentPriceWei !== undefined &&
        YONDER_CONTRACT_ADDRESS && (
        <div className="space-y-4 text-center">
          <LegalTermsAck
            chainId={YONDER_CHAIN_ID}
            contractAddress={YONDER_CONTRACT_ADDRESS}
            tokenId={tokenId}
            role="buyer"
            action="buy"
            onTradingAllowedChange={setBuyLegalOk}
            disabled={busy}
          />
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-stone">
            {t("mp_due_label")}
          </p>
          <p className="font-display text-2xl text-ink">
            {formatEther(currentPriceWei)} ETH
          </p>
          <button
            type="button"
            disabled={busy || !legalOkBuy}
            onClick={submitBuy}
            className="w-full rounded-lg border border-ink bg-ink py-3.5 font-display text-sm uppercase tracking-[0.35em] text-surface transition hover:bg-ink/90 disabled:opacity-40"
          >
            {busy ? t("mp_submit_busy") : t("mp_buy_cta")}
          </button>
          <p className="font-serif text-[11px] leading-relaxed text-stone/85">
            {t("mp_buy_footnote")}
          </p>
        </div>
      )}

      {isConnected && !isListed && !ownerReadDone && (
        <p className="text-center font-serif text-sm text-stone/85">
          {t("mp_reading_owner")}
        </p>
      )}

      {isConnected &&
        !isListed &&
        ownerReadDone &&
        ownerReadError &&
        address && (
          <p className="text-center font-serif text-sm text-stone">
            {t("mp_owner_read_fail")}
          </p>
        )}

      {isConnected &&
        !isListed &&
        ownerReadDone &&
        !ownerReadError &&
        typeof owner === "string" &&
        address &&
        owner.toLowerCase() !== address.toLowerCase() && (
          <div className="space-y-2 text-center">
            <p className="font-serif text-sm text-stone">
              {t("mp_not_holder")}
            </p>
            <p className="font-mono text-[10px] leading-relaxed text-stone/75">
              {t("mp_wallet_vs_owner", {
                wallet: formatAddressShort(address),
                owner: formatAddressShort(owner),
              })}
            </p>
            <p className="font-serif text-xs text-ash/75">
              {t("mp_holder_hint")}
            </p>
          </div>
        )}

      {writeError && (
        <p className="mt-4 text-center font-serif text-xs text-red-300/90" role="alert">
          {writeError.message.slice(0, 200)}
        </p>
      )}
    </div>
  );
}
