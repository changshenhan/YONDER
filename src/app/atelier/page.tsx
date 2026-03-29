"use client";

import { AuraContract } from "@/components/atelier/AuraContract";
import {
  EditorialBannerImage,
  EditorialPageHeader,
  EditorialPageLayout,
} from "@/components/layout/EditorialPageLayout";
import { MAX_UPLOAD_BYTES } from "@/lib/api/upload-constants";
import type { UploadErrorBody, UploadSuccessBody } from "@/lib/api/upload-types";
import { YONDER_AURA_ABI, YONDER_CONTRACT_ADDRESS } from "@/lib/contracts";
import { encryptFile, generateAesGcm256Key } from "@/lib/crypto/encryption";
import { useLocale } from "@/i18n/LocaleProvider";
import { formatMintError, type MintErrorDisplay } from "@/lib/mint-errors";
import { extractPlainTextForPublic } from "@/lib/media/extract-plain-text";
import { createLowResJpegPreview } from "@/lib/media/image-low-res";
import type { YonderPublicManifestV1 } from "@/lib/public-manifest/types";
import { publicUrlForStorageKey } from "@/lib/storage/urls";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract } from "wagmi";

type FlowState = "IDLE" | "PROCESSING" | "UPLOADING" | "SUCCESS" | "ERROR";

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return globalThis.btoa(binary);
}

function pickStorageId(body: UploadSuccessBody): string {
  return body.storageId ?? body.IpfsHash;
}

type SuccessPayload = {
  ipfsHash: string;
  publicManifestCid: string;
  ivBase64: string;
  originalSha256Hex: string;
  originalFileName: string;
};

