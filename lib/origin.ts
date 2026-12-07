
type OriginEnvironment = Record<string, string | undefined>;

export function allowedOrigins(
  appUrl: string,
  vars: OriginEnvironment
) {
  const allowed = new Set([
    new URL(appUrl).origin
  ]);

  if (
    vars.VERCEL === "1" &&
    vars.VERCEL_ENV === "production"
  ) {
    for (const host of [
      vars.VERCEL_URL,
      vars.VERCEL_PROJECT_PRODUCTION_URL,
    ]) {
      if (
        host &&
        /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host)
      ) {
        allowed.add(
          new URL(`https://${host}`).origin
        );
      }
    }
  }

  return allowed;
}

export function acceptsOrigin(
  origin: string | null,
  fetchSite: string | null,
  allowed: ReadonlySet<string>
) {
  return (
    origin !== null &&
    allowed.has(origin) &&
    (
      fetchSite === null ||
      fetchSite === "same-origin"
    )
  );
}
