import { setTimeout as wait } from "node:timers/promises";

// Never include raw database messages, server names or recipient data in logs.
const temporary = new Set([
  "MongoNetworkError", "MongoNetworkTimeoutError", "MongoServerSelectionError",
  "MongooseServerSelectionError", "MongoPoolClearedError", "MongoWaitQueueTimeoutError",
  "MongoNotConnectedError", "MongoTopologyClosedError", "MongoServerClosedError",
]);
export function transientDatabaseError(error: unknown) {
  if (!(error instanceof Error)) return false;
  return temporary.has(error.name) ||
    (error.name === "MongooseError" && /buffering timed out after/.test(error.message)) ||
    (error.name === "MongoServerError" && "code" in error &&
      [6, 7, 89, 91, 189, 10107, 11600, 11602, 13435].includes(Number(error.code)));
}

export type MailStep = "expire" | "lookup" | "settings" | "claim" | "sent" | "failed";
export async function mailDatabase<T>(step: MailStep, operation: () => PromiseLike<T>): Promise<T> {
  try { return await operation(); }
  catch (error) {
    const transient = transientDatabaseError(error);
    // A claim increments the attempt counter. An uncertain result must keep its lease.
    const retry = transient && step !== "claim";
    console.warn(JSON.stringify({ event: "email.db", step, transient, retry, pid: process.pid, time: new Date().toISOString() }));
    if (!retry) throw error;
    await wait(500);
    return await operation();
  }
}
