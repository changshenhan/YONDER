import { NextResponse, type NextRequest } from "next/server";
import { MAX_UPLOAD_BYTES } from "@/lib/api/upload-constants";
import { parseStorageIdFromWeb2Json } from "@/lib/api/parse-web2-upload";
import type {
  UploadErrorBody,
  UploadErrorCode,
  UploadSuccessBody,
} from "@/lib/api/upload-types";

/**
 * 使用 Edge Runtime，与 Next.js 14 建议一致。
 */
export const runtime = "edge";

const PINATA_PIN_FILE_URL =
  "https://api.pinata.cloud/pinning/pinFileToIPFS" as const;

/** 前端 FormData 中加密文件的字段名 */
const FILE_FIELD_NAME = "file" as const;

export type { UploadErrorBody, UploadErrorCode, UploadSuccessBody };

function jsonError(
  body: UploadErrorBody,
  status: number,
): NextResponse<UploadErrorBody> {
  return NextResponse.json(body, { status });
}

function mapPinataStatusToCode(status: number): UploadErrorCode {
  if (status === 401) return "PINATA_UNAUTHORIZED";
  if (status === 403) return "PINATA_FORBIDDEN";
  if (status === 400) return "PINATA_BAD_REQUEST";
  if (status === 413) return "PINATA_PAYLOAD_TOO_LARGE";
  if (status === 429) return "PINATA_RATE_LIMITED";
  if (status >= 500) return "PINATA_SERVER_ERROR";
  return "PINATA_UNKNOWN_ERROR";
}

