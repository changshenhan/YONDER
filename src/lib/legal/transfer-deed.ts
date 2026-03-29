import type { Locale } from "@/i18n/types";
import { formatEther } from "viem";

export type TransferDeedInput = {
  chainName: string;
  chainId: number;
  tokenId: bigint;
  buyer: `0x${string}`;
  seller: `0x${string}`;
  protocolRecipient: `0x${string}`;
  protocolWei: bigint;
  creator: `0x${string}`;
  creatorWei: bigint;
  salePriceWei: bigint;
  txHash: `0x${string}`;
};

export function buildTransferDeedText(
  input: TransferDeedInput,
  locale: Locale,
): string {
  const priceEth = formatEther(input.salePriceWei);
  const protoEth = formatEther(input.protocolWei);
  const creatorEth = formatEther(input.creatorWei);
  const totalRoyEth = formatEther(input.protocolWei + input.creatorWei);
  const termsZh = "public/legal/yonder-secondary-market-terms.txt";
  const termsEn = "public/legal/yonder-secondary-market-terms-en.txt";
  const ts = new Date().toISOString();

  if (locale === "en") {
    return `
YONDER · Transfer memorandum
══════════════════════════════════════════════════════

Important: Auto-generated for your records only; not legal advice.

──────────────────────────────────────────────────────
Chain: ${input.chainName} (chainId ${input.chainId})
Tx: ${input.txHash}
Token ID: ${input.tokenId.toString()}
──────────────────────────────────────────────────────

Summary
Buyer: ${input.buyer}
Seller: ${input.seller}

The parties confirm settlement on-chain: the Buyer pays ${priceEth} ETH (or equivalent wei) and receives the Token; the meaning of this trade is not limited to custody — it is also governed by ${termsEn}, including default assignment of economic rights (Section 3), the Digital Fingerprint (Section 1), and when delivery is complete (Section 4), together with any saved terms and applicable law.

Proceeds split (about 10% to the author side)
For each secondary sale, about **10%** of the price is split on-chain:
· **2.5%** to protocol at ${input.protocolRecipient} (approx. ${protoEth} ETH this trade);
· **7.5%** to creator at ${input.creator} (approx. ${creatorEth} ETH this trade).

Total ≈ **10%** of price (this trade ≈ ${totalRoyEth} ETH), subject to actual transfers and gas.

Cross-reference
This memo corresponds to tx ${input.txHash}. Full terms: ${termsEn} (you downloaded a copy with the auto header before trading).

Moral rights
Moral rights that cannot be transferred under applicable law are not transferred merely by this Token transfer; public presentation follows the manifest and storage.

Generated: ${ts}
`.trimStart();
  }

  return `
YONDER · 数字作品转让备忘 / Transfer memorandum
══════════════════════════════════════════════════════

【重要】本文件由前端根据链上成交自动生成，仅供备忘，不构成法律意见。
Important: Auto-generated for your records only; not legal advice.

──────────────────────────────────────────────────────
链网络 Chain: ${input.chainName} (chainId ${input.chainId})
交易哈希 Tx: ${input.txHash}
Token ID: ${input.tokenId.toString()}
──────────────────────────────────────────────────────

一、转让意向（摘要）
买方 Buyer 地址：${input.buyer}
卖方 Seller 地址：${input.seller}

双方确认通过本智能合约成交：买方支付 ${priceEth} ETH（或等值 wei），卖方转移本 Token；双方知悉并同意，该次成交之法律意义除链上持有权外，尚受 ${termsZh} 约束，其中包括著作财产权之默认转让性质（第三章）、数据指纹定义（第一章）及交付完成之界定（第四章）等，具体以可保存之条款文本及适用法律为准。

二、文章盈利与作者分成（核心条款）
就本作品在二级市场每一次成交，**作者一侧**有权获得相当于该次成交相关价款中约 **10%** 的拆分；链上实现为：
· **2.5%** 支付给协议部署者地址（Protocol）：${input.protocolRecipient}，本次约 ${protoEth} ETH；
· **7.5%** 支付给创作者地址（Creator）：${input.creator}，本次约 ${creatorEth} ETH。

上述两项合计约为成交价的 **10%**（本次合计约 ${totalRoyEth} ETH），以链上实际转账与 gas 情况为准。

三、与法律提示的对应
本备忘对应之成交记录标识：${input.txHash}。与作品收益、著作财产权默认转让、数据指纹及交付完成界定等相关之法律提示正文见 ${termsZh}；成交前您已下载含系统自动生成对应信息之版本，可与此备忘一并存档。

四、著作人身权与其他
著作人身权（如署名权等）依法不因本 Token 转让而当然转移；作品公开可读部分之展示方式以链上 manifest 及存储层实际内容为准。

生成时间 Generated: ${ts}
`.trimStart();
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
