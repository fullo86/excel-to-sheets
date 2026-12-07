
import { expect, it } from "vitest";
import {
  acceptsOrigin,
  allowedOrigins,
} from "../../lib/origin";

it("allows exact production and deployment origins, not arbitrary Vercel hosts", () => {
  const origins = allowedOrigins(
    "https://example.com",
    {
      VERCEL: "1",
      VERCEL_ENV: "production",
      VERCEL_URL: "example-deploy.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL:
        "example.vercel.app",
    }
  );

  for (const origin of origins) {
    expect(
      acceptsOrigin(origin, "same-origin", origins)
    ).toBe(true);
  }

  for (const origin of [
    null,
    "null",
    "https://evil.vercel.app",
    "https://example.com.evil.org",
  ]) {
    expect(
      acceptsOrigin(origin, "same-origin", origins)
    ).toBe(false);
  }

  expect(
    acceptsOrigin(
      "https://example.com",
      "cross-site",
      origins
    )
  ).toBe(false);
});

it("allows configured localhost and isolates preview", () => {
  const origins = allowedOrigins(
    "http://localhost:3000",
    {
      VERCEL: "1",
      VERCEL_ENV: "preview",
      VERCEL_URL: "preview.vercel.app",
    }
  );

  expect(
    acceptsOrigin(
      "http://localhost:3000",
      null,
      origins
    )
  ).toBe(true);

  expect(
    acceptsOrigin(
      "https://preview.vercel.app",
      null,
      origins
    )
  ).toBe(false);
});
