/**
 * Resolves the public canonical origin for redirects and OAuth callbacks.
 * Works seamlessly across local development, Docker, and VPS reverse-proxy deployments
 * (Nginx, Caddy, Cloudflare, PM2, etc.).
 */
export function getAppOrigin(headersList?: { get(name: string): string | null }): string {
  // 1. Explicit environment variable configured on VPS (.env)
  const envUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;
  if (envUrl) {
    return envUrl.replace(/\/$/, "");
  }

  if (!headersList) {
    return "http://localhost:3000";
  }

  // 2. Check X-Forwarded-Host from reverse proxy
  const forwardedHost = headersList.get("x-forwarded-host");
  const forwardedProto = headersList.get("x-forwarded-proto");

  if (forwardedHost) {
    const host = forwardedHost.split(",")[0].trim();
    const proto =
      forwardedProto?.split(",")[0].trim() ||
      (host.includes("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  }

  // 3. Check Referer or Origin headers if host is localhost/internal
  const referer = headersList.get("referer");
  if (referer) {
    try {
      const parsed = new URL(referer);
      if (!parsed.hostname.includes("localhost") && !parsed.hostname.includes("127.0.0.1")) {
        return parsed.origin;
      }
    } catch {}
  }

  const originHeader = headersList.get("origin");
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (!parsed.hostname.includes("localhost") && !parsed.hostname.includes("127.0.0.1")) {
        return parsed.origin;
      }
    } catch {}
  }

  // 4. Fallback to Host header
  const rawHost = headersList.get("host") || "localhost:3000";
  const protocol =
    forwardedProto ||
    (rawHost.includes("localhost") || rawHost.includes("127.0.0.1") ? "http" : "https");

  return `${protocol}://${rawHost}`;
}
