import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISmtpSetting extends Document {
  key: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassEncrypted: string;
  fromName: string;
  appPublicUrl: string;
  isEnabled: boolean;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SmtpSettingSchema = new Schema<ISmtpSetting>(
  {
    key: { type: String, required: true, unique: true, default: "DEFAULT" },
    smtpHost: { type: String, default: "smtp.gmail.com", trim: true },
    smtpPort: { type: Number, default: 465 },
    smtpSecure: { type: Boolean, default: true },
    smtpUser: { type: String, default: "", trim: true },
    smtpPassEncrypted: { type: String, default: "" },
    fromName: {
      type: String,
      default: "Hệ thống Khảo sát Cấp Xã — Kiểm toán nhà nước",
      trim: true,
    },
    appPublicUrl: { type: String, default: "", trim: true },
    isEnabled: { type: Boolean, default: true },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export const SmtpSetting: Model<ISmtpSetting> =
  mongoose.models.SmtpSetting || mongoose.model<ISmtpSetting>("SmtpSetting", SmtpSettingSchema);

export default SmtpSetting;
