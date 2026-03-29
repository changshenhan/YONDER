import type { YonderPublicManifestV1 } from "@/lib/public-manifest/types";
import { isPublicManifestV1 } from "@/lib/public-manifest/types";
import { publicUrlForStorageKey } from "@/lib/storage/urls";

export async function fetchPublicManifest(
  manifestStorageKey: string,
): Promise<YonderPublicManifestV1 | null> {
  const id = manifestStorageKey.trim();
  if (!id) return null;
  const url = publicUrlForStorageKey(id);
  if (!url) {
    return null;
  }
  try {
    const res = await fetch(url, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    return isPublicManifestV1(json) ? json : null;
  } catch {
    return null;
  }
}
