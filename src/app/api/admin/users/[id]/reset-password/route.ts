import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin } from "@/lib/admin-access";
import { logActionFromRequest } from "@/lib/audit-logger";
import { queueAction } from "@/services/account-mail.service";
import { User } from "@/models/User";
import { throttle } from "@/lib/rate-limit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await authorizeAdmin(req, "users", "POST");
  if (!access.ok) return access.response;
  if (access.session.role !== "TECHNICAL_ADMIN") return NextResponse.json({ success: false, error: "Chỉ Cục có quyền gửi lại." }, { status: 403 });
  const { id } = await params;
  if (!z.string().regex(/^[0-9a-f]{24}$/i).safeParse(id).success ||
      !z.strictObject({}).safeParse(await req.json().catch(() => null)).success)
    return NextResponse.json({ success: false, error: "Yêu cầu không hợp lệ." }, { status: 400 });
  try {
    const limited = await throttle("resend", id, 5, 900);
    if (limited) return limited;
    const user = await User.findOne({ _id: id, isActive: true }).select("pendingActivation email");
    if (!user) return NextResponse.json({ success: false, error: "Tài khoản không khả dụng." }, { status: 404 });
    const kind = user.pendingActivation ? "activate" : "reset";
    const result = await User.updateOne({ _id: id, email: user.email, isActive: true,
      pendingActivation: kind === "activate" ? true : { $ne: true } }, { $set: queueAction(kind) });
    if (!result.matchedCount) return NextResponse.json({ success: false, error: "Hãy tải lại tài khoản." }, { status: 409 });
    const description = kind === "activate" ? "Gửi lại thư kích hoạt" : "Gửi liên kết đặt lại mật khẩu";
    await logActionFromRequest(req, { action: "USER_SEND_LINK", module: "USER_ADMIN", description, targetResource: "User", targetId: id });
    return NextResponse.json({ success: true, message: "Đã xếp hàng gửi thư. Liên kết cũ hết hiệu lực." });
  } catch {
    return NextResponse.json({ success: false, error: "Không thể xử lý yêu cầu." }, { status: 503 });
  }
}
