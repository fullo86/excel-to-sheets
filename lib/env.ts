import { z } from "zod";
export function env() {
  const schema = z.object({
    APP_URL: z.string().url(),
    AUTH_GOOGLE_ID: z.string().min(1),
    AUTH_GOOGLE_SECRET: z.string().min(1),
    GOOGLE_DRIVE_REFRESH_TOKEN: z.string().min(1),
    GOOGLE_DRIVE_FOLDER_ID: z.string().regex(/^[\w-]+$/),
    MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(50),
  });
  const result = schema.safeParse(process.env);
  if (!result.success)
    throw new Error(
      "Konfigurasi belum lengkap: " +
        result.error.issues.map((i) => i.path.join(".")).join(", "),
    );
  if (
    process.env.VERCEL &&
    (!process.env.UPSTASH_REDIS_REST_URL?.startsWith("https://") ||
      !process.env.UPSTASH_REDIS_REST_TOKEN)
  )
    throw new Error(
      "Konfigurasikan Upstash Redis untuk batas upload publik di Vercel.",
    );
  return result.data;
}
