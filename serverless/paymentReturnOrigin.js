// Return to the exact site that started checkout. Preview deployments and
// branch aliases have separate browser login storage.
export function paymentReturnOrigin(req, appUrl) {
  const fallback = new URL(appUrl).origin;
  const source = req.headers?.origin;
  const host = req.headers?.host;

  if (typeof source !== "string" || typeof host !== "string") return fallback;

  try {
    const origin = new URL(source);
    const originHost = origin.host.toLowerCase();
    const appHost = new URL(fallback).host.toLowerCase();
    // Each Vercel deployment has its own browser login. Allow only this
    // project's Preview hosts, and only when the request came from that host.
    const isProjectPreview =
      /^upsc-test-series-[a-z0-9-]+-shraddha-bagade-s-projects\.vercel\.app$/.test(appHost) &&
      /^upsc-test-series-[a-z0-9-]+-shraddha-bagade-s-projects\.vercel\.app$/.test(originHost);
    if (
      origin.protocol !== "https:" ||
      origin.origin !== source ||
      originHost !== host.toLowerCase() ||
      (originHost !== appHost && !isProjectPreview)
    ) return fallback;
    return origin.origin;
  } catch {
    return fallback;
  }
}
