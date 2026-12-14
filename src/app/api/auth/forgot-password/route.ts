import { NextRequest, NextResponse } from "next/server";
import { ForgotSchema } from "@/lib/validations/user-admin.schema";
import { requestReset } from "@/services/account-mail.service";
import { throttle, clientKey } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const input = ForgotSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Địa chỉ email không hợp lệ." }, { status: 400 });
  try {
    const key = clientKey(req);
    const blocked = await throttle("forgot-ip", key, key === "shared" ? 120 : 15, 900);
    if (blocked) return blocked;
    if (!await throttle("forgot", input.data.email, 3, 900)) await requestReset(input.data.email);
    return NextResponse.json({ success: true, message: "Nếu tài khoản đã kích hoạt và email khớp, bạn sẽ nhận được liên kết đặt lại mật khẩu trong hộp thư. Liên kết có hiệu lực 15 phút." });
  } catch {
    return NextResponse.json({ error: "Dịch vụ tạm thời gián đoạn." }, { status: 503 });
  }
}
