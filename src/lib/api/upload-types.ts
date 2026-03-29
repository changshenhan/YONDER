export type UploadErrorCode =
  | "MISSING_PINATA_JWT"
  | "REQUEST_BODY_TOO_LARGE"
  | "INVALID_FORM_DATA"
  | "MISSING_OR_INVALID_FILE_FIELD"
  | "FILE_TOO_LARGE"
  | "EMPTY_FILE"
  | "PINATA_NETWORK_ERROR"
  | "PINATA_UNAUTHORIZED"
  | "PINATA_FORBIDDEN"
  | "PINATA_BAD_REQUEST"
  | "PINATA_PAYLOAD_TOO_LARGE"
  | "PINATA_RATE_LIMITED"
  | "PINATA_SERVER_ERROR"
  | "PINATA_UNKNOWN_ERROR"
  | "PINATA_INVALID_JSON"
  | "PINATA_MISSING_IPFS_HASH"
  | "WEB2_UPLOAD_FAILED"
  | "WEB2_INVALID_RESPONSE";

export type UploadErrorBody = {
  ok: false;
  code: UploadErrorCode;
  message: string;
  details?: Record<string, unknown>;
};

export type UploadSuccessBody = {
  ok: true;
  storageId: string;
  IpfsHash: string;
};
