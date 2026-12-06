import type { NextRequest } from "next/server";
import { api, bounded } from "@/lib/api";
import { input, inspectMeta, types, magic } from "@/lib/validation";
import { env } from "@/lib/env";
import { Fault } from "@/lib/errors";

import { start, completeSmall } from "@/lib/google";
export function POST(r: NextRequest) {
  return api(r, async () => {
    const f = input.parse(
      JSON.parse(decodeURIComponent(r.headers.get("x-upload-meta") ?? "{}")),
    );
    const ext = inspectMeta(f, Math.min(4, env().MAX_UPLOAD_MB));
    const bytes = await bounded(r, f.size);
    if (bytes.length !== f.size || !magic(ext, bytes.subarray(0, 512)))
      throw new Fault("INVALID_INPUT", "Isi file tidak sesuai.");
    const { uploadUrl, receipt } = await start(f, r.headers.get("origin")!);
    const { id } = await completeSmall(uploadUrl, bytes, types[ext]);
    return { id, receipt };
  });
}
