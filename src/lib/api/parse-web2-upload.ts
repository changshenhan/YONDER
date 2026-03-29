export function parseStorageIdFromWeb2Json(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const o = json as Record<string, unknown>;
  const candidates = [
    o.storageId,
    o.id,
    o.key,
    o.path,
    o.fileId,
    o.IpfsHash,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  if (o.data && typeof o.data === "object") {
    const d = (o.data as Record<string, unknown>).storageId;
    if (typeof d === "string" && d.trim()) return d.trim();
  }
  return null;
}
