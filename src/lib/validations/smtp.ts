import { z } from "zod";

export const SmtpSchema = z.object({
  smtpHost: z.string().trim().min(3).max(253).regex(/^[a-z0-9.-]+$/i, "Tên máy chủ không hợp lệ."),
  smtpPort: z.number().int().min(1).max(65535),
  smtpUser: z.string().trim().email("Địa chỉ gửi không hợp lệ."),
  smtpPass: z.string().max(512).optional(),
  fromName: z.string().trim().min(2).max(150).optional(),
  testRecipient: z.string().trim().email().optional().or(z.literal("")),
});
