import { createHash } from "node:crypto";
import { Fault } from "./errors";
const buckets = new Map<string, number>();
export async function limit(headers: Headers, kind: "upload" | "finalize") {
  const ip = process.env.VERCEL
    ? headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown"
    : "local";
  const minute = Math.floor(Date.now() / 60000);
  const key =
    "sheets:" +
    kind +
    ":" +
    minute +
    ":" +
    createHash("sha256").update(ip).digest("hex");
  const globalKey = "sheets:" + kind + ":" + minute + ":global";
  const max = kind === "upload" ? 10 : 30;
  let allowed = false;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const script =
      "local a=redis.call('INCR',KEYS[1]); redis.call('EXPIRE',KEYS[1],120); local b=redis.call('INCR',KEYS[2]); redis.call('EXPIRE',KEYS[2],120); return {a,b}";
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["EVAL", script, 2, key, globalKey]),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok)
      throw new Fault("INTERNAL", "Pembatas unggahan belum tersedia.");
    const { result } = await response.json();
    allowed =
      Array.isArray(result) &&
      result.length === 2 &&
      result[0] <= max &&
      result[1] <= max * 10;
  } else {
    if (process.env.VERCEL)
      throw new Fault(
        "INTERNAL",
        "Konfigurasi pembatas unggahan belum lengkap.",
      );
    for (const k of buckets.keys())
      if (!k.includes(":" + minute + ":")) buckets.delete(k);
    const count = (buckets.get(key) ?? 0) + 1;
    buckets.set(key, count);
    allowed = count <= max;
  }
  if (!allowed)
    throw new Fault(
      "RATE_LIMITED",
      "Batas permintaan tercapai. Coba lagi dalam satu menit.",
    );
}
