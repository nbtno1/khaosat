import mongoose, { Schema, Document, Model } from "mongoose";
import type { Part1AgencyOption, Part1PositionOption } from "@/lib/survey-part1-catalog";

export type ProvinceConfigStatus =
  | "DEFAULT"
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "NEEDS_REVISION";

export interface IProvinceConfigHistoryEntry {
  action: "SAVE_DRAFT" | "SUBMIT" | "APPROVE" | "REQUEST_REVISION" | "RESET_DEFAULT";
  actorUsername: string;
  actorName: string;
  actorRole: string;
  note?: string;
  at: Date;
}

export interface IProvinceSurveyConfig extends Document {
  provinceCode: string;
  provinceName: string;
  schemaVersion: string;
  status: ProvinceConfigStatus;
  draftAgencies: Part1AgencyOption[];
  appliedAgencies: Part1AgencyOption[];
  unitNote: string;
  reviewNote: string;
  submittedBy?: string | null;
  submittedAt?: Date | null;
  approvedBy?: string | null;
  approvedAt?: Date | null;
  history: IProvinceConfigHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const PositionOptionSchema = new Schema<Part1PositionOption>(
  {
    code: { type: String, required: true, trim: true },
    basePositionCode: { type: String, required: true, trim: true },
    defaultName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    isEnabled: { type: Boolean, default: true },
    isCustom: { type: Boolean, default: false },
  },
  { _id: false }
);

const AgencyOptionSchema = new Schema<Part1AgencyOption>(
  {
    code: { type: String, required: true, trim: true },
    baseAgencyCode: { type: String, required: true, trim: true },
    defaultName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    isEnabled: { type: Boolean, default: true },
    positions: { type: [PositionOptionSchema], default: [] },
  },
  { _id: false }
);

const HistoryEntrySchema = new Schema<IProvinceConfigHistoryEntry>(
  {
    action: {
      type: String,
      enum: ["SAVE_DRAFT", "SUBMIT", "APPROVE", "REQUEST_REVISION", "RESET_DEFAULT"],
      required: true,
    },
    actorUsername: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ProvinceSurveyConfigSchema = new Schema<IProvinceSurveyConfig>(
  {
    provinceCode: { type: String, required: true, unique: true, trim: true, index: true },
    provinceName: { type: String, required: true, trim: true },
    schemaVersion: { type: String, default: "3.3" },
    status: {
      type: String,
      enum: ["DEFAULT", "DRAFT", "SUBMITTED", "APPROVED", "NEEDS_REVISION"],
      default: "DEFAULT",
      index: true,
    },
    draftAgencies: { type: [AgencyOptionSchema], default: [] },
    appliedAgencies: { type: [AgencyOptionSchema], default: [] },
    unitNote: { type: String, default: "" },
    reviewNote: { type: String, default: "" },
    submittedBy: { type: String, default: null },
    submittedAt: { type: Date, default: null },
    approvedBy: { type: String, default: null },
    approvedAt: { type: Date, default: null },
    history: { type: [HistoryEntrySchema], default: [] },
  },
  { timestamps: true }
);

export const ProvinceSurveyConfig: Model<IProvinceSurveyConfig> =
  mongoose.models.ProvinceSurveyConfig ||
  mongoose.model<IProvinceSurveyConfig>("ProvinceSurveyConfig", ProvinceSurveyConfigSchema);

export default ProvinceSurveyConfig;
