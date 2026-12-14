import { connectToDatabase } from "@/lib/db";
import { Province } from "@/models/Province";
import {
  ProvinceSurveyConfig,
  type ProvinceConfigStatus,
} from "@/models/ProvinceSurveyConfig";
import {
  buildDefaultProvinceAgencies,
  summarizeAgencyCustomizations,
  VALID_BASE_AGENCY_CODES,
  type Part1AgencyOption,
  type CustomizationSummary,
} from "@/lib/survey-part1-catalog";

export interface ActorInfo {
  username: string;
  fullName: string;
  role: string;
}

export interface ProvinceConfigOverviewItem {
  provinceCode: string;
  provinceName: string;
  communeCount: number;
  status: ProvinceConfigStatus;
  hasAppliedCustomConfig: boolean;
  draftChanges: CustomizationSummary;
  appliedChanges: CustomizationSummary;
  unitNote: string;
  reviewNote: string;
  submittedBy?: string | null;
  submittedAt?: Date | null;
  approvedBy?: string | null;
  approvedAt?: Date | null;
  updatedAt?: Date | null;
}

export class ProvinceQuestionConfigService {
  static validateAndNormalizeAgencies(rawAgencies: Part1AgencyOption[]): Part1AgencyOption[] {
    if (!Array.isArray(rawAgencies) || rawAgencies.length === 0) {
      throw new Error("Danh sách cơ quan (Câu 2) không được để trống.");
    }

    const defaults = buildDefaultProvinceAgencies();
    const defaultMap = new Map(defaults.map((a) => [a.code, a]));

    const normalized: Part1AgencyOption[] = rawAgencies.map((ag) => {
      const baseCode = VALID_BASE_AGENCY_CODES.has(ag.baseAgencyCode)
        ? ag.baseAgencyCode
        : VALID_BASE_AGENCY_CODES.has(ag.code)
        ? ag.code
        : "DON_VI_KHAC";
      const baseAgency = defaultMap.get(baseCode);
      const cleanName = (ag.name || "").trim();
      if (!cleanName) {
        throw new Error(`Tên hiển thị của cơ quan mã ${ag.code} không được để trống.`);
      }

      const positions = (ag.positions || []).map((pos, idx) => {
        const pName = (pos.name || "").trim();
        if (!pName) {
          throw new Error(`Tên vị trí việc làm trong "${cleanName}" không được để trống.`);
        }
        const defaultPos = baseAgency?.positions.find((p) => p.code === pos.code);
        const fallbackOtherCode =
          baseAgency?.positions.find((p) => p.code.includes("KHAC"))?.code ||
          baseAgency?.positions[0]?.code ||
          "DVKHAC_VI_TRI_KHAC";

        return {
          code: (pos.code || `${baseCode}_CUSTOM_${idx + 1}`).trim(),
          basePositionCode: (pos.basePositionCode || defaultPos?.code || fallbackOtherCode).trim(),
          defaultName: (pos.defaultName || defaultPos?.defaultName || pName).trim(),
          name: pName,
          isEnabled: Boolean(pos.isEnabled),
          isCustom: Boolean(pos.isCustom ?? !defaultPos),
        };
      });

      if (ag.isEnabled && !positions.some((p) => p.isEnabled)) {
        throw new Error(
          `Cơ quan "${cleanName}" đang bật hiển thị nên phải có ít nhất 01 vị trí việc làm (Câu 3) được bật.`
        );
      }

      return {
        code: (ag.code || baseCode).trim(),
        baseAgencyCode: baseCode,
        defaultName: (ag.defaultName || baseAgency?.defaultName || cleanName).trim(),
        name: cleanName,
        isEnabled: Boolean(ag.isEnabled),
        positions,
      };
    });

    if (!normalized.some((a) => a.isEnabled)) {
      throw new Error("Phải bật hiển thị ít nhất 01 cơ quan, đơn vị ở Câu 2.");
    }

    return normalized;
  }

