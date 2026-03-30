import { baseSepolia } from "viem/chains";
import type { Chain } from "viem/chains";

export const YONDER_DEFAULT_CHAIN: Chain = baseSepolia;

export const YONDER_SUPPORTED_CHAINS = [baseSepolia] as const;

export type YonderSupportedChain = (typeof YONDER_SUPPORTED_CHAINS)[number];

/** Base Sepolia testnet — chain id 84532 */
export const YONDER_CHAIN_ID = baseSepolia.id;

/** Base Sepolia — Basescan (Sepolia) */
export const YONDER_EXPLORER_BASE = "https://sepolia.basescan.org" as const;

export const YONDER_CONTRACT_ADDRESS = (() => {
  const v = process.env.NEXT_PUBLIC_YONDER_CONTRACT_ADDRESS?.trim();
  if (!v) return undefined;
  return v as `0x${string}`;
})();
