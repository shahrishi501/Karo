// Only cache immutable public assets. Pages and account requests stay network-only.
const key = "karigar-static-v3";
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.delete("karigar-v2"));
});
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    !u.pathname.startsWith("/_next/static/") ||
    r.mode === "navigate" ||
    r.headers.has("authorization") ||
    r.headers.has("rsc")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(key);
      let response;
      try {
        response = await fetch(r);
      } catch {
        return (await cache.match(r)) || Response.error();
      }
      const policy = response.headers.get("cache-control") || "";
      if (
        response.ok &&
        !response.redirected &&
        /immutable/i.test(policy) &&
        !/no-store|private/i.test(policy)
      ) {
        await cache.put(r, response.clone()).catch(() => {});
      }
      return response;
    })(),
  );
});
