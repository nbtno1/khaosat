import { NewPassword } from "@/lib/validations/user-admin.schema";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";
import {
  COOKIE_NAME,
  getSessionFromRequest,
  hashPassword,
  secureSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { isSameRequestOrigin } from "@/lib/request-origin";
import { logActionFromRequest } from "@/lib/audit-logger";

const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
    newPassword: NewPassword,
    confirmPassword: z.string().min(6, "Vui lòng xác nhận mật khẩu mới."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp với mật khẩu mới.",
    path: ["confirmPassword"],
  });

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (
    origin &&
    host &&
    !isSameRequestOrigin(
      origin,
      host,
      req.nextUrl.protocol,
      req.headers.get("x-forwarded-proto")
    )
  ) {
    return NextResponse.json({ success: false, error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ success: false, error: "Phiên đăng nhập đã hết hạn." }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = ChangePasswordSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Dữ liệu đổi mật khẩu không hợp lệ.";
      return NextResponse.json({ success: false, error: firstIssue }, { status: 400 });
    }

    const { currentPassword, newPassword } = parsed.data;
    if (currentPassword === newPassword) {
      return NextResponse.json(
        { success: false, error: "Mật khẩu mới phải khác với mật khẩu hiện tại." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await User.findById(session.userId);
    if (!user || !user.isActive || user.pendingActivation || (user.sessionVersion || 0) !== (session.sessionVersion || 0)) {
      return NextResponse.json({ success: false, error: "Tài khoản không khả dụng." }, { status: 403 });
    }

    const isMatch = await verifyPassword(currentPassword, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { success: false, error: "Mật khẩu hiện tại không chính xác." },
        { status: 400 }
      );
    }

    const result = await User.updateOne({ _id: user._id, passwordHash: user.passwordHash, isActive: true }, {
      $set: { passwordHash: await hashPassword(newPassword), failedLoginAttempts: 0, lockedUntil: null, emailDeliveryStatus: "NONE" },
      $inc: { sessionVersion: 1 }, $unset: { accountAction: 1 }
    });
    if (!result.matchedCount) return NextResponse.json({ success: false, error: "Tài khoản đã thay đổi." }, { status: 409 });
    user.sessionVersion = (user.sessionVersion || 0) + 1;

    const freshToken = signSessionToken({
      userId: String(user._id),
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      organization: user.organization,
      assignedProvinceCodes: user.assignedProvinceCodes || [],
      sessionVersion: user.sessionVersion,
    });

    await logActionFromRequest(req, {
      action: "USER_CHANGE_OWN_PASSWORD",
      module: "AUTH",
      description: `Người dùng @${user.username} tự đổi mật khẩu cá nhân thành công.`,
      targetResource: "User",
      targetId: String(user._id),
      status: "SUCCESS",
    });

    const res = NextResponse.json({
      success: true,
      message: "Đổi mật khẩu thành công.",
    });
    res.cookies.set(COOKIE_NAME, freshToken, {
      httpOnly: true,
      secure: secureSessionCookie(),
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 3600,
    });
    return res;
  } catch {
    return NextResponse.json(
      { success: false, error: "Lỗi máy chủ khi đổi mật khẩu." },
      { status: 500 }
    );
  }
}
