import mongoose, { Types } from "mongoose";
import { createHash } from "node:crypto";
import { computeBusinessHash } from "../src/lib/validations/survey.schema";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import QRCode from "qrcode";
import { z } from "zod";
import { User } from "../src/models/User";
import { Province } from "../src/models/Province";
import { Commune } from "../src/models/Commune";
import { SurveySchemaConfig } from "../src/models/SurveySchemaConfig";
import { BenchmarkMatrix } from "../src/models/BenchmarkMatrix";
import { PositionWorkgroupsMapping } from "../src/models/PositionWorkgroupsMapping";
import { Campaign } from "../src/models/Campaign";
import { SurveyLink } from "../src/models/SurveyLink";
import {
  SurveyResponse,
  type IPart3GroupEvaluation,
  type IWorkgroupStatusItem,
} from "../src/models/SurveyResponse";
import { TrainingProposal } from "../src/models/TrainingProposal";
import schema from "../src/data/seed-schema-3.3.json";
import { RoleIdEnum } from "../src/lib/validations/survey.schema";
import benchmarks from "../src/data/seed-benchmark-matrix.json";
import mappings from "../src/data/seed-position-mappings.json";

const pSchema = z.object({
  ma_tinh: z.string(),
  ten: z.string(),
  ten_day_du: z.string(),
  loai: z.string(),
  so_don_vi_cap_xa: z.number(),
});
const cSchema = z.object({
  ma_xa: z.string(),
  ten: z.string(),
  loai: z.string(),
  ma_tinh: z.string(),
  ten_tinh: z.string(),
});

