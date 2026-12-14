import { incident } from "@/lib/operations";
import { throttle, clientKey } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { SurveyLink } from "@/models/SurveyLink";
import { Campaign } from "@/models/Campaign";
import { Commune } from "@/models/Commune";
import { loadSurveyConfiguration } from "@/services/public-survey-data.service";
import { validateSurveyContext } from "@/lib/validations/survey-context";
import { checkSurveyWindow } from "@/lib/survey-window";
import {
  SurveyResponse,
  type ISurveyResponse,
  WorkgroupStatus as DBWorkgroupStatus,
  RoleType as DBRoleType,
  UrgencyLevel as DBUrgencyLevel,
} from "@/models/SurveyResponse";
import {
  SurveySubmissionSchema,
  computeBusinessHash,
  isUserOutOfScope,
  ALL_WORKGROUP_IDS,
} from "@/lib/validations/survey.schema";

// Value mappers from schema enums to DB model enums
function mapExperienceYears(val: string): "LT_1" | "1_TO_3" | "GT_3" {
  if (val === "UNDER_1") return "LT_1";
  if (val === "OVER_3") return "GT_3";
  return "1_TO_3";
}

function mapWorkgroupStatus(val: string): DBWorkgroupStatus {
  if (val === "DANG_THUC_HIEN") return "CURRENTLY_DOING";
  if (val === "CHUA_CO_DIP") return "ASSIGNED_NOT_YET";
  if (val === "CHI_PHOI_HOP") return "COORDINATING_ONLY";
  return "NOT_ASSIGNED";
}

function mapUrgencyLevel(val?: string | null): DBUrgencyLevel | null {
  if (!val) return null;
  if (val === "URGENT_6M") return "IMMEDIATE_6M";
  if (val === "AFTER_YEAR") return "AFTER_1Y";
  return "WITHIN_YEAR";
}

