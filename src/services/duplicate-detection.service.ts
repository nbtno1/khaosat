import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { SurveyResponse, type ISurveyResponse, type ReviewStatus, type StoredReviewDecision } from "@/models/SurveyResponse";
import type { DuplicateDecision, DuplicateReviewerRole, ReviewHistoryEntry } from "@/lib/duplicate-review-contract";

export class DuplicateDecisionError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409, message: string) { super(message); }
}

export interface DuplicateGroupItem {
  duplicateGroupId: string;
  campaignId: string;
  businessHash: string;
  count: number;
  provinceCode: string;
  provinceName: string;
  communeCode: string;
  communeName: string;
  agencyCode: string;
  agencyName: string;
  positionCode: string;
  positionTitle: string;
  responses: Array<{
    _id: string;
    submittedAt: Date;
    reviewStatus: ReviewStatus;
    reviewedAt?: Date | null;
    reviewRevision?: number;
    reviewHistory?: ReviewHistoryEntry[];
    exclusionReason?: string | null;
    isOutOfScope: boolean;
    part1: any;
    part2: any;
    part3: any[];
    part4: ISurveyResponse["part4"];
  }>;
}

export interface ReviewFilter {
  campaignId?: string;
  provinceCode?: string;
  reviewStatus?: ReviewStatus | "ALL";
}

export class DuplicateDetectionService {
  /**
   * Truy vấn các nhóm phản hồi bị nghi trùng theo businessHash.
   * Quy tắc nghiệp vụ bắt buộc: Một nhóm nghi trùng phải có tối thiểu 2 phiếu (>= 2) để có căn cứ đối chiếu.
   */
  static async getDuplicateGroups(
    filter: ReviewFilter = {}
  ): Promise<DuplicateGroupItem[]> {
    await connectToDatabase();

    const matchQuery: Record<string, any> = {
      isSuspectedDuplicate: true,
    };

    if (filter.campaignId) {
      matchQuery.campaignId = new Types.ObjectId(filter.campaignId);
    }
    if (filter.provinceCode) {
      matchQuery["part1.provinceCode"] = filter.provinceCode;
    }

    const candidates = await SurveyResponse.find(matchQuery).select("campaignId businessHash").lean();
    const matchGroups = new Map<string, { campaignId: Types.ObjectId; businessHash: string }>();
    for (const { campaignId, businessHash } of candidates) {
      matchGroups.set(String(campaignId) + ":" + businessHash, { campaignId, businessHash });
    }
    if (!matchGroups.size) return [];

    const responses = await SurveyResponse.find({ $or: [...matchGroups.values()] })
      .sort({ submittedAt: 1, _id: 1 })
      .lean();
    const groupMap = new Map<string, typeof responses>();
    for (const response of responses) {
      const key = String(response.campaignId) + ":" + response.businessHash;
      const members = groupMap.get(key) ?? [];
      members.push(response);
      groupMap.set(key, members);
    }

    const result: DuplicateGroupItem[] = [];

    for (const resList of groupMap.values()) {
      // Bắt buộc >= 2 phiếu mới tạo thành nhóm đối chiếu hợp lệ
      if (resList.length < 2) continue;
      if (
        filter.reviewStatus &&
        filter.reviewStatus !== "ALL" &&
        !resList.some((item) => item.reviewStatus === filter.reviewStatus)
      ) {
        continue;
      }
      const first = resList[0];
      const gId = first._id.toString();

      result.push({
        duplicateGroupId: gId,
        campaignId: String(first.campaignId),
        businessHash: first.businessHash,
        count: resList.length,
        provinceCode: first.part1?.provinceCode || "",
        provinceName: first.part1?.provinceName || "",
        communeCode: first.part1?.communeCode || "",
        communeName: first.part1?.communeName || "",
        agencyCode: first.part1?.agencyCode || "",
        agencyName: first.part1?.agencyName || "",
        positionCode: first.part1?.positionCode || "",
        positionTitle: first.part1?.positionTitle || "",
        responses: resList.map((r) => ({
          _id: r._id.toString(),
          submittedAt: r.submittedAt,
          reviewStatus: r.reviewStatus,
          reviewedAt: r.reviewedAt,
          reviewRevision: r.reviewRevision ?? 0,
          reviewHistory: (r.reviewHistory ?? []).map((entry) => ({
            actorRole: entry.actorRole,
            previousStatus: entry.previousStatus,
            decision: entry.decision,
            at: entry.at.toISOString(),
            reason: entry.reason,
          })),
          exclusionReason: r.exclusionReason,
          isOutOfScope: r.isOutOfScope,
          part1: r.part1,
          part2: r.part2,
          part3: r.part3,
          part4: r.part4,
        })),
      });
    }

    return result;
  }

