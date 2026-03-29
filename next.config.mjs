import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const stub = (filename) =>
  path.join(__dirname, "src", "lib", "webpack-stubs", filename);

const nextConfig = {
  transpilePackages: [
    "mammoth",
    "pdfjs-dist",
    "@walletconnect/ethereum-provider",
    "@reown/appkit",
    "@reown/appkit-scaffold-ui",
    "@reown/appkit-ui",
  ],
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@wagmi/connectors": stub("wagmi-connectors-subset.js"),
      isows: stub("isows.js"),
      "@metamask/safe-event-emitter": stub("safe-event-emitter.js"),
      "@metamask/sdk-analytics": stub("metamask-sdk-analytics.js"),
      "@react-native-async-storage/async-storage": false,
      "pino-pretty": false,
    };
    return config;
  },
};

export default nextConfig;
