export function formatAddressShort(address: string): string {
  const a = address.trim();
  if (!a.startsWith("0x") || a.length < 10) return a;
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}
