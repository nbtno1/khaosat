import net from "node:net";
import tls from "node:tls";
import crypto from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { SmtpSetting } from "@/models/SmtpSetting";
import { z } from "zod";

export interface ResolvedSmtpConfig {
  configured: boolean;
  source: "ENV" | "DB" | "NONE";
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  fromName: string;
  appPublicUrl: string;
  isEnabled: boolean;
}

function getEncryptionKey(): Buffer {
  const secret = process.env.SMTP_ENCRYPTION_KEY;
  if (!secret || secret.length < 32 || secret === process.env.AUTH_SECRET) throw new Error("Thiếu khóa SMTP riêng.");
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function decryptSecret(stored: string): string {
  if (!stored) return "";
  try {
    const [ivHex, tagHex, encHex] = stored.split(":");
    if (!ivHex || !tagHex || !encHex) return "";
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([
      decipher.update(Buffer.from(encHex, "hex")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return "";
  }
}

export function maskEmailUser(email: string): string {
  if (!email || !email.includes("@")) return email || "";
  const [local, domain] = email.split("@");
  if (local.length <= 3) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 3)}***@${domain}`;
}

function encodeMimeWord(text: string): string {
  return `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

function chunkBase64(b64: string): string {
  const chunks: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    chunks.push(b64.slice(i, i + 76));
  }
  return chunks.join("\r\n");
}

class SmtpLineReader {
  private buffer = "";
  private pendingResolve: ((resp: { code: number; text: string }) => void) | null = null;
  private pendingReject: ((err: Error) => void) | null = null;
  private collectedLines: string[] = [];

  constructor(private socket: net.Socket | tls.TLSSocket) {
    this.attach(socket);
  }

  attach(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    socket.on("data", (chunk: Buffer) => {
      this.buffer += chunk.toString("utf8");
      this.flush();
    });
    socket.on("error", (err) => {
      if (this.pendingReject) {
        const rej = this.pendingReject;
        this.pendingResolve = null;
        this.pendingReject = null;
        rej(err);
      }
    });
    socket.on("close", () => {
      if (this.pendingReject) {
        const rej = this.pendingReject;
        this.pendingResolve = null;
        this.pendingReject = null;
        rej(new Error("Kết nối máy chủ SMTP bị đóng đột ngột."));
      }
    });
  }

  private flush() {
    while (true) {
      const idx = this.buffer.indexOf("\r\n");
      if (idx === -1) break;
      const line = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 2);
      this.collectedLines.push(line);

      if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
        const code = parseInt(line.slice(0, 3), 10);
        const fullText = this.collectedLines.join("\n");
        this.collectedLines = [];
        if (this.pendingResolve) {
          const res = this.pendingResolve;
          this.pendingResolve = null;
          this.pendingReject = null;
          res({ code, text: fullText });
        }
      }
    }
  }

  readResponse(timeoutMs = 12000): Promise<{ code: number; text: string }> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingResolve = null;
        this.pendingReject = null;
        reject(new Error("Hết thời gian chờ phản hồi từ máy chủ SMTP."));
      }, timeoutMs);

      this.pendingResolve = (val) => {
        clearTimeout(timer);
        resolve(val);
      };
      this.pendingReject = (err) => {
        clearTimeout(timer);
        reject(err);
      };
      this.flush();
    });
  }

  async sendCommand(cmd: string, expectedCodes: number[]): Promise<{ code: number; text: string }> {
    this.socket.write(cmd + "\r\n");
    const resp = await this.readResponse();
    if (!expectedCodes.includes(resp.code)) {
      throw new Error(`SMTP lỗi (${resp.code}): ${resp.text}`);
    }
    return resp;
  }
}