async function main() {
  const uri = process.env.MONGODB_URI || "";
  const parsed = new URL(uri);
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname) ||
    ![
      "/khaosat_admin_demo_20261123",
      ...(process.env.ADMIN_DEMO_TEST === "true" ? ["/khaosat_admin_demo_20261123_tests"] : []),
    ].includes(parsed.pathname)
  ) {
    throw Error("Từ chối seed: chỉ cho phép database demo local riêng.");
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
  const before = await SurveyResponse.countDocuments();
  const pRaw = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "src/data/real-provinces.json"), "utf8")
  ) as { dong: unknown[] };
  const cRaw = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "src/data/real-communes.json"), "utf8")
  ) as { dong: unknown[] };
  const provinces = z.array(pSchema).parse(pRaw.dong);
  const communes = z.array(cSchema).parse(cRaw.dong);
  const bacninh = provinces.find((p) => p.ten === "Bắc Ninh");
  if (!bacninh) throw Error("Catalog thiếu Bắc Ninh; không tự sáng tạo mã địa bàn.");

  await Province.bulkWrite(
    provinces.map((p) => ({
      updateOne: {
        filter: { provinceCode: p.ma_tinh },
        update: {
          $setOnInsert: {
            provinceCode: p.ma_tinh,
            name: p.ten,
            fullName: p.ten_day_du,
            type: p.loai,
            communeCount: p.so_don_vi_cap_xa,
            targetRespondents: 100,
            isActive: true,
          },
        },
        upsert: true,
      },
    }))
  );
  await Commune.bulkWrite(
    communes.map((c) => ({
      updateOne: {
        filter: { communeCode: c.ma_xa },
        update: {
          $setOnInsert: {
            communeCode: c.ma_xa,
            name: c.ten,
            type: c.loai,
            provinceCode: c.ma_tinh,
            provinceName: c.ten_tinh,
            isActive: true,
          },
        },
        upsert: true,
      },
    }))
  );

  const passwordHash = await bcrypt.hash("Demo@2026", 10);
  const accounts = [
    {
      username: "demo_cuc",
      role: "TECHNICAL_ADMIN",
      fullName: "Cục CNTT · Tài khoản demo",
      organization: "Cục Công nghệ thông tin",
      assignedProvinceCodes: [],
    },
    {
      username: "demo_truong",
      role: "SCHOOL_VIEWER",
      fullName: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
      organization: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
      assignedProvinceCodes: [bacninh.ma_tinh],
    },
    {
      username: "demo_bacninh",
      role: "LOCAL_COORDINATOR",
      fullName: "Đầu mối · " + bacninh.ten_day_du,
      organization: bacninh.ten_day_du,
      assignedProvinceCodes: [bacninh.ma_tinh],
    },
  ];
  for (const a of accounts) {
    const existing = await User.findOne({ username: a.username });
    if (existing?.role === "SCHOOL_VIEWER" && a.role === "SCHOOL_VIEWER") {
      await User.updateOne({ _id: existing._id, assignedProvinceCodes: { $size: 0 } }, {
        $set: { assignedProvinceCodes: a.assignedProvinceCodes }, $inc: { sessionVersion: 1 },
      });
      continue;
    }
    if (
      existing &&
      (existing.role !== a.role ||
        JSON.stringify(existing.assignedProvinceCodes) !== JSON.stringify(a.assignedProvinceCodes))
    ) {
      throw Error("Tài khoản demo đã được thay đổi; seed không ghi đè: " + a.username);
    }
    await User.updateOne(
      { username: a.username },
      {
        $setOnInsert: {
          ...a,
          email: a.username + "@example.invalid",
          passwordHash,
          isActive: true,
          sessionVersion: 0,
        },
      },
      { upsert: true }
    );
  }
  const admin = await User.findOne({ username: "demo_cuc" });
  if (!admin) throw Error("Thiếu tài khoản Cục.");

  await SurveySchemaConfig.updateOne(
    { version: "3.3" },
    {
      $setOnInsert: {
        version: "3.3",
        isApproved: true,
        approvedAt: new Date("2026-11-23"),
        approvedBy: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
        workgroups: schema.workgroups,
        roles: schema.roles,
        difficulties: schema.difficulties,
        learningFormats: schema.learningFormats,
      },
    },
    { upsert: true }
  );
  for (const b of benchmarks) {
    const roleId = RoleIdEnum.parse(b.roleId);
    await BenchmarkMatrix.updateOne(
      { schemaVersion: b.schemaVersion, workgroupId: b.workgroupId, roleId },
      { $setOnInsert: { ...b, roleId } },
      { upsert: true }
    );
  }
  for (const m of mappings) {
    await PositionWorkgroupsMapping.updateOne(
      { schemaVersion: m.schemaVersion, agencyCode: m.agencyCode, positionCode: m.positionCode },
      { $setOnInsert: m },
      { upsert: true }
    );
  }

  const campaign = await Campaign.findOneAndUpdate(
    { code: "DOT-1-2026" },
    {
      $setOnInsert: {
        code: "DOT-1-2026",
        title: "[DEMO] Khảo sát nhu cầu đào tạo năm 2026",
        schemaVersion: "3.3",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2030-12-31"),
        status: "OPEN",
        createdBy: admin._id,
        participatingProvinces: provinces.map((p) => ({
          provinceCode: p.ma_tinh,
          provinceName: p.ten_day_du,
          targetRespondents: 100,
        })),
      },
    },
    { upsert: true, new: true }
  );

  for (const p of provinces) {
    const token = "pilot_dot-1-2026_p" + p.ma_tinh;
    const origin = process.env.APP_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";
    const qrCodeDataUrl = await QRCode.toDataURL(new URL("/khao-sat/" + token, origin).href, {
      width: 300,
      margin: 2,
    });
    const isDeployed = p.ma_tinh === bacninh.ma_tinh || p.ma_tinh === "01";
    await SurveyLink.updateOne(
      { campaignId: campaign._id, provinceCode: p.ma_tinh },
      {
        $setOnInsert: {
          campaignId: campaign._id,
          provinceCode: p.ma_tinh,
          provinceName: p.ten_day_du,
          token,
          qrCodeDataUrl,
          status: isDeployed ? "ACTIVE" : "PAUSED",
          isPilot: true,
        },
      },
      { upsert: true }
    );
  }

  // Base valid & excluded responses (NO orphan 1-ticket PENDING_REVIEW records!)
  for (const code of [bacninh.ma_tinh, "01"]) {
    const p = provinces.find((v) => v.ma_tinh === code);
    const link = await SurveyLink.findOne({ campaignId: campaign._id, provinceCode: code });
    const local = communes.filter((c) => c.ma_tinh === code).slice(0, 9);
    if (!p || !link || !local.length) throw Error("Dữ liệu demo thiếu địa bàn/link.");
    const total = code === bacninh.ma_tinh ? 88 : 62;
    for (let i = 0; i < total; i++) {
      const out = i >= 64 && i < 72;
      const reviewStatus = i < 80 ? "VALID" : "EXCLUDED";
      const statuses: IWorkgroupStatusItem[] = schema.workgroups.map((w, j) => ({
        workgroupId: w.id,
        status: out
          ? "NOT_ASSIGNED"
          : j === 15
            ? i < 4
              ? "CURRENTLY_DOING"
              : "NOT_ASSIGNED"
            : j > 7 && i % 2
              ? "ASSIGNED_NOT_YET"
              : "CURRENTLY_DOING",
      }));
      const part3: IPart3GroupEvaluation[] = statuses
        .filter((s) => s.status === "CURRENTLY_DOING" || s.status === "ASSIGNED_NOT_YET")
        .map((s) => {
          const w = schema.workgroups.find((g) => g.id === s.workgroupId)!;
          const doing = s.status === "CURRENTLY_DOING";
          return {
            workgroupId: s.workgroupId,
            status: doing ? "CURRENTLY_DOING" : "ASSIGNED_NOT_YET",
            roles: doing ? ["DIRECT"] : [],
            evaluations: doing
              ? [{ roleId: "DIRECT", selfAssessedLevel: (Math.floor(i / 2) % 4) + 1 }]
              : [],
            difficulties: doing ? ["D" + ((Math.floor(i / 4) % 4) + 1)] : [],
            selectedTopics: [w.learningTopics[i % Math.min(2, w.learningTopics.length)].topicId],
            urgencyLevel: ["IMMEDIATE_6M", "WITHIN_YEAR", "AFTER_1Y"][
              Math.floor(i / 4) % 3
            ] as IPart3GroupEvaluation["urgencyLevel"],
          };
        });
      const c = local[i % local.length];
      const businessHash = "admin-demo-20261123-" + code + "-" + i;
      await SurveyResponse.updateOne(
        { businessHash },
        {
          $setOnInsert: {
            businessHash,
            campaignId: campaign._id,
            linkId: link._id,
            schemaVersion: "3.3",
            part1: {
              provinceCode: code,
              provinceName: p.ten_day_du,
              communeCode: c.ma_xa,
              communeName: c.ten,
              agencyCode: i % 5 === 0 ? "PHONG_KT" : "UBND",
              agencyName: i % 5 === 0 ? "Phòng Kinh tế / Kinh tế - Hạ tầng" : "Ủy ban nhân dân",
              positionCode: i % 5 === 0 ? "CONG_CHUC_TCKT" : "CHU_TICH_UBND",
              positionTitle: i % 5 === 0 ? "Công chức Tài chính - Kế toán" : "Lãnh đạo UBND cấp xã",
              capacities: ["CONG_CHUC"],
              experienceYears: "GT_3",
            },
            part2: { workgroupStatuses: statuses },
            part3: out ? [] : part3,
            part4: {
              preferredFormats: ["F" + ((Math.floor(i / 8) % 4) + 1)],
              otherOpinions: "Dữ liệu minh họa — không phải phiếu khảo sát thật.",
            },
            isOutOfScope: out,
            reviewStatus,
            isSuspectedDuplicate: false,
            duplicateGroupId: null,
            exclusionReason: reviewStatus === "EXCLUDED" ? "Phiếu nộp thử nghiệm đã loại trừ" : null,
            submittedAt: new Date(Date.UTC(2026, 10, 19 + (i % 6), 8)),
            createdAt: new Date(Date.UTC(2026, 10, 19 + (i % 6), 8)),
          },
        },
        { upsert: true }
      );
    }
  }

  // Realistic multi-ticket (>= 2) duplicate cases:
  // Case 0: Nộp đúp kỹ thuật sau 28 giây (trùng 100% nội dung) -> tình huống cần Loại trừ
  // Case 1: 2 công chức cùng phòng nộp cách nhau 2 ngày (khác kinh nghiệm & tự chấm) -> tình huống Giữ hợp lệ
  for (const index of [0, 1]) {
    const template = await SurveyResponse.findOne({
      businessHash: "admin-demo-20261123-" + bacninh.ma_tinh + "-" + index,
    }).lean();
    if (!template) throw Error("Thiếu dữ liệu mẫu để tạo hồ sơ nghi trùng.");
    const statuses = Object.fromEntries(
      template.part2.workgroupStatuses.map((item) => [item.workgroupId, item.status])
    );
    const businessHash = computeBusinessHash(
      template.part1.communeCode,
      template.part1.agencyCode,
      template.part1.positionCode,
      statuses
    );
    const idFor = (order: number) =>
      new Types.ObjectId(
        createHash("sha256")
          .update("demo-duplicate-case-" + index + "-" + order)
          .digest("hex")
          .slice(0, 24)
      );
    for (const order of [0, 1]) {
      const baseTime = Date.UTC(2026, 10, 23, 8 + index, 0, 0);
      // index 0: 28 seconds apart; index 1: 2 days 3 hours apart
      const offsetMs = order === 0 ? 0 : index === 0 ? 28 * 1000 : (48 + 3) * 3600 * 1000;
      const submittedAt = new Date(baseTime + offsetMs);
      const customPart1 =
        index === 1 && order === 1
          ? { ...template.part1, experienceYears: "LT_1" as const }
          : template.part1;
      const customPart3 =
        index === 1 && order === 1
          ? template.part3.map((g, gIdx) =>
            gIdx < 8 && g.evaluations.length > 0
              ? {
                ...g,
                evaluations: g.evaluations.map((ev) => ({
                  ...ev,
                  selfAssessedLevel: Math.max(1, (ev.selfAssessedLevel % 4) + 1),
                })),
              }
              : g
          )
          : template.part3;
      const customPart4 =
        index === 1 && order === 1
          ? { ...template.part4, preferredFormats: ["F2", "F4"] }
          : template.part4;

      await SurveyResponse.updateOne(
        { _id: idFor(order) },
        {
          $setOnInsert: {
            campaignId: template.campaignId,
            linkId: template.linkId,
            schemaVersion: template.schemaVersion,
            part1: customPart1,
            part2: template.part2,
            part3: customPart3,
            part4: customPart4,
            businessHash,
            isOutOfScope: false,
            submittedAt,
            createdAt: submittedAt,
            updatedAt: submittedAt,
            isSuspectedDuplicate: order === 1,
            duplicateGroupId: order === 1 ? String(idFor(0)) : null,
            reviewStatus: order === 1 ? "PENDING_REVIEW" : "VALID",
            reviewRevision: 0,
            reviewHistory: [],
          },
        },
        { upsert: true, timestamps: false }
      );
    }
  }

  for (const status of ["DRAFT", "APPROVED"] as const) {
    const title =
      "Đề xuất chương trình bồi dưỡng nâng cao năng lực quản lý tài chính, tài sản công cấp xã tại " +
      bacninh.ten_day_du + (status === "DRAFT" ? " · Bản nháp demo" : " · Bản đã duyệt demo");
    await TrainingProposal.updateOne(
      { title },
      {
        $setOnInsert: {
          title,
          provinceCode: bacninh.ma_tinh,
          provinceName: bacninh.ten_day_du,
          campaignCode: "DOT-1-2026",
          schemaVersion: "3.3",
          status,
          proposalDate: new Date("2026-11-25"),
          item1_meta: {
            provinceName: bacninh.ten_day_du,
            proposalDate: "25/11/2026",
            schemaVersion: "3.3",
          },
          item2_dataBasis: {
            totalRespondents: 92,
            totalCommunes: 9,
            validCount: 82,
            excludedCount: 8,
            outOfScopeCount: 8,
          },
          item3_proposedTopics: [
            {
              workgroupId: 1,
              workgroupTitle: schema.workgroups[0].title,
              topicId: "N01_01",
              topicTitle: schema.workgroups[0].learningTopics[0].topicTitle,
              targetAudience: "Công chức Tài chính - Kế toán, Lãnh đạo UBND cấp xã",
              reason: "Có số lượt đăng ký bồi dưỡng cấp thiết trong 06 tháng cao nhất trên địa bàn.",
              gapSummary: "Ghi nhận khoảng thiếu hụt giữa mức tự đánh giá và mức chuẩn yêu cầu.",
              suggestedDuration: "03 ngày (Tập trung kết hợp thực hành)",
            },
          ],
          item4_selectionReasons:
            "Căn cứ tỷ lệ cán bộ có khoảng thiếu hụt theo tự đánh giá tại Bảng B3 kết hợp với nhu cầu đăng ký cấp thiết trong 06 tháng tại Bảng B4.",
          item5_capacityGapAnalysis:
            "Qua đối chiếu với Ma trận chuẩn năng lực (Bảng B3), nhu cầu củng cố chuyên môn tập trung tại các mảng lập dự toán ngân sách, quản lý đầu tư xây dựng cơ bản và quản lý tài sản công cấp xã.",
          item6_suggestedFormats: ["Bồi dưỡng tập trung ngắn ngày kết hợp giải đáp tình huống thực tế"],
          item7_timingAndDuration:
            "Dự kiến phối hợp tổ chức trong Quý II và Quý III năm 2026, tránh thời điểm khóa sổ quyết toán cuối năm.",
          item8_noChanceModule:
            "Bố trí chuyên đề định hướng quy trình chuẩn cho nhóm cán bộ mới nhận phân công chưa có dịp thực hiện thực tế.",
          item9_smallGroupStrategy:
            "Đối với chuyên đề dưới 05 người đăng ký, tổ chức ghép lớp trực tuyến liên tỉnh bảo đảm hiệu quả và bảo mật thống kê.",
          item10_institutionalRecommendations:
            "- Rà soát, chuẩn hóa quy trình phối hợp nội bộ và nâng cấp phần mềm kế toán ngân sách - tài sản cấp xã.",
          item11_legalDisclaimer:
            "Kết quả khảo sát phản ánh tự đánh giá nhu cầu bồi dưỡng tại thời điểm khảo sát, không sử dụng để đánh giá hay xếp hạng thi đua đối với cá nhân và địa phương.",
          item12_approval: {
            createdByName: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
            createdByTitle: "Khoa Đào tạo, Bồi dưỡng chuyên ngành",
            ...(status === "APPROVED" ? { approvedByName: "Người duyệt minh họa", approvedByTitle: "Trường", approvedAt: new Date("2026-11-25") } : {}),
          },
        },
      },
      { upsert: true }
    );
  }

  fs.mkdirSync("output/admin-demo", { recursive: true });
  const evidence = {
    database: parsed.pathname.slice(1),
    source: "synthetic",
    users: accounts.map((a) => ({
      username: a.username,
      role: a.role,
      assignedProvinceCodes: a.assignedProvinceCodes,
    })),
    responsesBefore: before,
    responsesAfter: await SurveyResponse.countDocuments(),
    provinces: await Province.countDocuments(),
    communes: await Commune.countDocuments(),
    proposals: await TrainingProposal.countDocuments(),
    bacNinhCode: bacninh.ma_tinh,
  };
  fs.writeFileSync(
    process.env.ADMIN_DEMO_TEST === "true"
      ? "output/admin-demo/test-seed-evidence.json"
      : "output/admin-demo/seed-evidence.json",
    JSON.stringify(evidence, null, 2)
  );
  console.log(JSON.stringify(evidence));
  console.log("Mật khẩu DEMO tạm: Demo@2026.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Seed demo thất bại");
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
