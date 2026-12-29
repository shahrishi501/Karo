const key = "karigar-v2";
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.mode === "navigate" ||
    r.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api") ||
    r.headers.has("rsc")
  )
    return;
  event.respondWith(
    caches.open(key).then(async (cache) => {
      try {
        const response = await fetch(r);
        if (response.ok) await cache.put(r, response.clone());
        return response;
      } catch {
        return (await cache.match(r)) || Response.error();
      }
    }),
  );
});