export class EmailService {
  static async getResolvedConfig(): Promise<ResolvedSmtpConfig> {
    const envUser = (process.env.SMTP_USER || "").trim();
    const envPass = process.env.SMTP_PASS || "";
    if (envUser || envPass) {
      if (!envUser || !envPass || !process.env.SMTP_HOST) throw new Error("Thiếu cấu hình SMTP máy chủ.");
      const port = parseInt(process.env.SMTP_PORT || "465", 10);
      return {
        configured: true,
        source: "ENV",
        smtpHost: (process.env.SMTP_HOST || "smtp.gmail.com").trim(),
        smtpPort: port,
        smtpSecure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
        smtpUser: envUser,
        smtpPass: envPass,
        fromName:
          process.env.SMTP_FROM_NAME || "Hệ thống Khảo sát Cấp Xã — Kiểm toán nhà nước",
        appPublicUrl: (process.env.APP_PUBLIC_URL || "").trim(),
        isEnabled: true,
      };
    }

    {
      await connectToDatabase();
      const doc = await SmtpSetting.findOne({ key: "DEFAULT" }).lean();
      if (doc && doc.isEnabled && doc.smtpUser && doc.smtpPassEncrypted) {
        const pass = decryptSecret(doc.smtpPassEncrypted);
        if (pass) {
          return {
            configured: true,
            source: "DB",
            smtpHost: doc.smtpHost || "smtp.gmail.com",
            smtpPort: doc.smtpPort || 465,
            smtpSecure: doc.smtpSecure ?? doc.smtpPort === 465,
            smtpUser: doc.smtpUser,
            smtpPass: pass,
            fromName: doc.fromName || "Hệ thống Khảo sát Cấp Xã — Kiểm toán nhà nước",
            appPublicUrl: process.env.APP_PUBLIC_URL || "",
            isEnabled: doc.isEnabled,
          };
        }
      }
      if (doc) {
        return {
          configured: false,
          source: "NONE",
          smtpHost: doc.smtpHost || "smtp.gmail.com",
          smtpPort: doc.smtpPort || 465,
          smtpSecure: doc.smtpSecure ?? true,
          smtpUser: doc.smtpUser || "",
          smtpPass: "",
          fromName: doc.fromName || "Hệ thống Khảo sát Cấp Xã — Kiểm toán nhà nước",
          appPublicUrl: process.env.APP_PUBLIC_URL || "",
          isEnabled: doc.isEnabled,
        };
      }
    }

    return {
      configured: false,
      source: "NONE",
      smtpHost: "smtp.gmail.com",
      smtpPort: 465,
      smtpSecure: true,
      smtpUser: "",
      smtpPass: "",
      fromName: "Hệ thống Khảo sát Cấp Xã — Kiểm toán nhà nước",
      appPublicUrl: (process.env.APP_PUBLIC_URL || "").trim(),
      isEnabled: true,
    };
  }

