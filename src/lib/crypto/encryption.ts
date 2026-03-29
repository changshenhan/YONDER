export const AES_256_KEY_LENGTH_BITS = 256 as const;

export const AES_GCM_IV_LENGTH_BYTES = 12 as const;

export const AES_GCM_TAG_LENGTH_BITS = 128 as const;

export const YONDER_DECRYPT_INTEGRITY_ERROR =
  "Decryption failed: integrity check did not pass.";

export interface EncryptFileResult {
  ciphertext: ArrayBuffer;
  iv: Uint8Array;
  originalSha256Hex: string;
}

function assertSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto === "undefined" || !globalThis.crypto.subtle) {
    throw new Error(
      "Web Crypto (crypto.subtle) is not available. Use HTTPS or localhost.",
    );
  }
  return globalThis.crypto.subtle;
}

function uint8ArrayToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return globalThis.btoa(binary);
}

export function decodeBase64ToUint8Array(base64: string): Uint8Array {
  const binary = globalThis.atob(base64.trim());
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function generateAesGcm256Key(
  extractable: boolean = true,
): Promise<CryptoKey> {
  const subtle = assertSubtle();
  return subtle.generateKey(
    {
      name: "AES-GCM",
      length: AES_256_KEY_LENGTH_BITS,
    },
    extractable,
    ["encrypt", "decrypt"],
  );
}

export async function encryptFile(
  file: File,
  key: CryptoKey,
): Promise<EncryptFileResult> {
  const subtle = assertSubtle();

  if (key.algorithm.name !== "AES-GCM") {
    throw new TypeError(
      `encryptFile requires AES-GCM key; got algorithm.name=${key.algorithm.name}`,
    );
  }

  const plaintext = new Uint8Array(await file.arrayBuffer());

  const digest = await subtle.digest("SHA-256", plaintext);
  const originalSha256Hex = uint8ArrayToHex(new Uint8Array(digest));

  const iv = new Uint8Array(AES_GCM_IV_LENGTH_BYTES);
  globalThis.crypto.getRandomValues(iv);

  const ciphertext = await subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: AES_GCM_TAG_LENGTH_BITS,
    },
    key,
    plaintext,
  );

  return {
    ciphertext,
    iv,
    originalSha256Hex,
  };
}

export async function exportAesGcmKeyToBase64(key: CryptoKey): Promise<string> {
  const subtle = assertSubtle();

  if (key.algorithm.name !== "AES-GCM") {
    throw new TypeError(
      `exportAesGcmKeyToBase64 expects AES-GCM; got ${key.algorithm.name}`,
    );
  }

  const raw = await subtle.exportKey("raw", key);
  return arrayBufferToBase64(raw);
}

export async function importAesGcmKeyFromBase64(
  base64Key: string,
  extractable: boolean = true,
): Promise<CryptoKey> {
  const subtle = assertSubtle();
  const raw = new Uint8Array(decodeBase64ToUint8Array(base64Key));

  if (raw.byteLength !== AES_256_KEY_LENGTH_BITS / 8) {
    throw new RangeError(
      `AES-256 raw key must be 32 bytes; decoded length is ${raw.byteLength}`,
    );
  }

  return subtle.importKey(
    "raw",
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
    { name: "AES-GCM", length: AES_256_KEY_LENGTH_BITS },
    extractable,
    ["encrypt", "decrypt"],
  );
}

export async function importAesGcmKeyFromRaw(
  raw32: Uint8Array,
  extractable: boolean = true,
): Promise<CryptoKey> {
  const subtle = assertSubtle();

  if (raw32.byteLength !== AES_256_KEY_LENGTH_BITS / 8) {
    throw new RangeError(
      `AES-256 raw key must be 32 bytes; got ${raw32.byteLength}`,
    );
  }

  const keyBytes = new Uint8Array(raw32);
  return subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM", length: AES_256_KEY_LENGTH_BITS },
    extractable,
    ["encrypt", "decrypt"],
  );
}

export async function decryptFile(
  ciphertext: ArrayBuffer,
  key: CryptoKey,
  iv: Uint8Array,
): Promise<ArrayBuffer> {
  const subtle = assertSubtle();

  if (key.algorithm.name !== "AES-GCM") {
    throw new TypeError(
      `decryptFile requires AES-GCM key; got algorithm.name=${key.algorithm.name}`,
    );
  }

  if (iv.byteLength !== AES_GCM_IV_LENGTH_BYTES) {
    throw new Error(YONDER_DECRYPT_INTEGRITY_ERROR);
  }

  const ivCopy = new Uint8Array(iv);

  try {
    return await subtle.decrypt(
      {
        name: "AES-GCM",
        iv: ivCopy,
        tagLength: AES_GCM_TAG_LENGTH_BITS,
      },
      key,
      ciphertext,
    );
  } catch {
    throw new Error(YONDER_DECRYPT_INTEGRITY_ERROR);
  }
}

export async function sha256HexOfPlaintext(plain: ArrayBuffer): Promise<string> {
  const subtle = assertSubtle();
  const digest = await subtle.digest("SHA-256", plain);
  return uint8ArrayToHex(new Uint8Array(digest));
}
