import { mailDatabase } from "@/lib/mail-db";
import { createHash, randomBytes } from "node:crypto";
import { User, type AccountAction } from "@/models/User";
import { connectToDatabase } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { incident } from "@/lib/operations";
import { EmailService } from "./email.service";

export function queueAction(kind: AccountAction["kind"]) {
  const expires = new Date(Date.now() + (kind === "activate" ? 1440 : 15) * 60000);
  return { accountAction: { kind, attempts: 0, next: new Date(), expires },
    emailDeliveryStatus: "PENDING_SMTP" as const, emailLastError: null, emailSentAt: null };
}

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function requestReset(email: string) {
  await User.updateOne({ email, isActive: true, pendingActivation: { $ne: true } },
    { $set: queueAction("reset") });
}

export async function consumeLink(token: string, password: string) {
  await connectToDatabase();
  const filter = { isActive: true, "accountAction.digest": digest(token) };
  if (!await User.exists({ ...filter, "accountAction.expires": { $gt: new Date() } })) return null;
  const passwordHash = await hashPassword(password);
  return User.findOneAndUpdate({ ...filter, "accountAction.expires": { $gt: new Date() } }, {
    $set: { passwordHash, pendingActivation: false, failedLoginAttempts: 0, lockedUntil: null,
      emailDeliveryStatus: "SENT", emailLastError: null },
    $inc: { sessionVersion: 1 }, $unset: { accountAction: 1 }
  }).select("_id username").lean();
}

// Một lệnh MongoDB nhận việc và thay dấu băm. Chỉ tiến trình đang giữ lượt gửi mới chốt kết quả.
export async function deliverBatch() {
  await connectToDatabase();
  const expired = await mailDatabase("expire", () => User.updateMany({ "accountAction.expires": { $lte: new Date() },
    emailDeliveryStatus: "PENDING_SMTP" }, { $unset: { accountAction: 1 },
    $set: { emailDeliveryStatus: "FAILED", emailLastError: "Đã quá hạn. Vui lòng gửi lại." } }));
  if (expired.modifiedCount) incident("email.expired");
  if (!await mailDatabase("lookup", () => User.exists({ isActive: true, "accountAction.next": { $lte: new Date() } }))) return;
  const config = await mailDatabase("settings", () => EmailService.getResolvedConfig());
  if (!config.configured) return;
  const origin = new URL(process.env.APP_PUBLIC_URL || "");
  if (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["localhost","127.0.0.1"].includes(origin.hostname))) {
    throw new Error("Thiếu URL công bố an toàn.");
  }
  for (let i = 0; i < 10; i++) {
    const token = randomBytes(32).toString("hex");
    const hash = digest(token);
    const user = await mailDatabase("claim", () => User.findOneAndUpdate({ isActive: true, "accountAction.next": { $lte: new Date() },
      "accountAction.expires": { $gt: new Date() } }, {
      $set: { "accountAction.digest": hash, "accountAction.next": new Date(Date.now() + 180000) },
      $inc: { "accountAction.attempts": 1 }
    }, { returnDocument: "after", sort: { "accountAction.next": 1 } }).select("+accountAction"));
    if (!user?.accountAction) break;
    const { kind, attempts, expires } = user.accountAction;
    const match = { _id: user._id, "accountAction.digest": hash };
    const subject = kind === "activate" ? "Kích hoạt tài khoản" : "Đặt lại mật khẩu";
    const url = origin.origin + "/dat-mat-khau#" + token;
    const until = expires.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    try {
      await EmailService.sendRawSmtpMail({ config, to: user.email, subject: "[Khảo sát] " + subject,
        html: "<h2>" + subject + "</h2><p>Tên đăng nhập <b>" + user.username.replace(/[<>&]/g, "") +
          "</b></p><p><a href=\"" + url + "\">" + subject + "</a></p><p>Liên kết dùng một lần đến " +
          until + " (giờ Việt Nam). Nếu bạn không yêu cầu, vui lòng bỏ qua thư.</p>" });
    } catch {
      incident("email.failed");
      const stop = attempts >= 4;
      await mailDatabase("failed", () => User.updateOne(match, {
        $set: { emailDeliveryStatus: stop ? "FAILED" : "PENDING_SMTP",
          emailLastError: stop ? "Gửi thất bại. Kiểm tra SMTP rồi gửi lại." : "Đang thử gửi lại.",
          ...(!stop ? { "accountAction.next": new Date(Date.now() + [30, 90, 240][attempts - 1] * 1000) } : {}) },
        $unset: stop ? { accountAction: 1 } : { "accountAction.digest": 1 }
      }));
      continue;
    }
    await mailDatabase("sent", () => User.updateOne(match, { $unset: { "accountAction.next": 1 },
      $set: { emailDeliveryStatus: "SENT", emailSentAt: new Date(), emailLastError: null } }));
  }
}
