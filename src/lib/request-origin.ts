/**
 * Resolve the effective protocol seen by the browser, respecting reverse proxy
 * headers (e.g. Nginx / Load Balancer TLS termination setting x-forwarded-proto: https).
 */
export function resolveRequestProtocol(
  forwardedProto: string | null | undefined,
  fallbackProtocol: string
): string {
  const first = forwardedProto?.split(",")[0]?.trim().toLowerCase();
  if (first === "https" || first === "https:") return "https:";
  if (first === "http" || first === "http:") return "http:";
  return fallbackProtocol;
}

export function resolvePublicOrigin(request: {
  headers: Headers;
  nextUrl: { protocol: string; origin: string };
}): string {
  const configured = process.env.APP_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return new URL(configured).origin;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const protocol = resolveRequestProtocol(request.headers.get("x-forwarded-proto"), request.nextUrl.protocol);
  return host ? new URL(protocol + "//" + host).origin : request.nextUrl.origin;
}

/**
 * Compare the browser origin with the actual Host header, including scheme and port.
 * Next may use its listen hostname (e.g. [::1]) in nextUrl instead of the browser hostname,
 * and behind a TLS-terminating reverse proxy nextUrl.protocol is http: while Origin is https:.
 */
export function isSameRequestOrigin(
  origin: string | null,
  host: string | null,
  protocol: string,
  forwardedProto?: string | null
): boolean {
  const effectiveProtocol = resolveRequestProtocol(forwardedProto, protocol);
  if (!origin || !host || !["http:", "https:"].includes(effectiveProtocol)) {
    return false;
  }
  try {
    const source = new URL(origin);
    const target = new URL(effectiveProtocol + "//" + host);
    if (
      source.username ||
      source.password ||
      source.pathname !== "/" ||
      source.search ||
      source.hash
    ) {
      return false;
    }
    return source.origin === target.origin;
  } catch {
    return false;
  }
}
