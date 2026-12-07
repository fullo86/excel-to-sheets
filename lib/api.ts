
import type { NextRequest } from "next/server";
import { ZodError } from "zod";

import { env } from "./env";
import { Fault } from "./errors";
import { limit } from "./rate-limit";
import { allowedOrigins, acceptsOrigin } from "./origin";

export async function api(
  r: NextRequest,
  fn: () => Promise<unknown>
) {
  try {
    const e = env();

    const allowed = allowedOrigins(
      e.APP_URL,
      process.env
    );

    const origin = r.headers.get("origin");

    if (
      !acceptsOrigin(
        origin,
        r.headers.get("sec-fetch-site"),
        allowed
      )
    ) {
      console.warn("[ORIGIN_VALIDATION_FAILED]", {
        origin: origin?.slice(0, 300),
        fetchSite: r.headers.get("sec-fetch-site"),
        allowed: [...allowed],
      });

      throw new Fault(
        "INVALID_INPUT",
        "Asal permintaan tidak valid."
      );
    }

    await limit(
      r.headers,
      r.nextUrl.pathname.endsWith("/finalize")
        ? "finalize"
        : "upload"
    );

    return Response.json(await fn(), {
      headers: {
        "Cache-Control": "no-store",
      },
    });

  } catch (e) {
    if (e instanceof Fault) {
      return e.response();
    }

    if (
      e instanceof ZodError ||
      e instanceof SyntaxError
    ) {
      return new Fault(
        "INVALID_INPUT",
        "Parameter tidak valid."
      ).response();
    }

    return new Fault(
      "INTERNAL",
      "Permintaan gagal diproses."
    ).response();
  }
}

export async function bounded(
  r: Request,
  max: number
) {
  if (Number(r.headers.get("content-length")) > max) {
    throw new Fault(
      "FILE_TOO_LARGE",
      "Ukuran permintaan melebihi batas."
    );
  }

  const reader = r.body?.getReader();

  if (!reader) {
    throw new Fault(
      "INVALID_INPUT",
      "Isi permintaan kosong."
    );
  }

  const parts: Buffer[] = [];
  let total = 0;

  for (;;) {
    const { value, done } = await reader.read();

    if (done) break;

    total += value.length;

    if (total > max) {
      await reader.cancel();

      throw new Fault(
        "FILE_TOO_LARGE",
        "Ukuran permintaan melebihi batas."
      );
    }

    parts.push(Buffer.from(value));
  }

  return Buffer.concat(parts);
}

export async function json(r: Request) {
  return JSON.parse(
    (await bounded(r, 8192)).toString("utf8")
  ) as unknown;
}
