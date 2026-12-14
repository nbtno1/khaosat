import assert from "node:assert/strict";
import test from "node:test";
import { submitWithRetry } from "../../src/lib/survey-retry";

test("retry reuses body, respects backoff, stops after two retries or cancellation", async t => {
  const body = JSON.stringify({ submissionId: "fixed" });
  const queue: (number | Error)[] = [429, new TypeError("offline"), 201, 400, 503, 504, 502, 429];
  const calls: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    calls.push(init.body);
    const status = queue.shift();
    if (status instanceof Error) throw status;
    return new Response(null, { status, headers: { "Retry-After": "3" } });
  });
  t.mock.method(Math, "random", () => 0);
  t.mock.method(globalThis, "setTimeout", (fn: () => void) => fn());
  const c = new AbortController();
  const ticks: number[] = [];
  const send = () => submitWithRetry(body, c.signal, n => ticks.push(n));
  assert.equal((await send()).status, 201);
  assert.deepEqual(ticks, [3, 2, 1, 0, 4, 3, 2, 1, 0]);
  assert.equal((await send()).status, 400);
  assert.equal((await send()).status, 502);
  await assert.rejects(submitWithRetry(body, c.signal, () => c.abort()), { name: "AbortError" });
  assert.deepEqual(calls, Array(8).fill(body));
});
