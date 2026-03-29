import { sepolia } from "viem/chains";
import type { Chain } from "viem/chains";

export const YONDER_DEFAULT_CHAIN: Chain = sepolia;

export const YONDER_SUPPORTED_CHAINS = [sepolia] as const;

export type YonderSupportedChain = (typeof YONDER_SUPPORTED_CHAINS)[number];

export const YONDER_CHAIN_ID = sepolia.id;

export const YONDER_CONTRACT_ADDRESS = (() => {
  const v = process.env.NEXT_PUBLIC_YONDER_CONTRACT_ADDRESS?.trim();
  if (!v) return undefined;
  return v as `0x${string}`;
})();
