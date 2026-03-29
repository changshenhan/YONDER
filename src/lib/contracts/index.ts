import type { Address } from "viem";
import { YONDER_AURA_ABI } from "./abi";
import {
  YONDER_CHAIN_ID,
  YONDER_CONTRACT_ADDRESS,
  YONDER_DEFAULT_CHAIN,
  YONDER_SUPPORTED_CHAINS,
} from "./config";

export { YONDER_AURA_ABI } from "./abi";
export {
  YONDER_CHAIN_ID,
  YONDER_CONTRACT_ADDRESS,
  YONDER_DEFAULT_CHAIN,
  YONDER_SUPPORTED_CHAINS,
} from "./config";
export type { YonderSupportedChain } from "./config";

export const YonderContractConfig = {
  address: YONDER_CONTRACT_ADDRESS as Address | undefined,
  abi: YONDER_AURA_ABI,
  chainId: YONDER_CHAIN_ID,
  chain: YONDER_DEFAULT_CHAIN,
} as const;
