import type { NextRequest } from "next/server";
import { api, json } from "@/lib/api";
import { id } from "@/lib/validation";
import { z } from "zod";
import { finalize } from "@/lib/google";
export function POST(r: NextRequest) {
  return api(r, async () => {
    const data = z
      .object({ fileId: id, receipt: z.string().regex(/^[a-f0-9]{64}$/) })
      .strict()
      .parse(await json(r));
    return finalize(data.fileId, data.receipt);
  });
}
