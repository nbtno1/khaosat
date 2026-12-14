import mongoose, { Schema, Document, Model } from "mongoose";

export type UserRole =
  | "SCHOOL_VIEWER"
  | "TECHNICAL_ADMIN"     // Cục Công nghệ thông tin - KTNN (Toàn quyền + Log hệ thống)
  | "SYSTEM_ADMIN"        // Quản trị viên Hệ thống (Admin nghiệp vụ - Toàn quyền, không xem Log)
  | "CONTENT_ADMIN"       // Quản trị Nội dung
  | "REVIEWER"            // Thẩm tra viên
  | "PROGRESS_MONITOR"    // Giám sát tiến độ
  | "LOCAL_COORDINATOR";  // Đầu mối địa phương

export type EmailDeliveryStatus = "NONE" | "SENT" | "PENDING_SMTP" | "FAILED";

export interface AccountAction {
  kind: "activate" | "reset";
  expires: Date;
  next?: Date;
  attempts: number;
  digest?: string;
}
export interface IUser extends Document {
  username: string;
  email: string;
  passwordHash: string;
  fullName: string;
  organization: string;
  role: UserRole;
  assignedProvinceCodes: string[];
  isActive: boolean;
  sessionVersion: number;
  pendingActivation?: boolean;
  accountAction?: AccountAction;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  emailDeliveryStatus?: EmailDeliveryStatus;
  emailSentAt?: Date | null;
  emailLastError?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true },
    organization: { type: String, required: true },
    role: {
      type: String,
      enum: [
        "TECHNICAL_ADMIN",
        "SCHOOL_VIEWER",
        "SYSTEM_ADMIN",
        "CONTENT_ADMIN",
        "REVIEWER",
        "PROGRESS_MONITOR",
        "LOCAL_COORDINATOR",
      ],
      required: true,
    },
    assignedProvinceCodes: { type: [String], default: [] },
    sessionVersion: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    pendingActivation: { type: Boolean, default: false },
    accountAction: {
      type: new Schema<AccountAction>({
        kind: { type: String, enum: ["activate", "reset"], required: true },
        expires: { type: Date, required: true },
        next: Date,
        attempts: Number,
        digest: String,
      }, { _id: false }),
      select: false,
    },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    emailDeliveryStatus: {
      type: String,
      enum: ["NONE", "SENT", "PENDING_SMTP", "FAILED"],
      default: "NONE",
    },
    emailSentAt: { type: Date, default: null },
    emailLastError: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

// Indexes on username and email are created via unique: true
UserSchema.index({ "accountAction.next": 1 }, { sparse: true });
UserSchema.index({ "accountAction.digest": 1 }, { sparse: true });
UserSchema.index({ role: 1 });

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

export default User;
