import { fork, type ChildProcess } from "node:child_process";
import path from "node:path";
import type { Job } from "./report-child";
import { ReportVersionError } from "./analytics-aggregation.service";

type Reply = { data?: unknown; failed?: boolean; version?: string };
let child: ChildProcess | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let tail = Promise.resolve();
let pending = 0;

function execute(job: Job) {
  clearTimeout(idle);
  const prod = process.env.NODE_ENV === "production";
  const worker = child ??= fork(path.resolve(process.cwd(), prod ? ".next/report-worker.cjs" : "src/services/report-child.ts"), [], {
    execArgv: prod ? [] : ["--import", "tsx"],
    env: { ...process.env, KHAOSAT_REPORT_CHILD: "1", MONGO_POOL_SIZE: "3" },
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  });
  return new Promise<unknown>((resolve, reject) => {
    let settled = false;
    function finish(reply?: Reply) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.off("message", finish);
      worker.off("exit", fail);
      worker.off("error", fail);
      const stop = () => {
        if (child === worker) child = undefined;
        if (worker.exitCode === null && !worker.killed) worker.kill();
      };
      if (!reply) stop();
      else {
        idle = setTimeout(stop, 60000);
        idle.unref();
      }
      if (reply?.version) reject(new ReportVersionError(reply.version));
      else if (!reply || reply.failed) reject(new Error("Report worker unavailable"));
      else resolve(reply.data);
    }
    const fail = () => finish();
    const timer = setTimeout(fail, 90000);
    worker.once("message", finish);
    worker.once("error", fail);
    worker.once("exit", fail);
    worker.send(job, error => { if (error) fail(); });
  });
}

// Serialize heavy work per app process and bound both queue size and wait time.
export async function runReport(job: Job) {
  if (process.env.NODE_ENV !== "production" && !process.env.KHAOSAT_REPORT_FORK) {
    return (await import("./report-child")).generate(job);
  }
  if (pending >= 6) throw new Error("Report queue full");
  pending++;
  const queued = Date.now();
  const result = tail.then(() => {
    if (Date.now() - queued > 30000) throw new Error("Report queue timeout");
    return execute(job);
  });
  tail = result.then(() => {}, () => {});
  try { return await result; } finally { pending--; }
}
