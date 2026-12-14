import { z } from "zod";

export const UserRoleEnum = z.enum([
  "TECHNICAL_ADMIN",
  "SCHOOL_VIEWER",
  "SYSTEM_ADMIN",
  "CONTENT_ADMIN",
  "REVIEWER",
  "PROGRESS_MONITOR",
  "LOCAL_COORDINATOR",
]);

export const CreateUserSchema = z
  .object({
    username: z
      .string()
      .min(3, "Tên đăng nhập phải có ít nhất 3 ký tự")
      .max(50, "Tên đăng nhập tối đa 50 ký tự")
      .regex(
        /^[a-zA-Z0-9_.-]+$/,
        "Tên đăng nhập chỉ chứa chữ cái, số, gạch dưới, gạch ngang hoặc dấu chấm"
      ),
    email: z
      .string()
      .email("Email không đúng định dạng")
      .max(100, "Email tối đa 100 ký tự"),
    fullName: z
      .string()
      .min(2, "Họ và tên phải có ít nhất 2 ký tự")
      .max(100, "Họ và tên tối đa 100 ký tự"),
    organization: z
      .string()
      .min(2, "Đơn vị/Cơ quan phải có ít nhất 2 ký tự")
      .max(150, "Đơn vị/Cơ quan tối đa 150 ký tự"),
    role: UserRoleEnum,
    assignedProvinceCodes: z.array(z.string()).default([]),
    isActive: z.boolean().default(true),

  })
  .superRefine((data, ctx) => {
    if (data.role === "LOCAL_COORDINATOR" && !data.assignedProvinceCodes.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assignedProvinceCodes"],
        message: "Đơn vị phải được gán ít nhất một địa bàn.",
      });
    }
  });

export const UpdateUserSchema = z.object({
  fullName: z
    .string()
    .min(2, "Họ và tên phải có ít nhất 2 ký tự")
    .max(100, "Họ và tên tối đa 100 ký tự")
    .optional(),
  organization: z
    .string()
    .min(2, "Đơn vị/Cơ quan phải có ít nhất 2 ký tự")
    .max(150, "Đơn vị/Cơ quan tối đa 150 ký tự")
    .optional(),
  email: z
    .string()
    .email("Email không đúng định dạng")
    .max(100, "Email tối đa 100 ký tự")
    .optional(),
  role: UserRoleEnum.optional(),
  assignedProvinceCodes: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

export const ForgotSchema = z.object({ email: z.string().trim().email().max(100).toLowerCase() });
export const NewPassword = z.string().min(12, "Mật khẩu cần ít nhất 12 ký tự.")
  .refine(value => new TextEncoder().encode(value).length <= 72, "Mật khẩu vượt quá 72 byte.");
export const ResetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, "Liên kết không hợp lệ."),
  newPassword: NewPassword,
});
export const UserFilters = z.object({
  query: z.string().trim().max(120).optional(),
  role: UserRoleEnum.or(z.literal("ALL")).optional(),
  isActive: z.enum(["true", "false"]).transform(v => v === "true").optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type CreateUserInput = z.input<typeof CreateUserSchema>;
export type UpdateUserInput = z.input<typeof UpdateUserSchema>;
export type ResetPasswordInput = z.input<typeof ResetPasswordSchema>;