function parsePositiveIntHeader(value: string | null): number | undefined {
  if (value == null || value === "") return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function successBody(storageId: string): UploadSuccessBody {
  const id = storageId.trim();
  return { ok: true, storageId: id, IpfsHash: id };
}

async function uploadToWeb2(
  uploadUrl: string,
  fileName: string,
  entry: Blob,
): Promise<
  | { ok: true; storageId: string }
  | { ok: false; code: UploadErrorCode; message: string; details?: unknown }
> {
  const apiKey = process.env.YONDER_STORAGE_API_KEY?.trim();
  const body = new FormData();
  body.append(FILE_FIELD_NAME, entry, fileName);

  const headers: Record<string, string> = {};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let res: Response;
  try {
    res = await fetch(uploadUrl, {
      method: "POST",
      headers,
      body,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: "WEB2_UPLOAD_FAILED",
      message: "连接 Web2 上传地址失败。",
      details: { reason: message },
    };
  }

  const rawText = await res.text();
  let json: unknown;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    return {
      ok: false,
      code: "WEB2_INVALID_RESPONSE",
      message: "Web2 上传返回非 JSON，无法解析存储键。",
      details: { status: res.status, snippet: rawText.slice(0, 400) },
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      code: "WEB2_UPLOAD_FAILED",
      message: "Web2 上传被拒绝或未成功。",
      details: { status: res.status, body: json },
    };
  }

  const storageId = parseStorageIdFromWeb2Json(json);
  if (!storageId) {
    return {
      ok: false,
      code: "WEB2_INVALID_RESPONSE",
      message:
        "Web2 响应中未找到 storageId / id / key / path 等存储键字段。",
      details: { body: json },
    };
  }

  return { ok: true, storageId };
}

async function uploadToPinata(
  fileName: string,
  entry: Blob,
): Promise<
  | { ok: true; storageId: string }
  | { ok: false; code: UploadErrorCode; message: string; details?: unknown }
> {
  const jwt = process.env.PINATA_JWT?.trim();
  if (!jwt) {
    return {
      ok: false,
      code: "MISSING_PINATA_JWT",
      message:
        "未配置 Web2 上传且未配置 PINATA_JWT。请在 .env.local 中设置 YONDER_STORAGE_UPLOAD_URL 或 PINATA_JWT。",
    };
  }

  const pinataBody = new FormData();
  pinataBody.append("file", entry, fileName);

  let pinataRes: Response;
  try {
    pinataRes = await fetch(PINATA_PIN_FILE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${jwt}`,
      },
      body: pinataBody,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: "PINATA_NETWORK_ERROR",
      message: "连接 Pinata 失败（网络或 DNS）。",
      details: { reason: message },
    };
  }

  const rawText = await pinataRes.text();
  let pinataJson: unknown;
  try {
    pinataJson = rawText ? JSON.parse(rawText) : null;
  } catch {
    return {
      ok: false,
      code: "PINATA_INVALID_JSON",
      message: "Pinata 返回非 JSON 正文，无法解析。",
      details: {
        pinataStatus: pinataRes.status,
        snippet: rawText.slice(0, 512),
      },
    };
  }

  if (!pinataRes.ok) {
    const code = mapPinataStatusToCode(pinataRes.status);
    return {
      ok: false,
      code,
      message: "Pinata 拒绝或未处理本次上传。",
      details: {
        pinataStatus: pinataRes.status,
        pinataBody: pinataJson,
      },
    };
  }

  const hash =
    pinataJson &&
    typeof pinataJson === "object" &&
    "IpfsHash" in pinataJson &&
    typeof (pinataJson as { IpfsHash: unknown }).IpfsHash === "string"
      ? (pinataJson as { IpfsHash: string }).IpfsHash.trim()
      : "";

  if (!hash) {
    return {
      ok: false,
      code: "PINATA_MISSING_IPFS_HASH",
      message: "Pinata 响应成功但未包含字符串字段 IpfsHash。",
      details: { pinataBody: pinataJson },
    };
  }

  return { ok: true, storageId: hash };
}

/**
 * POST：multipart `file` → 优先上传至环境变量 `YONDER_STORAGE_UPLOAD_URL`（Web2），
 * 否则回退 Pinata IPFS。返回 `storageId`（与兼容字段 `IpfsHash` 相同）。
 */
export async function POST(
  request: NextRequest,
): Promise<NextResponse<UploadSuccessBody | UploadErrorBody>> {
  const contentLength = parsePositiveIntHeader(
    request.headers.get("content-length"),
  );
  if (contentLength !== undefined && contentLength > MAX_UPLOAD_BYTES) {
    return jsonError(
      {
        ok: false,
        code: "REQUEST_BODY_TOO_LARGE",
        message: `请求体超过允许大小（Content-Length > ${MAX_UPLOAD_BYTES} 字节）。`,
        details: {
          maxBytes: MAX_UPLOAD_BYTES,
          contentLength,
        },
      },
      413,
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError(
      {
        ok: false,
        code: "INVALID_FORM_DATA",
        message: "无法解析 multipart/form-data，请检查请求格式与边界。",
      },
      400,
    );
  }

  const entry = formData.get(FILE_FIELD_NAME);
  if (!(entry instanceof Blob)) {
    return jsonError(
      {
        ok: false,
        code: "MISSING_OR_INVALID_FILE_FIELD",
        message: `缺少或类型错误：请使用字段名 "${FILE_FIELD_NAME}" 上传一个 File/Blob。`,
      },
      400,
    );
  }

  if (entry.size > MAX_UPLOAD_BYTES) {
    return jsonError(
      {
        ok: false,
        code: "FILE_TOO_LARGE",
        message: `文件体积超过上限（>${MAX_UPLOAD_BYTES} 字节）。`,
        details: {
          maxBytes: MAX_UPLOAD_BYTES,
          actualBytes: entry.size,
        },
      },
      413,
    );
  }

  if (entry.size === 0) {
    return jsonError(
      {
        ok: false,
        code: "EMPTY_FILE",
        message: "拒绝上传空文件。",
        details: { actualBytes: 0 },
      },
      400,
    );
  }

  const uploadName =
    entry instanceof File && entry.name ? entry.name : "encrypted.bin";

  const web2Url = process.env.YONDER_STORAGE_UPLOAD_URL?.trim();

  let result:
    | { ok: true; storageId: string }
    | { ok: false; code: UploadErrorCode; message: string; details?: unknown };

  if (web2Url) {
    result = await uploadToWeb2(web2Url, uploadName, entry);
  } else {
    result = await uploadToPinata(uploadName, entry);
  }

  if (!result.ok) {
    return jsonError(
      {
        ok: false,
        code: result.code,
        message: result.message,
        details: result.details as Record<string, unknown> | undefined,
      },
      result.code.startsWith("PINATA") || result.code === "MISSING_PINATA_JWT"
        ? 502
        : 502,
    );
  }

  return NextResponse.json(successBody(result.storageId));
}
