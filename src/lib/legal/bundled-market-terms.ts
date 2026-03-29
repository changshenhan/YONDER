import type { Locale } from "@/i18n/types";
import type { LegalTermsAction, LegalTermsRole } from "@/lib/legal/terms-url";

export const BUNDLED_SECONDARY_MARKET_TERMS_PATH_ZH =
  "/legal/yonder-secondary-market-terms.txt";
export const BUNDLED_SECONDARY_MARKET_TERMS_PATH_EN =
  "/legal/yonder-secondary-market-terms-en.txt";

export function secondaryMarketTermsPath(locale: Locale): string {
  return locale === "en"
    ? BUNDLED_SECONDARY_MARKET_TERMS_PATH_EN
    : BUNDLED_SECONDARY_MARKET_TERMS_PATH_ZH;
}

function roleZh(role: LegalTermsRole): string {
  return role === "seller" ? "卖方" : "买方";
}

function actionZh(action: LegalTermsAction): string {
  switch (action) {
    case "list_fixed":
      return "固定价挂牌";
    case "list_dutch":
      return "荷式拍卖挂牌";
    case "buy":
      return "购买";
    case "cancel":
      return "撤销挂牌";
    default:
      return action;
  }
}

function roleEn(role: LegalTermsRole): string {
  return role === "seller" ? "Seller" : "Buyer";
}

function actionEn(action: LegalTermsAction): string {
  switch (action) {
    case "list_fixed":
      return "Fixed-price listing";
    case "list_dutch":
      return "Dutch auction listing";
    case "buy":
      return "Purchase";
    case "cancel":
      return "Cancel listing";
    default:
      return action;
  }
}

export function buildSecondaryMarketLegalHeader(params: {
  chainId: number;
  contractAddress: `0x${string}`;
  tokenId: bigint;
  role: LegalTermsRole;
  action: LegalTermsAction;
  locale: Locale;
}): string {
  const t = new Date().toISOString();
  if (params.locale === "en") {
    return [
      "────────────────────────────────────────",
      "[AUTO-GENERATED · NOT A LAWYER DRAFT]",
      "Fields below identify this work, your role, and the action",
      "────────────────────────────────────────",
      `Chain id: ${params.chainId}`,
      `Contract: ${params.contractAddress}`,
      `Token id: ${params.tokenId.toString()}`,
      `Role: ${roleEn(params.role)}`,
      `Action: ${actionEn(params.action)}`,
      `Generated (UTC): ${t}`,
      "────────────────────────────────────────",
      "",
    ].join("\n");
  }
  return [
    "────────────────────────────────────────",
    "【系统自动生成 · 非律师文书】",
    "以下字段用于对应当次作品、交易意图及您的身份",
    "────────────────────────────────────────",
    `网络编号: ${params.chainId}`,
    `协议标识: ${params.contractAddress}`,
    `作品编号: ${params.tokenId.toString()}`,
    `当次身份: ${roleZh(params.role)}`,
    `当次操作: ${actionZh(params.action)}`,
    `生成时间(UTC): ${t}`,
    "────────────────────────────────────────",
    "",
  ].join("\n");
}
