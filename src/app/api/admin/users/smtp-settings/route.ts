import { NextRequest, NextResponse } from "next/server";
import { SmtpSchema } from "@/lib/validations/smtp";
import { incident } from "@/lib/operations";
import { authorizeAdmin } from "@/lib/admin-access";
import { EmailService, maskEmailUser } from "@/services/email.service";
import { logActionFromRequest } from "@/lib/audit-logger";

export async function GET(req: NextRequest) {
  const access = await authorizeAdmin(req, "smtp", "GET");
  if (!access.ok) return access.response;

  try {
    const cfg = await EmailService.getResolvedConfig();
    return NextResponse.json({
      success: true,
      data: {
        configured: cfg.configured,
        source: cfg.source,
        smtpHost: cfg.smtpHost,
        smtpPort: cfg.smtpPort,
        smtpUser: cfg.smtpUser,
        smtpUserMasked: maskEmailUser(cfg.smtpUser),
        fromName: cfg.fromName,
        appPublicUrl: process.env.APP_PUBLIC_URL || "",
        isEnabled: cfg.isEnabled,
      },
    });
  } catch {
    return NextResponse.json({ success: false, error: "Kiểm tra cấu hình SMTP trên máy chủ." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const access = await authorizeAdmin(req, "smtp", "POST");
  if (!access.ok) return access.response;
  const parsed = SmtpSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  try {
    const current = await EmailService.getResolvedConfig();
    if (current.source !== "ENV") {
      if (!process.env.SMTP_ENCRYPTION_KEY || process.env.SMTP_ENCRYPTION_KEY.length < 32 ||
          process.env.SMTP_ENCRYPTION_KEY === process.env.AUTH_SECRET) {
        return NextResponse.json({ error: "Cần cấu hình khóa SMTP_ENCRYPTION_KEY riêng trên máy chủ." }, { status: 400 });
      }
      await EmailService.saveDbSmtpConfig({ ...parsed.data, appPublicUrl: process.env.APP_PUBLIC_URL, updatedBy: access.session.username });
      await logActionFromRequest(req, { action: "UPDATE_SMTP_CONFIG", module: "USER_ADMIN",
        description: "Cập nhật cấu hình SMTP", targetResource: "SmtpSetting" });
    }
    const config = await EmailService.getResolvedConfig();
    if (parsed.data.testRecipient) {
      try {
        await EmailService.sendRawSmtpMail({ config, to: parsed.data.testRecipient, subject: "[Khảo sát] Kiểm tra SMTP",
          html: "<p>Đây là thư kiểm tra từ hệ thống khảo sát. Không cần trả lời.</p>" });
      } catch {
        incident("email.failed");
        return NextResponse.json({ error: "Đã có cấu hình nhưng gửi thử thất bại. Kiểm tra máy chủ, cổng, chứng chỉ và thông tin đăng nhập SMTP." }, { status: 502 });
      }
      await logActionFromRequest(req, { action: "TEST_SMTP", module: "USER_ADMIN", description: "Đã gửi thư kiểm tra SMTP." });
    }
    return NextResponse.json({ success: true, message: parsed.data.testRecipient ? "Máy chủ thư đã nhận thư thử. Hãy kiểm tra hộp thư đến." : "Đã lưu cấu hình SMTP." });
  } catch {
    return NextResponse.json({ error: "Chưa lưu được. Nhập lại mật khẩu khi đổi máy chủ, cổng hoặc hộp thư gửi." }, { status: 400 });
  }
}
