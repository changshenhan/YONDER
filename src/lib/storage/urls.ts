const DEFAULT_IPFS_PUBLIC_GATEWAY = "https://gateway.pinata.cloud/ipfs";

function normalizeBase(base: string): string {
  return base.trim().replace(/\/+$/, "");
}

function looksLikeIpfsCid(key: string): boolean {
  const k = key.trim();
  if (k.startsWith("Qm") && k.length >= 46) return true;
  if (k.startsWith("baf") && k.length >= 50) return true;
  return false;
}

export function getStoragePublicBaseUrl(): string {
  if (typeof process === "undefined" || !process.env) return "";
  return normalizeBase(
    process.env.NEXT_PUBLIC_YONDER_STORAGE_PUBLIC_BASE ?? "",
  );
}

export function publicUrlForStorageKey(key: string): string {
  const k = key.trim();
  if (!k) return "";
  if (k.startsWith("https://") || k.startsWith("http://")) return k;
  const base = getStoragePublicBaseUrl();
  if (base) {
    return `${base}/${k.replace(/^\/+/, "")}`;
  }
  if (looksLikeIpfsCid(k)) {
    return `${DEFAULT_IPFS_PUBLIC_GATEWAY}/${k}`;
  }
  return "";
}

export function hasConfiguredStoragePublicBase(): boolean {
  return Boolean(getStoragePublicBaseUrl());
}
