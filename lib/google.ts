import { drive_v3, auth } from "googleapis/build/src/apis/drive";
import { createHash, randomBytes } from "node:crypto";
import type { z } from "zod";
import { Fault, googleError } from "./errors";
import { env } from "./env";
import { input, inspectMeta, types, clean } from "./validation";
export const spreadsheet = "application/vnd.google-apps.spreadsheet";
let owner: InstanceType<typeof auth.OAuth2> | undefined;
function credentials() {
  if (!owner) {
    const e = env();
    owner = new auth.OAuth2(e.AUTH_GOOGLE_ID, e.AUTH_GOOGLE_SECRET);
    owner.setCredentials({ refresh_token: e.GOOGLE_DRIVE_REFRESH_TOKEN });
  }
  return owner;
}
function digest(receipt: string) {
  return createHash("sha256").update(receipt).digest("hex");
}
async function retry<T>(action: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await action();
    } catch (error) {
      if (error instanceof Fault) throw error;
      const e = error as {
        response?: {
          status: number;
          data?: { error?: { errors?: { reason: string }[] } | string };
        };
      };
      const status = e.response?.status ?? 502;
      const detail = e.response?.data?.error;
      if (detail === "invalid_grant")
        throw new Fault(
          "GOOGLE_API_ERROR",
          "Koneksi Google Drive perlu diperbarui oleh pengelola.",
        );
      if (i < 5 && (status === 429 || status >= 500)) {
        await new Promise((r) => setTimeout(r, (2 ** i + Math.random()) * 300));
        continue;
      }
      throw googleError(
        status,
        typeof detail === "object" ? detail?.errors?.[0]?.reason : undefined,
      );
    }
  }
}
export async function start(f: z.infer<typeof input>, origin: string) {
  const e = env(),
    ext = inspectMeta(f, e.MAX_UPLOAD_MB),
    receipt = randomBytes(32).toString("hex");
  const response = await retry(() =>
    credentials().request({
      url: "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id",
      method: "POST",
      retry: false,
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "X-Upload-Content-Length": String(f.size),
        "X-Upload-Content-Type": types[ext],
      },
      data: {
        name: clean(f.name || f.fileName.replace(/\.[^.]+$/, "")),
        mimeType: spreadsheet,
        parents: [e.GOOGLE_DRIVE_FOLDER_ID],
        appProperties: { uploadReceipt: digest(receipt) },
      },
    }),
  );
  const url = response.headers.get("location");
  if (!url || new URL(url).origin !== "https://www.googleapis.com")
    throw new Fault(
      "GOOGLE_API_ERROR",
      "Sesi upload Google Drive tidak tersedia.",
    );
  return { uploadUrl: url, receipt };
}
export async function completeSmall(url: string, body: Buffer, mime: string) {
  return retry(async () => {
    const r = await fetch(url, {
      method: "PUT",
      redirect: "error",
      headers: { "Content-Type": mime },
      body: new Uint8Array(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw { response: { status: r.status, data } };
    if (typeof data.id !== "string")
      throw new Fault("GOOGLE_API_ERROR", "Konversi belum selesai.");
    return { id: data.id as string };
  });
}
export async function finalize(fileId: string, receipt: string) {
  const drive = new drive_v3.Drive({ auth: credentials() });
  return retry(async () => {
    const { data } = await drive.files.get(
      {
        fileId,
        supportsAllDrives: true,
        fields:
          "name,mimeType,trashed,parents,appProperties,permissions(id,type,role,allowFileDiscovery)",
      },
      { retry: false },
    );
    if (
      !data.name ||
      data.trashed ||
      data.mimeType !== spreadsheet ||
      !data.parents?.includes(env().GOOGLE_DRIVE_FOLDER_ID) ||
      data.appProperties?.uploadReceipt !== digest(receipt)
    )
      throw new Fault(
        "INVALID_INPUT",
        "Spreadsheet tidak cocok dengan unggahan ini.",
      );
    const publicAccess = data.permissions?.find((p) => p.type === "anyone");
    try {
      if (!publicAccess) {
        await drive.permissions.create(
          {
            fileId,
            supportsAllDrives: true,
            requestBody: {
              type: "anyone",
              role: "writer",
              allowFileDiscovery: false,
            },
          },
          { retry: false },
        );
      } else if (
        publicAccess.role !== "writer" ||
        publicAccess.allowFileDiscovery
      ) {
        await drive.permissions.update(
          {
            fileId,
            supportsAllDrives: true,
            permissionId: publicAccess.id!,
            requestBody: { role: "writer", allowFileDiscovery: false },
          },
          { retry: false },
        );
      }
    } catch (error) {
      const e = error as {
        response?: {
          status: number;
          data?: { error?: { errors?: { reason: string }[] } };
        };
      };
      if (
        e.response?.status === 403 &&
        !/quota|ratelimit/i.test(
          e.response.data?.error?.errors?.[0]?.reason ?? "",
        )
      )
        throw new Fault(
          "GOOGLE_API_ERROR",
          "File sudah tersimpan. Google Drive menolak akses edit publik. Hubungi pengelola.",
        );
      throw error;
    }
    return {
      id: fileId,
      name: data.name,
      webViewLink: "https://docs.google.com/spreadsheets/d/" + fileId + "/edit",
    };
  });
}