  static async saveDbSmtpConfig(input: {
    smtpHost?: string;
    smtpPort?: number;
    smtpUser: string;
    smtpPass?: string;
    fromName?: string;
    appPublicUrl?: string;
    isEnabled?: boolean;
    updatedBy?: string;
  }) {
    await connectToDatabase();
    const existing = await SmtpSetting.findOne({ key: "DEFAULT" });
    const port = Number(input.smtpPort) || 465;
    const cleanPass = input.smtpPass || "";
    if (!cleanPass && (!existing || existing.smtpHost !== input.smtpHost || existing.smtpPort !== port ||
        existing.smtpUser !== input.smtpUser.toLowerCase() || !decryptSecret(existing.smtpPassEncrypted))) {
      throw new Error("Nhập lại mật khẩu khi thay đổi máy chủ hoặc địa chỉ.");
    }
    const encryptedPass = cleanPass
      ? encryptSecret(cleanPass)
      : existing?.smtpPassEncrypted || "";

    const updated = await SmtpSetting.findOneAndUpdate(
      { key: "DEFAULT" },
      {
        $set: {
          smtpHost: (input.smtpHost || "smtp.gmail.com").trim(),
          smtpPort: port,
          smtpSecure: port === 465,
          smtpUser: input.smtpUser.trim().toLowerCase(),
          smtpPassEncrypted: encryptedPass,
          fromName:
            (input.fromName || "Hệ thống Khảo sát Cấp Xã — Kiểm toán nhà nước").trim(),
          appPublicUrl: (input.appPublicUrl || "").trim(),
          isEnabled: input.isEnabled !== undefined ? input.isEnabled : true,
          updatedBy: input.updatedBy || "",
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    return updated;
  }

  static async sendRawSmtpMail(params: {
    config: ResolvedSmtpConfig;
    to: string;
    subject: string;
    html: string;
  }): Promise<void> {
    const { config, to, subject, html } = params;
    const host = config.smtpHost;
    const port = config.smtpPort;

    let socket: net.Socket | tls.TLSSocket;

    const rejectUnauthorized = true;
    if (![config.smtpUser, to].every(value => z.string().email().max(254).safeParse(value).success) ||
        !host || !config.smtpPass || /[\r\n]/.test(host)) throw new Error("Cấu hình thư không hợp lệ.");

    if (config.smtpSecure || port === 465) {
      socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const s = tls.connect(
          { host, port, servername: host, rejectUnauthorized },
          () => resolve(s)
        );
        s.setTimeout(12000, () => {
          s.destroy();
          reject(new Error("Quá thời gian kết nối SSL tới máy chủ SMTP."));
        });
        s.once("error", reject);
      });
    } else {
      socket = await new Promise<net.Socket>((resolve, reject) => {
        const s = net.connect({ host, port }, () => resolve(s));
        s.setTimeout(12000, () => {
          s.destroy();
          reject(new Error("Quá thời gian kết nối TCP tới máy chủ SMTP."));
        });
        s.once("error", reject);
      });
    }

    try {
      const reader = new SmtpLineReader(socket);
      const greeting = await reader.readResponse();
      if (greeting.code !== 220) {
        throw new Error(`Máy chủ SMTP từ chối kết nối: ${greeting.text}`);
      }

      await reader.sendCommand(`EHLO ktnn-khaosat.local`, [250]);

      if (!config.smtpSecure && port !== 465) {
        await reader.sendCommand(`STARTTLS`, [220]);
        socket.removeAllListeners("data");
        socket.removeAllListeners("error");
        socket.removeAllListeners("close");

        const tlsSocket = await new Promise<tls.TLSSocket>((resolve, reject) => {
          const upgraded = tls.connect(
            { socket, servername: host, rejectUnauthorized },
            () => resolve(upgraded)
          );
          upgraded.setTimeout(12000, () => upgraded.destroy(new Error("SMTP timeout")));
          upgraded.once("error", reject);
        });
        socket = tlsSocket;
        reader.attach(tlsSocket);
        await reader.sendCommand(`EHLO ktnn-khaosat.local`, [250]);
      }

      await reader.sendCommand(`AUTH LOGIN`, [334]);
      await reader.sendCommand(Buffer.from(config.smtpUser, "utf8").toString("base64"), [334]);
      await reader.sendCommand(Buffer.from(config.smtpPass, "utf8").toString("base64"), [235]);

      await reader.sendCommand(`MAIL FROM:<${config.smtpUser}>`, [250]);
      await reader.sendCommand(`RCPT TO:<${to}>`, [250, 251]);
      await reader.sendCommand(`DATA`, [354]);

      const msgId = `<${crypto.randomUUID()}@ktnn-khaosat>`;
      const dateHeader = new Date().toUTCString();
      const encodedFromName = encodeMimeWord(config.fromName);
      const encodedSubject = encodeMimeWord(subject);
      const base64Body = chunkBase64(Buffer.from(html, "utf8").toString("base64"));

      const mimeMessage = [
        `From: ${encodedFromName} <${config.smtpUser}>`,
        `To: <${to}>`,
        `Subject: ${encodedSubject}`,
        `Date: ${dateHeader}`,
        `Message-ID: ${msgId}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/html; charset=UTF-8`,
        `Content-Transfer-Encoding: base64`,
        ``,
        base64Body,
        `.`,
      ].join("\r\n");

      await reader.sendCommand(mimeMessage, [250]);
      await reader.sendCommand(`QUIT`, [221]).catch(() => {});
    } finally {
      socket.destroy();
    }
  }

}
