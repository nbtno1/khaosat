// Run from the standalone directory. All workers inherit the same build and environment.
const cluster = require("node:cluster");
const path = require("node:path");
const count = Number(process.env.APP_WORKERS || 1);
if (!Number.isInteger(count) || count < 1 || count > 4) throw Error("APP_WORKERS must be 1–4");
if (count === 1) {
  require(path.resolve("server.js"));
} else {
  cluster.setupPrimary({ exec: path.resolve("server.js") });
  let stopping = false;
  let crashes = [];
  function stop(code) {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    for (const worker of Object.values(cluster.workers)) worker.process.kill("SIGTERM");
    setTimeout(() => {
      for (const worker of Object.values(cluster.workers)) worker.process.kill("SIGKILL");
    }, 9000).unref();
  }
  process.on("SIGINT", () => stop(0));
  process.on("SIGTERM", () => stop(0));
  cluster.on("exit", () => {
    if (stopping) return;
    crashes = crashes.filter(t => Date.now() - t < 60000);
    crashes.push(Date.now());
    if (crashes.length > 5) return stop(1);
    setTimeout(() => { if (!stopping) cluster.fork(); }, 1000);
  });
  for (let i = 0; i < count; i++) cluster.fork();
}