export default function AtelierPage() {
  const { locale, t } = useLocale();
  const { address: walletAddress } = useAccount();
  const inputRef = useRef<HTMLInputElement>(null);
  const [flow, setFlow] = useState<FlowState>("IDLE");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [success, setSuccess] = useState<SuccessPayload | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [mintError, setMintError] = useState<MintErrorDisplay | null>(null);

  const {
    writeContract,
    data: mintTxHash,
    isPending: isMintSigning,
    error: mintWriteError,
    reset: resetMint,
  } = useWriteContract();

  const {
    isLoading: isMintConfirming,
    isSuccess: isMintSuccess,
    error: mintReceiptError,
  } = useWaitForTransactionReceipt({
    hash: mintTxHash,
  });

  useEffect(() => {
    if (mintWriteError) {
      setMintError(formatMintError(mintWriteError, t));
    }
  }, [mintWriteError, t]);

  useEffect(() => {
    if (mintReceiptError) {
      setMintError(formatMintError(mintReceiptError, t));
    }
  }, [mintReceiptError, t]);

  useEffect(() => {
    if (isMintSuccess) {
      setMintError(null);
    }
  }, [isMintSuccess]);

  const handleMintAura = useCallback(() => {
    if (!success || !YONDER_CONTRACT_ADDRESS) return;
    if (!walletAddress) {
      setMintError({
        friendly: t("mint_err_connect"),
        detail: "",
      });
      return;
    }
    setMintError(null);
    resetMint();
    writeContract({
      address: YONDER_CONTRACT_ADDRESS,
      abi: YONDER_AURA_ABI,
      functionName: "mintAura",
      args: [
        success.originalSha256Hex,
        success.ipfsHash,
        success.ivBase64,
        success.publicManifestCid,
        walletAddress,
      ],
    });
  }, [success, writeContract, resetMint, walletAddress, t]);

  const isBusy = flow === "PROCESSING" || flow === "UPLOADING";
  const canPickFile =
    (flow === "IDLE" || flow === "ERROR") && !isBusy;

  const reset = useCallback(() => {
    setFlow("IDLE");
    setErrorMessage(null);
    setErrorCode(null);
    setSuccess(null);
    setMintError(null);
    resetMint();
    if (inputRef.current) inputRef.current.value = "";
  }, [resetMint]);

  const runPublish = useCallback(async (file: File) => {
    setErrorMessage(null);
    setErrorCode(null);
    setSuccess(null);
    setMintError(null);
    resetMint();

    if (file.size === 0) {
      setFlow("ERROR");
      setErrorMessage(t("atelier_err_empty"));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFlow("ERROR");
      setErrorMessage(
        t("atelier_err_too_large", {
          mb: (MAX_UPLOAD_BYTES / (1024 * 1024)).toFixed(0),
        }),
      );
      return;
    }
    if (file.type.startsWith("image/")) {
      setFlow("ERROR");
      setErrorMessage(t("atelier_err_image"));
      return;
    }

    try {
      setFlow("PROCESSING");
      const plainText = await extractPlainTextForPublic(file, locale);
      const previewBlob = await createLowResJpegPreview(file);

      const key = await generateAesGcm256Key(true);
      const encrypted = await encryptFile(file, key);
      const ivBase64 = uint8ArrayToBase64(encrypted.iv);

      const encName = file.name
        ? `${file.name}.yonder.enc`
        : "encrypted.yonder.enc";

      const encFile = new File([encrypted.ciphertext], encName, {
        type: "application/octet-stream",
      });

      setFlow("UPLOADING");

      const bodyCipher = new FormData();
      bodyCipher.append("file", encFile);
      const resCipher = await fetch("/api/upload", {
        method: "POST",
        body: bodyCipher,
      });
      const jsonCipher = (await resCipher.json()) as
        | UploadSuccessBody
        | UploadErrorBody;

      if (!resCipher.ok || !jsonCipher.ok) {
        const err = jsonCipher as UploadErrorBody;
        setFlow("ERROR");
        setErrorCode(err.code ?? "UNKNOWN");
        setErrorMessage(err.message ?? t("atelier_err_cipher"));
        return;
      }

      const cipherCid = pickStorageId(jsonCipher);

      let previewImageCid: string | null = null;
      if (previewBlob) {
        const prevFile = new File([previewBlob], "yonder-preview-lowres.jpg", {
          type: "image/jpeg",
        });
        const fdPrev = new FormData();
        fdPrev.append("file", prevFile);
        const resPrev = await fetch("/api/upload", {
          method: "POST",
          body: fdPrev,
        });
        const jPrev = (await resPrev.json()) as UploadSuccessBody | UploadErrorBody;
        if (resPrev.ok && jPrev.ok) {
          previewImageCid = pickStorageId(jPrev);
        }
      }

      let plainTextStorageKey: string | null = null;
      const txtBlob = new Blob([plainText], {
        type: "text/plain;charset=utf-8",
      });
      const txtFile = new File([txtBlob], "yonder-public-article.txt", {
        type: "text/plain;charset=utf-8",
      });
      const fdTxt = new FormData();
      fdTxt.append("file", txtFile);
      const resTxt = await fetch("/api/upload", {
        method: "POST",
        body: fdTxt,
      });
      const jTxt = (await resTxt.json()) as UploadSuccessBody | UploadErrorBody;
      if (resTxt.ok && jTxt.ok) {
        plainTextStorageKey = pickStorageId(jTxt);
      }

      const manifest: YonderPublicManifestV1 = {
        yonderPublicManifestVersion: 1,
        plainText,
        plainTextStorageKey,
        previewImageCid,
        originalFileName: file.name || t("atelier_untitled"),
        mimeHint: file.type || "application/octet-stream",
        cipherIpfsCid: cipherCid,
        sha256PlainHex: encrypted.originalSha256Hex,
        createdAt: new Date().toISOString(),
      };

      const manifestBlob = new Blob([JSON.stringify(manifest, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const manifestFile = new File(
        [manifestBlob],
        "yonder-public-manifest.json",
        { type: "application/json" },
      );
      const fdManifest = new FormData();
      fdManifest.append("file", manifestFile);

      const resManifest = await fetch("/api/upload", {
        method: "POST",
        body: fdManifest,
      });
      const jManifest = (await resManifest.json()) as
        | UploadSuccessBody
        | UploadErrorBody;

      if (!resManifest.ok || !jManifest.ok) {
        const err = jManifest as UploadErrorBody;
        setFlow("ERROR");
        setErrorCode(err.code ?? "UNKNOWN");
        setErrorMessage(err.message ?? t("atelier_err_manifest"));
        return;
      }

      setSuccess({
        ipfsHash: cipherCid,
        publicManifestCid: pickStorageId(jManifest),
        ivBase64,
        originalSha256Hex: encrypted.originalSha256Hex,
        originalFileName: file.name || t("atelier_untitled"),
      });
      setFlow("SUCCESS");
    } catch (e) {
      setFlow("ERROR");
      const msg = e instanceof Error ? e.message : String(e);
      setErrorMessage(msg);
      setErrorCode("CLIENT_EXCEPTION");
    }
  }, [resetMint, t, locale]);

  const onFile = (f: File | undefined) => {
    if (!f || isBusy) return;
    void runPublish(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!canPickFile) return;
    const f = e.dataTransfer.files?.[0];
    onFile(f);
  };

  const statusLine =
    flow === "PROCESSING"
      ? t("atelier_status_processing")
      : flow === "UPLOADING"
        ? t("atelier_status_uploading")
        : null;

  const mbMax = (MAX_UPLOAD_BYTES / (1024 * 1024)).toFixed(0);

  return (
    <EditorialPageLayout
      maxWidth="2xl"
      header={
        <EditorialPageHeader
          eyebrow={t("atelier_eyebrow")}
          title={t("atelier_title")}
          intro={t("atelier_intro")}
        />
      }
      banner={<EditorialBannerImage src="/images/hero-floral-sculpture.png" />}
    >
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (canPickFile) inputRef.current?.click();
          }
        }}
        onClick={() => {
          if (canPickFile) inputRef.current?.click();
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          if (canPickFile) setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (canPickFile) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={[
          "relative border-2 border-dashed px-8 py-16 text-center transition-colors",
          "rounded-sm",
          canPickFile ? "cursor-pointer" : "cursor-default opacity-90",
          isBusy ? "animate-pulse border-stone/30 bg-paper" : "",
          canPickFile && isDragging ? "border-ink/40 bg-surface" : "",
          canPickFile && !isDragging && !isBusy
            ? "border-stone/20 bg-surface"
            : "",
          !canPickFile && !isBusy ? "border-line bg-paper/60" : "",
          flow === "ERROR" ? "border-red-300 bg-red-50/50" : "",
        ].join(" ")}
      >
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          disabled={!canPickFile}
          accept=".doc,.docx,.pdf,.txt,.md,.html,.htm,.csv,.json,text/plain,text/html,text/markdown,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <p className="font-serif text-lg text-ink md:text-xl">
          {isBusy
            ? t("atelier_drop_busy")
            : flow === "SUCCESS"
              ? t("atelier_drop_success_hint")
              : flow === "ERROR"
                ? t("atelier_drop_retry")
                : t("atelier_drop_idle")}
        </p>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.2em] text-stone/80">
          {t("atelier_max_mb", { mb: mbMax })}
        </p>
      </div>

      {statusLine && (
        <p className="mt-10 text-center font-serif text-sm italic text-stone">
          {statusLine}
        </p>
      )}

      {flow === "ERROR" && (
        <div
          className="mt-10 rounded-sm border border-red-200 bg-red-50 px-5 py-4 text-left text-sm text-red-950"
          role="alert"
        >
          {errorCode && (
            <p className="font-mono text-[10px] uppercase tracking-widest text-red-800">
              {errorCode}
            </p>
          )}
          <p className="mt-1">{errorMessage}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 font-display text-[11px] uppercase tracking-[0.2em] text-ink underline-offset-4 hover:underline"
          >
            {t("atelier_clear_retry")}
          </button>
        </div>
      )}

      {flow === "SUCCESS" && success && (
        <section className="mt-12 space-y-8 border-t border-line pt-12">
          <div className="rounded-sm border border-line bg-surface p-6 sm:p-8">
            <h2 className="font-display text-lg text-ink md:text-xl">
              {t("atelier_success_title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone">
              {t("atelier_success_body")}
            </p>
          </div>

          <div className="space-y-6">
            <AuraContract
              originalSha256Hex={success.originalSha256Hex}
              ipfsCid={success.ipfsHash}
              ivBase64={success.ivBase64}
              skipKeyStorageAck
              mint={{
                onMint: handleMintAura,
                isSigning: isMintSigning,
                isConfirming: isMintConfirming,
                isSuccess: isMintSuccess,
                txHash: mintTxHash,
                errorMessage: mintError?.friendly ?? null,
                errorDetail: mintError?.detail ?? null,
                contractMissing: !YONDER_CONTRACT_ADDRESS,
              }}
            />
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(success.ipfsHash);
                }}
                className="rounded-sm border border-line px-5 py-2.5 font-serif text-sm text-ink transition hover:bg-paper"
              >
                {t("atelier_copy_key")}
              </button>
              {publicUrlForStorageKey(success.ipfsHash) ? (
                <a
                  href={publicUrlForStorageKey(success.ipfsHash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-sm border border-line px-5 py-2.5 font-serif text-sm text-ink transition hover:bg-paper"
                >
                  {t("atelier_open_cipher")}
                </a>
              ) : (
                <span className="rounded-sm border border-line px-5 py-2.5 font-serif text-xs text-stone">
                  {t("atelier_storage_env_hint")}
                </span>
              )}
            </div>
            <p className="text-center">
              <button
                type="button"
                onClick={reset}
                className="font-display text-[11px] uppercase tracking-[0.22em] text-stone underline-offset-4 transition hover:text-ink hover:underline"
              >
                {t("atelier_publish_another")}
              </button>
            </p>
          </div>
        </section>
      )}
    </EditorialPageLayout>
  );
}
