/** 业务错误码（与前端约定的稳定标识）。 */
export type ErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "PAIR_CODE_EXPIRED"
  | "PAIR_CODE_INVALID"
  | "DEVICE_REVOKED"
  | "FILE_NOT_FOUND"
  | "FILE_TOO_LARGE"
  | "UPLOAD_FAILED"
  | "NOTE_ARCHIVED"
  | "NOTE_VERSION_CONFLICT"
  | "NOTE_NOT_FOUND"
  | "INVALID_PAYLOAD"
  | "NETWORK_NOT_ALLOWED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

const DEFAULT_STATUS: Record<ErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  PAIR_CODE_EXPIRED: 400,
  PAIR_CODE_INVALID: 400,
  DEVICE_REVOKED: 403,
  FILE_NOT_FOUND: 404,
  FILE_TOO_LARGE: 413,
  UPLOAD_FAILED: 400,
  NOTE_ARCHIVED: 409,
  NOTE_VERSION_CONFLICT: 409,
  NOTE_NOT_FOUND: 404,
  INVALID_PAYLOAD: 400,
  NETWORK_NOT_ALLOWED: 403,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = DEFAULT_STATUS[code];
    this.details = details;
  }
}
