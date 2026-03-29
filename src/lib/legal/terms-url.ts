export type LegalTermsAction =
  | "list_fixed"
  | "list_dutch"
  | "buy"
  | "cancel";

export type LegalTermsRole = "seller" | "buyer";

export type LegalTermsContext = {
  chainId: number;
  contractAddress: `0x${string}`;
  tokenId: bigint;
  role: LegalTermsRole;
  action: LegalTermsAction;
  txHash?: `0x${string}`;
  version?: string;
};

export function buildLegalTermsUrl(
  base: string | undefined,
  ctx: LegalTermsContext,
): string {
  const b = base?.trim();
  if (!b) return "";
  let u: URL;
  try {
    u = new URL(b);
  } catch {
    return b;
  }
  u.searchParams.set("chainId", String(ctx.chainId));
  u.searchParams.set("contract", ctx.contractAddress);
  u.searchParams.set("tokenId", ctx.tokenId.toString());
  u.searchParams.set("role", ctx.role);
  u.searchParams.set("action", ctx.action);
  if (ctx.txHash) u.searchParams.set("txHash", ctx.txHash);
  if (ctx.version?.trim()) u.searchParams.set("version", ctx.version.trim());
  return u.toString();
}
