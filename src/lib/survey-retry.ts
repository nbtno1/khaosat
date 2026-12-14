export async function submitWithRetry(body: string, signal: AbortSignal, notify: (seconds: number) => void) {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    let response: Response | undefined;
    try {
      response = await fetch("/api/public/survey/submit", {
        method: "POST", headers: { "Content-Type": "application/json" }, body, signal,
      });
      if (attempt === 2 || ![429, 502, 503, 504].includes(response.status)) return response;
    } catch (error) {
      if (signal.aborted || attempt === 2 || !(error instanceof TypeError)) throw error;
    }
    const header = response?.headers.get("Retry-After");
    const delay = header && /^\d+$/.test(header) ? Number(header) : 2 ** (attempt + 1);
    if (delay > 90 && response) return response;
    await response?.body?.cancel().catch(() => {});
    for (let i = Math.max(1, delay) + Math.floor(Math.random() * 4); i > 0; i--) {
      signal.throwIfAborted();
      notify(i);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    if (!signal.aborted) notify(0);
  }
}