  static async listOverview(provinceCodesFilter?: string[]): Promise<{
    items: ProvinceConfigOverviewItem[];
    stats: {
      totalProvinces: number;
      submittedCount: number;
      approvedCount: number;
      draftOrRevisionCount: number;
      defaultCount: number;
    };
  }> {
    await connectToDatabase();

    const provQuery: Record<string, any> = { isActive: true };
    if (provinceCodesFilter && provinceCodesFilter.length > 0) {
      provQuery.provinceCode = { $in: provinceCodesFilter };
    }

    const [provinces, configs] = await Promise.all([
      Province.find(provQuery).sort({ provinceCode: 1 }).lean(),
      ProvinceSurveyConfig.find(
        provinceCodesFilter && provinceCodesFilter.length > 0
          ? { provinceCode: { $in: provinceCodesFilter } }
          : {}
      ).lean(),
    ]);

    const configMap = new Map(configs.map((c) => [c.provinceCode, c]));
    const emptySummary: CustomizationSummary = {
      renamedAgencies: 0,
      disabledAgencies: 0,
      renamedPositions: 0,
      disabledPositions: 0,
      customPositions: 0,
      totalChanges: 0,
    };

    const items: ProvinceConfigOverviewItem[] = provinces.map((p) => {
      const cfg = configMap.get(p.provinceCode);
      const status: ProvinceConfigStatus = cfg?.status || "DEFAULT";
      const hasApplied = Array.isArray(cfg?.appliedAgencies) && cfg!.appliedAgencies.length > 0;
      return {
        provinceCode: p.provinceCode,
        provinceName: p.fullName || p.name,
        communeCount: p.communeCount || 0,
        status,
        hasAppliedCustomConfig: hasApplied,
        draftChanges: cfg?.draftAgencies?.length
          ? summarizeAgencyCustomizations(cfg.draftAgencies)
          : emptySummary,
        appliedChanges: hasApplied
          ? summarizeAgencyCustomizations(cfg!.appliedAgencies)
          : emptySummary,
        unitNote: cfg?.unitNote || "",
        reviewNote: cfg?.reviewNote || "",
        submittedBy: cfg?.submittedBy || null,
        submittedAt: cfg?.submittedAt || null,
        approvedBy: cfg?.approvedBy || null,
        approvedAt: cfg?.approvedAt || null,
        updatedAt: cfg?.updatedAt || null,
      };
    });

    // Sort priority: SUBMITTED first -> NEEDS_REVISION -> DRAFT -> APPROVED -> DEFAULT
    const statusWeight: Record<ProvinceConfigStatus, number> = {
      SUBMITTED: 0,
      NEEDS_REVISION: 1,
      DRAFT: 2,
      APPROVED: 3,
      DEFAULT: 4,
    };
    items.sort(
      (a, b) =>
        statusWeight[a.status] - statusWeight[b.status] ||
        a.provinceCode.localeCompare(b.provinceCode)
    );

    return {
      items,
      stats: {
        totalProvinces: items.length,
        submittedCount: items.filter((i) => i.status === "SUBMITTED").length,
        approvedCount: items.filter((i) => i.hasAppliedCustomConfig).length,
        draftOrRevisionCount: items.filter(
          (i) => i.status === "DRAFT" || i.status === "NEEDS_REVISION"
        ).length,
        defaultCount: items.filter(
          (i) => i.status === "DEFAULT" && !i.hasAppliedCustomConfig
        ).length,
      },
    };
  }

  static async getProvinceDetail(provinceCode: string) {
    await connectToDatabase();
    const prov = await Province.findOne({ provinceCode }).lean();
    if (!prov) {
      throw new Error(`Không tìm thấy tỉnh/thành phố mã "${provinceCode}".`);
    }

    const cfg = await ProvinceSurveyConfig.findOne({ provinceCode }).lean();
    const defaults = buildDefaultProvinceAgencies();

    const draftAgencies =
      cfg?.draftAgencies && cfg.draftAgencies.length > 0 ? cfg.draftAgencies : defaults;
    const appliedAgencies = cfg?.appliedAgencies || [];

    return {
      provinceCode: prov.provinceCode,
      provinceName: prov.fullName || prov.name,
      schemaVersion: cfg?.schemaVersion || "3.3",
      status: (cfg?.status || "DEFAULT") as ProvinceConfigStatus,
      hasAppliedCustomConfig: appliedAgencies.length > 0,
      draftAgencies,
      appliedAgencies,
      defaultAgencies: defaults,
      draftSummary: summarizeAgencyCustomizations(draftAgencies),
      appliedSummary:
        appliedAgencies.length > 0
          ? summarizeAgencyCustomizations(appliedAgencies)
          : summarizeAgencyCustomizations(defaults),
      unitNote: cfg?.unitNote || "",
      reviewNote: cfg?.reviewNote || "",
      submittedBy: cfg?.submittedBy || null,
      submittedAt: cfg?.submittedAt || null,
      approvedBy: cfg?.approvedBy || null,
      approvedAt: cfg?.approvedAt || null,
      history: cfg?.history || [],
    };
  }

