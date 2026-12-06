const status = {
  UNAUTHENTICATED: 401,
  SESSION_EXPIRED: 401,
  INVALID_INPUT: 400,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_TYPE: 415,
  QUOTA_EXCEEDED: 429,
  GOOGLE_API_ERROR: 502,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};
export class Fault extends Error {
  constructor(
    readonly code: keyof typeof status,
    message: string,
  ) {
    super(message);
  }
  response() {
    return Response.json(
      { error: { code: this.code, message: this.message } },
      { status: status[this.code] },
    );
  }
}
export function googleError(status: number, reason?: string) {
  if (reason === "storageQuotaExceeded")
    return new Fault("QUOTA_EXCEEDED", "Penyimpanan Google Drive penuh.");
  if (status === 429 || reason === "rateLimitExceeded")
    return new Fault(
      "RATE_LIMITED",
      "Batas permintaan Google tercapai. Coba lagi sebentar.",
    );
  if (status === 401)
    return new Fault(
      "GOOGLE_API_ERROR",
      "Koneksi Drive pengelola telah berakhir. Hubungi pengelola aplikasi.",
    );
  if (status === 400 || status === 403 || status === 404)
    return new Fault(
      "INVALID_INPUT",
      "Google menolak file atau folder tujuan. Periksa izin dan format.",
    );
  return new Fault(
    "GOOGLE_API_ERROR",
    "Google Drive belum dapat menyelesaikan permintaan.",
  );
}
