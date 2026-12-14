import type { ReviewStatus } from "@/models/SurveyResponse";

export type DuplicateReviewerRole = "SCHOOL_VIEWER" | "TECHNICAL_ADMIN";
export type DuplicateDecision = "VALID" | "EXCLUDED";

export interface ReviewHistoryEntry {
  actorRole: DuplicateReviewerRole;
  previousStatus: ReviewStatus;
  decision: DuplicateDecision;
  reason: string;
  at: string;
}

export interface SchoolDuplicateCase {
  id: string;
  campaign: string;
  provinceName: string;
  communeName: string;
  agencyName: string;
  positionTitle: string;
  responses: Array<{
    id: string;
    status: ReviewStatus;
    reviewed: boolean;
    revision: number;
    history: ReviewHistoryEntry[];
    sameFormatsAsFirst: boolean | null;
    timeGapLabel?: string;
    experienceLabel?: string;
    part3ComparisonLabel?: string;
  }>;
}

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  VALID: "Tính vào tổng hợp",
  EXCLUDED: "Loại khỏi tổng hợp",
  PENDING_REVIEW: "Chờ rà soát",
};
