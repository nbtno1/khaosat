import test from "node:test";
import assert from "node:assert/strict";
import { mailDatabase, transientDatabaseError } from "../src/lib/mail-db";

const timeout = () => Object.assign(new Error("sensitive-test-value"), { name: "MongoNetworkTimeoutError" });

test("mail queue retries only safe database operations and redacts diagnostics", async t => {
  const events: string[] = [];
  t.mock.method(console, "warn", (line: string) => events.push(line));
  assert.equal(transientDatabaseError(timeout()), true);
  assert.equal(transientDatabaseError(new Error("timeout")), false);

  let sends = 0;
  let saves = 0;
  const send = async () => {
    sends++;
    return mailDatabase("sent", async () => {
      if (++saves === 1) throw timeout();
      return true;
    });
  };
  assert.equal(await send(), true);
  assert.equal(sends, 1);
  assert.equal(saves, 2);
  let claims = 0;
  await assert.rejects(mailDatabase("claim", async () => { claims++; throw timeout(); }));
  assert.equal(claims, 1);
  let reads = 0;
  await assert.rejects(mailDatabase("lookup", async () => { reads++; throw timeout(); }));
  assert.equal(reads, 2);
  let settings = 0;
  await assert.rejects(mailDatabase("settings", async () => { settings++; throw new Error("sensitive-test-value"); }));
  assert.equal(settings, 1);
  assert.deepEqual(events.map(line => JSON.parse(line).retry), [true, false, true, false]);
  assert.ok(!events.join("").includes("sensitive-test-value"));
});
