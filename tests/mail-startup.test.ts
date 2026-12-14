import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { register } from "../src/instrumentation";

test("DB unavailable during startup is reported, poller resumes and queue errors stay visible", async t => {
  process.env.NEXT_RUNTIME = "nodejs";
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27019/khaosat_admin_demo_20261123_tests";
  let run!: () => Promise<void>;
  const log: string[] = [];
  t.mock.method(console, "error", (s: string) => log.push(s));
  t.mock.method(globalThis, "setInterval", (fn: typeof run) => {
    run = fn;
    return { unref() {} };
  });
  let tries = 0;
  t.mock.method(mongoose, "connect", async () => {
    if (++tries < 3) throw new Error("do-not-log-secret");
    return mongoose;
  });
  const { User } = await import("../src/models/User");
  let polls = 0;
  t.mock.method(User, "updateMany", async () => {
    if (++polls === 1) throw new Error("do-not-log-secret");
    return { modifiedCount: 0 };
  });
  t.mock.method(User, "exists", async () => false);
  await register();
  await run();
  await run();
  await run();
  assert.equal(polls, 2);
  assert.equal(tries, 3);
  assert.deepEqual(log.map(x => JSON.parse(x).event), ["db.unavailable", "db.unavailable", "email.worker"]);
  assert.equal(JSON.parse(log[2]).stage, "queue");
  assert.ok(!log.join("").includes("do-not-log-secret"));
});