  static async makeDecision(
    responseId: string,
    decision: DuplicateDecision,
    reason: string,
    reviewer: { id: string; role: DuplicateReviewerRole },
    expectedRevision: number
  ) {
    if (!reason.trim() || reason.length > 500) {
      throw new DuplicateDecisionError(400, "Vui lòng ghi căn cứ thẩm tra, tối đa 500 ký tự.");
    }
    await connectToDatabase();
    const response = await SurveyResponse.findById(responseId)
      .select("campaignId businessHash reviewStatus reviewedAt reviewRevision")
      .lean();
    if (!response) throw new DuplicateDecisionError(404, "Không tìm thấy phiếu.");

    const group = { campaignId: response.campaignId, businessHash: response.businessHash };
    const [numberOfMembers, hasFlag] = await Promise.all([
      SurveyResponse.countDocuments(group).limit(2),
      SurveyResponse.exists({ ...group, isSuspectedDuplicate: true }),
    ]);
    if (numberOfMembers < 2 || !hasFlag) {
      throw new DuplicateDecisionError(404, "Phiếu không thuộc nhóm nghi trùng có đủ phiếu đối chiếu.");
    }

    const revision = response.reviewRevision ?? 0;
    const override = Boolean(response.reviewedAt);
    if (revision !== expectedRevision) {
      throw new DuplicateDecisionError(409, "Quyết định vừa thay đổi. Tải lại trước khi xử lý.");
    }
    if (override && reviewer.role !== "TECHNICAL_ADMIN") {
      throw new DuplicateDecisionError(403, "Phiếu đã chốt. Chỉ Cục CNTT có quyền sửa quyết định.");
    }
    if (override && decision === response.reviewStatus) {
      throw new DuplicateDecisionError(409, "Quyết định mới trùng với quyết định đã lưu.");
    }

    const entry: StoredReviewDecision = {
      actorId: new Types.ObjectId(reviewer.id),
      actorRole: reviewer.role,
      previousStatus: response.reviewStatus,
      decision,
      reason: reason.trim(),
      at: new Date(),
    };
    const revisionFilter =
      revision === 0
        ? { $or: [{ reviewRevision: 0 }, { reviewRevision: { $exists: false } }] }
        : { reviewRevision: revision };
    const updated = await SurveyResponse.updateOne(
      {
        _id: response._id,
        ...revisionFilter,
        ...(reviewer.role === "SCHOOL_VIEWER" ? { reviewedAt: null } : {}),
      },
      {
        $set: {
          reviewStatus: decision,
          reviewedAt: entry.at,
          reviewedBy: entry.actorId,
          exclusionReason: decision === "EXCLUDED" ? entry.reason : null,
        },
        $inc: { reviewRevision: 1 },
        $push: { reviewHistory: entry },
      },
      { runValidators: true }
    );
    if (updated.modifiedCount !== 1) {
      throw new DuplicateDecisionError(409, "Quyết định vừa thay đổi. Tải lại trước khi xử lý.");
    }
    return { entry, override, revision: revision + 1 };
  }

  /**
   * Thống kê tổng hợp số liệu nghi trùng (chỉ tính các nhóm đối chiếu hợp lệ có >= 2 phiếu)
   */
  static async getDuplicateStats(campaignId?: string): Promise<{
    totalSuspected: number;
    pendingReview: number;
    resolvedValid: number;
    resolvedExcluded: number;
  }> {
    await connectToDatabase();

    const query: Record<string, any> = { isSuspectedDuplicate: true };
    if (campaignId) {
      query.campaignId = new Types.ObjectId(campaignId);
    }

    const candidates = await SurveyResponse.find(query).select("campaignId businessHash").lean();
    const matchGroups = new Map<string, { campaignId: Types.ObjectId; businessHash: string }>();
    for (const { campaignId: cId, businessHash } of candidates) {
      matchGroups.set(String(cId) + ":" + businessHash, { campaignId: cId, businessHash });
    }
    if (!matchGroups.size) {
      return { totalSuspected: 0, pendingReview: 0, resolvedValid: 0, resolvedExcluded: 0 };
    }

    const members = await SurveyResponse.find({ $or: [...matchGroups.values()] })
      .select("campaignId businessHash isSuspectedDuplicate reviewStatus reviewedAt")
      .lean();

    const grouped = new Map<string, typeof members>();
    for (const m of members) {
      const k = String(m.campaignId) + ":" + m.businessHash;
      const arr = grouped.get(k) ?? [];
      arr.push(m);
      grouped.set(k, arr);
    }

    let pendingReview = 0;
    let resolvedValid = 0;
    let resolvedExcluded = 0;

    for (const arr of grouped.values()) {
      if (arr.length < 2) continue;
      for (const r of arr) {
        if (!r.isSuspectedDuplicate && !r.reviewedAt) continue;
        if (r.reviewStatus === "PENDING_REVIEW") pendingReview += 1;
        else if (r.reviewStatus === "VALID") resolvedValid += 1;
        else if (r.reviewStatus === "EXCLUDED") resolvedExcluded += 1;
      }
    }

    return {
      totalSuspected: pendingReview + resolvedValid + resolvedExcluded,
      pendingReview,
      resolvedValid,
      resolvedExcluded,
    };
  }
}
