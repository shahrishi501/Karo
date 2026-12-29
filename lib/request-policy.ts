// A configured public origin takes precedence over deployment proxy headers.
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  if (!origin || (site && site !== "same-origin" && site !== "none"))
    return false;
  try {
    const expected = new URL(process.env.APP_ORIGIN || req.url);
    if (!process.env.APP_ORIGIN) {
      const host = req.headers.get("host");
      if (!host) return false;
      return origin === expected.protocol + "//" + host;
    }
    return origin === expected.origin;
  } catch {
    return false;
  }
}
