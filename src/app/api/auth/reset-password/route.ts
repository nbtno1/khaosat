import { NextRequest, NextResponse } from "next/server";
import { ResetPasswordSchema } from "@/lib/validations/user-admin.schema";
import { consumeLink } from "@/services/account-mail.service";
import { logActionFromRequest } from "@/lib/audit-logger";
import { throttle, clientKey } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const input = ResetPasswordSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: input.error.issues[0].message }, { status: 400 });
  try {
    const key = clientKey(req);
    const blocked = await throttle("consume", key, key === "shared" ? 120 : 20, 60);
    if (blocked) return blocked;
    const user = await consumeLink(input.data.token, input.data.newPassword);
    if (!user) return NextResponse.json({ error: "Liên kết đã dùng, không hợp lệ hoặc hết hạn. Hãy yêu cầu liên kết mới." }, { status: 400 });
    await logActionFromRequest(req, { action: "USER_SET_PASSWORD", module: "AUTH", targetId: String(user._id),
      overrideUser: { username: user.username }, description: "Hoàn tất đặt mật khẩu qua liên kết một lần." });
    return NextResponse.json({ success: true, message: "Đã lưu mật khẩu. Hãy đăng nhập bằng mật khẩu mới." });
  } catch {
    return NextResponse.json({ error: "Dịch vụ tạm thời gián đoạn." }, { status: 503 });
  }
}
