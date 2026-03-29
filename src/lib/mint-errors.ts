import type { MessageKey } from "@/i18n/messages/zh";

export type MintErrorDisplay = { friendly: string; detail: string };

type TFn = (key: MessageKey, vars?: Record<string, string>) => string;

function collectErrorText(err: unknown): { msg: string; short: string; details: string } {
  let msg = "";
  let short = "";
  let details = "";
  if (err && typeof err === "object") {
    if ("message" in err) msg = String((err as Error).message);
    if ("shortMessage" in err) {
      short = String((err as { shortMessage?: string }).shortMessage ?? "");
    }
    if ("details" in err) {
      details = String((err as { details?: string }).details ?? "");
    }
    const cause = (err as { cause?: unknown }).cause;
    if (cause && typeof cause === "object" && "message" in cause) {
      msg = `${msg} ${String((cause as Error).message)}`.trim();
    }
  } else {
    msg = String(err);
  }
  return { msg, short, details };
}

export function formatMintError(err: unknown, t: TFn): MintErrorDisplay {
  const { msg, short, details } = collectErrorText(err);
  const combined = `${msg} ${short} ${details}`.toLowerCase();
  const detail = [msg, short, details].filter(Boolean).join(" — ").slice(0, 1200);

  if (
    combined.includes("user rejected") ||
    combined.includes("denied transaction") ||
    combined.includes("rejected the request") ||
    combined.includes("4001")
  ) {
    return { friendly: t("mint_err_rejected"), detail };
  }
  if (
    combined.includes("proposal expired") ||
    (combined.includes("session topic") && combined.includes("expired"))
  ) {
    return { friendly: t("mint_err_wallet_session"), detail };
  }
  if (
    combined.includes("insufficient funds") ||
    combined.includes("exceeds the balance")
  ) {
    return { friendly: t("mint_err_gas"), detail };
  }
  if (
    combined.includes("wrong chain") ||
    combined.includes("chain mismatch") ||
    combined.includes("switch chain") ||
    (combined.includes("chain") && combined.includes("expected"))
  ) {
    return { friendly: t("mint_err_chain"), detail };
  }
  if (
    combined.includes("invalid parameters") &&
    (combined.includes("rpc method") || combined.includes("rpc"))
  ) {
    return { friendly: t("mint_err_rpc"), detail };
  }
  if (
    combined.includes("duplicate originalsha256") ||
    combined.includes("duplicateoriginalsha256") ||
    combined.includes("yonderaura: duplicate") ||
    msg.includes("YonderAura: duplicate")
  ) {
    return { friendly: t("mint_err_duplicate"), detail };
  }
  if (
    combined.includes("ownable") ||
    combined.includes("unauthorized") ||
    combined.includes("only owner") ||
    combined.includes("not the owner")
  ) {
    return { friendly: t("mint_err_owner"), detail };
  }
  return {
    friendly: t("mint_err_generic"),
    detail: detail || combined || t("mint_err_no_detail"),
  };
}
