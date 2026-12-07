import axios, { AxiosError } from "axios";

export type TelebirrErrorCode =
  | "HTTP_ERROR"
  | "TLS_CERT_ERROR"
  | "CONFIG_ERROR"
  | "SDK_ERROR";

export class TelebirrError extends Error {
  code: TelebirrErrorCode;
  status?: number;
  data?: unknown;
  constructor(message: string, opts: { code: TelebirrErrorCode; status?: number; data?: unknown; cause?: unknown } ) {
    super(message);
    this.name = "TelebirrError";
    this.code = opts.code;
    this.status = opts.status;
    this.data = opts.data;
    if ((opts as any).cause) {
      (this as any).cause = (opts as any).cause;
    }
  }
}

export function isCertVerificationError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const ax = err as AxiosError & { code?: string };
  const msg = ax.message || "";
  return (
    msg.includes("unable to verify the first certificate") ||
    msg.includes("self signed certificate") ||
    msg.includes("UNABLE_TO_VERIFY_LEAF_SIGNATURE") ||
    (ax.code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE") ||
    (ax.code === "SELF_SIGNED_CERT_IN_CHAIN")
  );
}

export function normalizeAxiosError(err: unknown, context: "token" | "preorder" = "preorder"): TelebirrError {
  if (axios.isAxiosError(err)) {
    const axErr = err as AxiosError<any>;
    const status = axErr.response?.status;
    const statusText = axErr.response?.statusText;
    const data = axErr.response?.data;
    const isCertErr = isCertVerificationError(err);
    const code: TelebirrErrorCode = isCertErr ? "TLS_CERT_ERROR" : "HTTP_ERROR";
    const ctxLabel = context === "token" ? "Token request" : "Preorder request";
    const msg = `${ctxLabel} failed [${code}]${status ? ` (${status}${statusText ? ` ${statusText}` : ""})` : ""}`;
    return new TelebirrError(
      `${msg}: ${typeof data === "string" ? data : JSON.stringify(data)} | Original: ${axErr.message}`,
      { code, status, data, cause: err }
    );
  }
  return new TelebirrError((err as Error)?.message || "Unknown error", { code: "SDK_ERROR", cause: err });
}

