import { isIsolatedAdminDemo } from "./admin-demo-env";
import { NextRequest } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { UserRole } from "@/models/User";
const COOKIE_NAME = process.env.AUTH_COOKIE_NAME || "auth_session_token";
const payloadSchema = z.object({ userId: z.string().min(1), username: z.string(), fullName: z.string(), email: z.string(), role: z.enum(["TECHNICAL_ADMIN", "SCHOOL_VIEWER", "LOCAL_COORDINATOR", "SYSTEM_ADMIN", "CONTENT_ADMIN", "REVIEWER", "PROGRESS_MONITOR"]), organization: z.string(), assignedProvinceCodes: z.array(z.string()), sessionVersion: z.number().int().nonnegative().optional(), exp: z.number() });
export type SessionPayload = z.infer<typeof payloadSchema>;
export const ROLE_LABELS: Record<UserRole, string> = { TECHNICAL_ADMIN: "Cục Công nghệ thông tin", SCHOOL_VIEWER: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán", LOCAL_COORDINATOR: "Đơn vị · Địa bàn được gán", SYSTEM_ADMIN: "Tài khoản cũ · Chỉ xem", CONTENT_ADMIN: "Nội dung (cũ) · Chỉ xem", REVIEWER: "Thẩm tra (cũ) · Chỉ xem", PROGRESS_MONITOR: "Theo dõi tiến độ (cũ)" };
function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || (process.env.NODE_ENV === "production" && !isIsolatedAdminDemo() && value.length < 32)) {
    throw new Error("Khóa ký phiên chưa được cấu hình hợp lệ.");
  }
  return value;
}
export function signSessionToken(payload: Omit<SessionPayload, "exp">, expiresInHours = 24): string {
  const encoded = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + expiresInHours * 3600 })).toString("base64url");
  return encoded + "." + crypto.createHmac("sha256", secret()).update(encoded).digest("base64url");
}
export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split("."); if (parts.length !== 2) return null;
    const [encoded, sig] = parts, expected = crypto.createHmac("sha256", secret()).update(encoded).digest("base64url");
    const a = Buffer.from(sig), b = Buffer.from(expected); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = payloadSchema.safeParse(JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")));
    return parsed.success && parsed.data.exp > Math.floor(Date.now() / 1000) ? parsed.data : null;
  } catch { return null; }
}
export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const token = req.cookies.get(COOKIE_NAME)?.value; if (token) { const session = verifySessionToken(token); if (session) return session; }
  const header = req.headers.get("authorization"); return header?.startsWith("Bearer ") ? verifySessionToken(header.slice(7)) : null;
}
export async function hashPassword(plain: string): Promise<string> { return bcrypt.hash(plain, 10); }
export async function verifyPassword(plain: string, hash: string): Promise<boolean> { return bcrypt.compare(plain, hash); }
export type PermissionKey = "VIEW_AUDIT_LOGS" | "MANAGE_USERS" | "MANAGE_SCHEMA" | "MANAGE_CAMPAIGNS" | "VIEW_RAW_DATA" | "REVIEW_DUPLICATES" | "VIEW_INTERNAL_TABLES" | "VIEW_SUPPRESSED_TABLES" | "EXPORT_INTERNAL_EXCEL" | "EXPORT_LOCAL_EXCEL" | "VIEW_PROGRESS_NATIONWIDE" | "VIEW_PROGRESS_LOCAL";
export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  if (role === "TECHNICAL_ADMIN") return true;
  if (permission === "VIEW_SUPPRESSED_TABLES" || permission === "VIEW_PROGRESS_LOCAL") return true;
  if (permission === "VIEW_PROGRESS_NATIONWIDE") return role !== "LOCAL_COORDINATOR"; return false;
}
export function secureSessionCookie(): boolean {
  return process.env.NODE_ENV === "production" && !isIsolatedAdminDemo();
}
export { COOKIE_NAME };
