/**
 * ConnectKit 仅需要少量连接器。全量 `@wagmi/connectors` 会拉入 gemini/baseAccount 等巨大依赖树。
 * 必须用相对路径指向 dist 文件，避免与 next.config 里对 `@wagmi/connectors` 的 alias 形成循环解析。
 */
export { injected, mock } from "@wagmi/core";
export { coinbaseWallet } from "../../../node_modules/@wagmi/connectors/dist/esm/coinbaseWallet.js";
export { metaMask } from "../../../node_modules/@wagmi/connectors/dist/esm/metaMask.js";
export { safe } from "../../../node_modules/@wagmi/connectors/dist/esm/safe.js";
export { walletConnect } from "../../../node_modules/@wagmi/connectors/dist/esm/walletConnect.js";
export { version } from "../../../node_modules/@wagmi/connectors/dist/esm/version.js";
