import type { NextRequest } from "next/server";
import { api, json } from "@/lib/api";
import { input } from "@/lib/validation";
import { start } from "@/lib/google";
export function POST(r: NextRequest) {
  return api(r, async () =>
    start(input.parse(await json(r)), r.headers.get("origin")!),
  );
}
