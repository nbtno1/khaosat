import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Schema, models, model, type Model } from "mongoose";
import { NextResponse } from "next/server";
import { connectToDatabase } from "./db";

interface Bucket { _id: string; hits: number; expires: Date }
const schema = new Schema<Bucket>({ _id: String, hits: Number, expires: { type: Date, expires: 0 } });
const Counter: Model<Bucket> = models.RequestBucket || model<Bucket>("RequestBucket", schema);

export function clientKey(req: Request) {
  const ip = req.headers.get("x-real-ip")?.trim();
  return process.env.TRUST_PROXY === "true" && ip && isIP(ip) ? ip : "shared";
}

export async function throttle(scope: string, key: string, max: number, seconds: number, clear = false) {
  await connectToDatabase();
  const now = Date.now();
  const end = (Math.floor(now / (seconds * 1000)) + 1) * seconds * 1000;
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("Thiếu khóa phiên");
  const _id = createHmac("sha256", secret).update(JSON.stringify([scope, key, end])).digest("hex");
  if (clear) { await Counter.deleteOne({ _id }); return null; }
  const bucket = await Counter.findOneAndUpdate({ _id }, {
    $inc: { hits: 1 }, $setOnInsert: { expires: new Date(end) }
  }, { upsert: true, returnDocument: "after" });
  if (bucket.hits <= max) return null;
  const retry = Math.max(1, Math.ceil((end - now) / 1000));
  const message = "Quá nhiều yêu cầu. Vui lòng thử lại sau " + retry + " giây.";
  return NextResponse.json({ success: false, error: scope === "survey" ? { code: "RATE_LIMIT", message } : message },
    { status: 429, headers: { "Retry-After": String(retry), "Cache-Control": "no-store" } });
}
