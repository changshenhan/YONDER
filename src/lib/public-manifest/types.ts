export type YonderPublicManifestV1 = {
  yonderPublicManifestVersion: 1;
  plainText: string;
  plainTextStorageKey?: string | null;
  previewImageCid: string | null;
  originalFileName: string;
  mimeHint: string;
  cipherIpfsCid: string;
  sha256PlainHex: string;
  createdAt: string;
};

export function isPublicManifestV1(x: unknown): x is YonderPublicManifestV1 {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    o.yonderPublicManifestVersion === 1 &&
    typeof o.plainText === "string" &&
    (o.previewImageCid === null || typeof o.previewImageCid === "string") &&
    typeof o.cipherIpfsCid === "string" &&
    typeof o.sha256PlainHex === "string"
  );
}
