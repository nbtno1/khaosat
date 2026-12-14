import { randomUUID } from "node:crypto";

export function incident(event: "db.unavailable" | "audit.failed" | "survey.failed" | "survey.reconcile" | "email.failed" | "email.worker" | "email.expired", stage?: "connect" | "load" | "queue") {
  const id = randomUUID();
  console.error(JSON.stringify({ event, id, stage, time: new Date().toISOString() }));
  return id;
}