  static async saveOrSubmit(params: {
    provinceCode: string;
    agencies: Part1AgencyOption[];
    unitNote?: string;
    submitForReview: boolean;
    actor: ActorInfo;
  }) {
    await connectToDatabase();
    const prov = await Province.findOne({ provinceCode: params.provinceCode }).lean();
    if (!prov) throw new Error("Địa bàn tỉnh/thành phố không tồn tại.");

    const normalized = this.validateAndNormalizeAgencies(params.agencies);
    const nextStatus: ProvinceConfigStatus = params.submitForReview ? "SUBMITTED" : "DRAFT";
    const now = new Date();

    const doc = await ProvinceSurveyConfig.findOneAndUpdate(
      { provinceCode: params.provinceCode },
      {
        $set: {
          provinceCode: params.provinceCode,
          provinceName: prov.fullName || prov.name,
          schemaVersion: "3.3",
          status: nextStatus,
          draftAgencies: normalized,
          unitNote: (params.unitNote ?? "").trim(),
          ...(params.submitForReview
            ? {
                submittedBy: `${params.actor.fullName} (@${params.actor.username})`,
                submittedAt: now,
              }
            : {}),
        },
        $push: {
          history: {
            action: params.submitForReview ? "SUBMIT" : "SAVE_DRAFT",
            actorUsername: params.actor.username,
            actorName: params.actor.fullName,
            actorRole: params.actor.role,
            note: (params.unitNote ?? "").trim(),
            at: now,
          },
        },
      },
      { upsert: true, new: true }
    );

    return doc;
  }

  static async reviewDecision(params: {
    provinceCode: string;
    decision: "APPROVE" | "REQUEST_REVISION" | "RESET_DEFAULT";
    agencies?: Part1AgencyOption[];
    reviewNote?: string;
    actor: ActorInfo;
  }) {
    await connectToDatabase();
    const prov = await Province.findOne({ provinceCode: params.provinceCode }).lean();
    if (!prov) throw new Error("Địa bàn tỉnh/thành phố không tồn tại.");

    const existing = await ProvinceSurveyConfig.findOne({ provinceCode: params.provinceCode });
    const now = new Date();
    const cleanNote = (params.reviewNote ?? "").trim();

    if (params.decision === "RESET_DEFAULT") {
      const defaults = buildDefaultProvinceAgencies();
      const updated = await ProvinceSurveyConfig.findOneAndUpdate(
        { provinceCode: params.provinceCode },
        {
          $set: {
            provinceName: prov.fullName || prov.name,
            status: "DEFAULT",
            draftAgencies: defaults,
            appliedAgencies: [],
            reviewNote: cleanNote || "Khôi phục về danh mục Câu 2–3 chuẩn chung toàn quốc.",
          },
          $push: {
            history: {
              action: "RESET_DEFAULT",
              actorUsername: params.actor.username,
              actorName: params.actor.fullName,
              actorRole: params.actor.role,
              note: cleanNote || "Khôi phục về danh mục chuẩn chung.",
              at: now,
            },
          },
        },
        { upsert: true, new: true }
      );
      return updated;
    }

    if (params.decision === "REQUEST_REVISION") {
      const draftAgencies = params.agencies
        ? this.validateAndNormalizeAgencies(params.agencies)
        : existing?.draftAgencies?.length
        ? existing.draftAgencies
        : buildDefaultProvinceAgencies();

      const updated = await ProvinceSurveyConfig.findOneAndUpdate(
        { provinceCode: params.provinceCode },
        {
          $set: {
            provinceName: prov.fullName || prov.name,
            status: "NEEDS_REVISION",
            draftAgencies,
            reviewNote: cleanNote || "Đề nghị đơn vị rà soát lại danh mục Câu 2–3.",
          },
          $push: {
            history: {
              action: "REQUEST_REVISION",
              actorUsername: params.actor.username,
              actorName: params.actor.fullName,
              actorRole: params.actor.role,
              note: cleanNote,
              at: now,
            },
          },
        },
        { upsert: true, new: true }
      );
      return updated;
    }

    // APPROVE & APPLY TO LIVE SURVEY
    const approvedAgencies = params.agencies
      ? this.validateAndNormalizeAgencies(params.agencies)
      : existing?.draftAgencies?.length
      ? this.validateAndNormalizeAgencies(existing.draftAgencies)
      : buildDefaultProvinceAgencies();

    const updated = await ProvinceSurveyConfig.findOneAndUpdate(
      { provinceCode: params.provinceCode },
      {
        $set: {
          provinceCode: params.provinceCode,
          provinceName: prov.fullName || prov.name,
          schemaVersion: "3.3",
          status: "APPROVED",
          draftAgencies: approvedAgencies,
          appliedAgencies: approvedAgencies,
          reviewNote:
            cleanNote || "Đã thống nhất và áp dụng chính thức lên phiếu khảo sát của địa phương.",
          approvedBy: `${params.actor.fullName} (@${params.actor.username})`,
          approvedAt: now,
        },
        $push: {
          history: {
            action: "APPROVE",
            actorUsername: params.actor.username,
            actorName: params.actor.fullName,
            actorRole: params.actor.role,
            note:
              cleanNote || "Chốt duyệt và áp dụng chính thức lên phiếu khảo sát của địa phương.",
            at: now,
          },
        },
      },
      { upsert: true, new: true }
    );

    return updated;
  }
}
