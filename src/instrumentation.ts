export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.MONGODB_URI) return;
  const { connectToDatabase } = await import("./lib/db");
  const { transientDatabaseError } = await import("./lib/mail-db");
  const { incident } = await import("./lib/operations");

  // Let the initial handshake finish before Next starts loading the remaining routes.
  // Never wait for SMTP to accept requests. A failed DB connection is retried by the poller.
  let connected = false;
  try {
    await connectToDatabase();
    connected = true;
  } catch {
    incident("db.unavailable");
  }

  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    let stage: "connect" | "load" | "queue" = "connect";
    try {
      await connectToDatabase();
      stage = "load";
      const { deliverBatch } = await import("./services/account-mail.service");
      stage = "queue";
      await deliverBatch();
      if (process.env.MAIL_WORKER_DIAGNOSTICS === "true") {
        console.info(JSON.stringify({ event: "email.poll.ok", pid: process.pid, time: new Date().toISOString() }));
      }
    } catch (error) {
      const database = stage === "connect" || transientDatabaseError(error);
      incident(database ? "db.unavailable" : "email.worker", stage);
    } finally {
      busy = false;
    }
  };
  setInterval(run, 10000).unref();
  if (connected) void run();
}
