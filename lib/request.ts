// Bound foreground requests. Only reads may be replayed after a dropped connection.
export async function appFetch(path: string, init: RequestInit = {}) {
  const read = !init.method || init.method === "GET";
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (init.signal?.aborted) throw init.signal.reason;
    init.signal?.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(() => controller.abort(), read ? 10000 : 60000);
    try {
      const response = await fetch(path, {
        ...init,
        signal: controller.signal,
      });
      if (read && !attempt && [502, 503, 504].includes(response.status))
        continue;
      return response;
    } catch {
      if (init.signal?.aborted) throw init.signal.reason;
      if (read && !attempt && navigator.onLine) continue;
      throw Error(
        read
          ? "Couldn’t load data. Check your connection and retry."
          : "Connection interrupted. Check whether your change was saved before retrying.",
      );
    } finally {
      clearTimeout(timeout);
      init.signal?.removeEventListener("abort", cancel);
    }
  }
}