function savedResponse(response: Pick<ISurveyResponse, "_id" | "isOutOfScope" | "isSuspectedDuplicate">, status: 200 | 201) {
  return NextResponse.json({
    success: true,
    message: "Đã gửi phiếu khảo sát thành công. Cảm ơn sự phối hợp của đồng chí!",
    data: { responseId: response._id, isOutOfScope: response.isOutOfScope, isSuspectedDuplicate: response.isSuspectedDuplicate },
  }, { status });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);

    // 1. Zod Validation
    const validationResult = SurveySubmissionSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Dữ liệu khảo sát không hợp lệ. Vui lòng kiểm tra lại.",
            details: validationResult.error.issues,
          },
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // 2. Connect Database
    await connectToDatabase();

    // 3. Verify Survey Link & Campaign & Time Window
    const link = await SurveyLink.findOne({ token: data.token }).select("campaignId provinceCode provinceName status openFrom openUntil").lean();
    const submissionHash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    const replay = (saved: Pick<ISurveyResponse, "_id" | "isOutOfScope" | "isSuspectedDuplicate" | "submissionHash">) =>
      saved.submissionHash && saved.submissionHash !== submissionHash
        ? NextResponse.json({success:false,error:{code:"CONTENT_CHANGED",message:"Phiếu cũ đã được nhận. Nội dung mới chưa được ghi. Liên hệ đầu mối nếu cần điều chỉnh."}},{status:409})
        : savedResponse(saved, 200);
    const retryScope = link && data.submissionId ? { linkId: link._id, submissionId: data.submissionId } : null;
    if (retryScope) {
      await SurveyResponse.init();
      const saved = await SurveyResponse.collection.findOne(retryScope, { projection: { _id: 1, isOutOfScope: 1, isSuspectedDuplicate: 1, submissionHash: 1 } });
      if (saved) return replay(saved as unknown as ISurveyResponse);
    }
    const key = clientKey(req);
    const shared = key === "shared";
    const configured = Number(shared ? process.env.SURVEY_SHARED_RPM : process.env.SURVEY_IP_RPM);
    const rpm = Number.isInteger(configured) && configured > 0 && configured <= 10000 ? configured : shared ? 1200 : 300;
    const [limited, campaign] = await Promise.all([
      throttle("survey", (link ? String(link._id) : "unknown") + ":" + key, link ? rpm : 60, 60),
      link ? await Campaign.findById(link.campaignId).select("status startDate endDate schemaVersion").lean() : null,
    ]);
    if (limited) return limited;
    const windowCheck = checkSurveyWindow(campaign, link);
    if (!windowCheck.ok || !link || !campaign) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: windowCheck.ok ? "LINK_INACTIVE" : windowCheck.code,
            message: windowCheck.ok
              ? "Đường dẫn khảo sát này không tồn tại hoặc đã tạm dừng."
              : windowCheck.message,
          },
        },
        { status: 403 }
      );
    }

    const [schema, commune] = await Promise.all([
      loadSurveyConfiguration(campaign.schemaVersion),
      Commune.findOne({ communeCode: data.part1.communeCode, provinceCode: link.provinceCode, isActive: true }).select("communeCode name districtName type").lean(),
    ]);
    if (!schema) {
      return NextResponse.json({ success: false, error: { code: "CONFIG_UNAVAILABLE", message: "Bộ phiếu hiện chưa khả dụng." } }, { status: 409 });
    }
    const validated = validateSurveyContext(data, {
      schema,
      provinceCode: link.provinceCode,
      provinceName: link.provinceName,
      commune: commune ? { code: commune.communeCode, name: commune.name, districtName: commune.districtName || commune.type } : null,
    });
    if (!validated.ok) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_FAILED", message: validated.error } }, { status: 400 });
    }
    const part1 = validated.part1;
    const configurationHash = createHash("sha256").update(JSON.stringify({
      workgroups: schema.workgroups, roles: schema.roles, difficulties: schema.difficulties,
      learningFormats: schema.learningFormats, urgencyLevels: schema.urgencyLevels,
      agency: validated.position.agency, position: validated.position.position, groupIds: validated.position.groupIds,
    })).digest("hex");

    // 4. Compute 4-point Business Hash for duplicate detection (ADR-005)
    const businessHash = computeBusinessHash(
      part1.communeCode,
      part1.agencyCode,
      part1.positionCode,
      data.part2.workgroupStatuses
    );

    // 5. Duplicate Detection Check
    const existingMatch = await SurveyResponse.collection.findOne({
      campaignId: campaign._id,
      businessHash,
    }, { projection: { _id: 1, duplicateGroupId: 1 } });

    const isSuspectedDuplicate = !!existingMatch;
    let duplicateGroupId: string | null = null;
    let reviewStatus: "VALID" | "PENDING_REVIEW" = "VALID";
    let exclusionReason: string | null = null;

    if (isSuspectedDuplicate) {
      duplicateGroupId =
        existingMatch.duplicateGroupId || existingMatch._id.toString();
      reviewStatus = "PENDING_REVIEW";
      exclusionReason =
        "Trùng khớp 4 điểm nghiệp vụ (xã, cơ quan, vị trí, 16 trạng thái nhóm việc) với phiếu đã nộp trước đó";
    }

    // 6. Check Out-of-Scope (Early Exit)
    const isOutOfScope = isUserOutOfScope(data.part2.workgroupStatuses);

    // 7. Map to SurveyResponse DB Model
    const newResponse = new SurveyResponse({
      campaignId: campaign._id,
      linkId: link._id,
      schemaVersion: schema.version,
      configurationHash,
      submissionId: data.submissionId, submissionHash,
      originalSubmission: { schemaVersion: schema.version, part1, part2: data.part2, part3: data.part3, part4: data.part4 },
      part1: {
        provinceCode: link.provinceCode,
        provinceName: part1.provinceName,
        communeCode: part1.communeCode,
        communeName: part1.communeName,
        agencyCode: part1.agencyCode,
        agencyName: part1.agencyName,
        positionCode: part1.positionCode,
        positionTitle: part1.positionName,
        positionOtherText: data.part1.positionOtherText || null,
        capacities: data.part1.capacities,
        capacitiesOtherText: data.part1.capacityOtherText || null,
        experienceYears: mapExperienceYears(data.part1.experienceYears),
      },
      part2: {
        workgroupStatuses: ALL_WORKGROUP_IDS.map((wgId) => ({
          workgroupId: wgId,
          status: mapWorkgroupStatus(data.part2.workgroupStatuses[wgId]),
        })),
        otherWorkText: data.part2.otherWorkText || null,
      },
      part3: isOutOfScope
        ? []
        : data.part3.map((e) => ({
            workgroupId: e.workgroupId,
            status: mapWorkgroupStatus(e.status) as "CURRENTLY_DOING" | "ASSIGNED_NOT_YET",
            roles: e.roles as DBRoleType[],
            evaluations: e.selfEvaluations.map((ev) => ({
              roleId: ev.roleId as DBRoleType,
              selfAssessedLevel: ev.level,
            })),
            difficulties: e.difficulties || [],
            selectedTopics: e.learningTopics || [],
            selectedTopicsOtherText: e.topicOtherText || null,
            urgencyLevel: mapUrgencyLevel(e.urgencyLevel),
          })),
      part4: {
        preferredFormats: data.part4?.learningFormats || [],
        otherOpinions: data.part4?.generalFeedback || null,
      },
      isOutOfScope,
      businessHash,
      isSuspectedDuplicate,
      duplicateGroupId,
      reviewStatus,
      exclusionReason,
      submittedAt: new Date(),
    });

    try {
      await newResponse.save();
    } catch (error) {
      if (retryScope && error instanceof Error && "code" in error && error.code === 11000) {
        const saved = await SurveyResponse.collection.findOne(retryScope, { projection: { _id: 1, isOutOfScope: 1, isSuspectedDuplicate: 1, submissionHash: 1 } });
        if (saved) return replay(saved as unknown as ISurveyResponse);
      }
      throw error;
    }
    if (!existingMatch) {
      try {
        const group = { campaignId: campaign._id, businessHash };
        const matches = await SurveyResponse.collection.find(group, { projection: { _id: 1 } }).limit(2).sort({ submittedAt: 1, _id: 1 }).toArray();
        const first = matches[0];
        if (first && matches.length > 1) {
          const later = {
            ...group, _id: { $ne: first._id }, reviewStatus: "VALID" as const,
            reviewedAt: null, isSuspectedDuplicate: { $ne: true },
          };
          const result = await SurveyResponse.updateMany(later, {
            $set: {
              reviewStatus: "PENDING_REVIEW", isSuspectedDuplicate: true, duplicateGroupId: String(first._id),
              exclusionReason: "Trùng khớp 4 điểm nghiệp vụ với phiếu đã nộp trước đó.",
            },
          });
          if (result.modifiedCount && String(first._id) !== String(newResponse._id)) {
            newResponse.isSuspectedDuplicate = true;
          }
        }
      } catch (error) {
        incident("survey.reconcile");
      }
    }
    return savedResponse(newResponse, 201);
  } catch (error) {
    incident("survey.failed");
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SERVER_ERROR",
          message: "Lỗi hệ thống khi lưu phiếu khảo sát. Vui lòng thử lại sau.",
        },
      },
      { status: 500 }
    );
  }
}
