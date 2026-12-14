import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { incident } from "@/lib/operations";

export const dynamic = "force-dynamic";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const db = (await connectToDatabase()).connection.db;
    if (!db) throw new Error();
    await db.command({ ping: 1 }, { timeoutMS: 2000 });
    return NextResponse.json({ status: "HEALTHY", release: process.env.KHAOSAT_RELEASE_ID || undefined }, { headers });
  } catch {
    const id = incident("db.unavailable");
    return NextResponse.json({ status: "DEGRADED", id }, { status: 503, headers });
  }
}
