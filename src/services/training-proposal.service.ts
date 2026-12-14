import AdmZip from "adm-zip";
import { connectToDatabase } from "@/lib/db";
import { TrainingProposal, ITrainingProposal, IProposedTopic } from "@/models/TrainingProposal";
import { AnalyticsAggregationService, type AnalyticsFilter } from "./analytics-aggregation.service";
import { HIDDEN, publishAnalytics } from "./admin-report.service";
import type { ProposalWrite } from "@/lib/validations/training-proposal.schema";
import { planFormats, publishedProposalFilter } from "@/lib/published-proposal";
import { eligibleProposalCount, formatProposalCount } from "@/lib/proposal-evidence";

export interface GenerateDraftOptions {
  provinceCode: string;
  provinceName: string;
  createdByName: string;
  campaignCode?: string;
  filter?: AnalyticsFilter;
  protectEvidence?: boolean;
}

function escapeXml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function inferTargetAudience(workgroupId: string | number): string {
  const code = String(workgroupId).toUpperCase();
  const num = Number(code.replace(/\D/g, "")) || 1;
  if (num <= 7) return "Công chức Tài chính - Kế toán, Lãnh đạo UBND cấp xã";
  if (num <= 10) return "Công chức Kinh tế / Địa chính - Xây dựng, Kế toán dự án";
  if (num <= 13) return "Công chức Tài chính - Kế toán, Văn phòng - Thống kê";
  return "Lãnh đạo UBND, Công chức chuyên môn phụ trách";
}

export class TrainingProposalService {
  /**
   * Tự động sinh Bản thảo Công văn Đề xuất Đào tạo từ dữ liệu 6 Bảng Tổng hợp
   */
  static async generateDraftFromAnalytics(options: GenerateDraftOptions) {
    await connectToDatabase();

    const provCode = options.provinceCode === "ALL" ? undefined : options.provinceCode;
    const tablesData = await AnalyticsAggregationService.generateAllTables({
      provinceCode: provCode,
      ...options.filter,
    });
    const protection = options.protectEvidence ? publishAnalytics(tablesData, options.provinceName, true, false) : undefined;
    const canReadRow = (table: string, index: number) =>
      !protection || protection.sections.find(section => section.id === table)?.rows[index]?.cells.every(cell => cell !== HIDDEN);

    const b1 = tablesData.b1;
    const b2 = tablesData.b2;
    const b3 = tablesData.b3;
    const b4 = tablesData.b4;
    const b5 = tablesData.b5;
    const b6 = tablesData.b6;

    // 1. Phân tích số liệu căn cứ (Mục 2)
    const validCount = b1?.totalIncluded || 0;
    const excludedCount = b1?.totalExcluded || 0;
    const totalCommunes = b1?.communesCount || 0;
    const eligibleCount = b2?.denominator ?? validCount;
    const outOfScopeCount = Math.max(0, validCount - eligibleCount);
    const totalRespondents = validCount + excludedCount;

    // 2. Trích xuất & sắp xếp chuyên đề ưu tiên thực sự theo nhu cầu cấp bách 6 tháng (Mục 3)
    const rankedTopics: Array<{
      topic: IProposedTopic;
      urgent6m: number;
      withinYear: number;
      totalNeed: number;
    }> = [];

    if (b4?.rows && Array.isArray(b4.rows)) {
      for (const [index, row] of b4.rows.entries()) {
        if (!canReadRow("b4", index)) continue;
        const urgent6m = Number(row.urgent6mCount) || 0;
        const withinYear = Number(row.withinYearCount) || 0;
        const totalNeed = Number(row.totalSelected) || 0;

        if (totalNeed > 0) {
          const wgNum = Number(String(row.workgroupId).replace(/\D/g, "")) || 1;
          rankedTopics.push({
            urgent6m,
            withinYear,
            totalNeed,
            topic: {
              workgroupId: wgNum,
              workgroupTitle: row.workgroupTitle,
              topicId: row.topicId,
              topicTitle: row.topicTitle,
              targetAudience: inferTargetAudience(row.workgroupId),
              reason: protection ? "Chuyên đề có nhu cầu trong báo cáo đã bảo vệ."
                : `Có ${totalNeed} cán bộ đăng ký nhu cầu học (${urgent6m} người đề xuất bồi dưỡng cấp thiết trong 6 tháng, ${withinYear} người trong 12 tháng).`,
              gapSummary: `Nhóm nghiệp vụ ghi nhận khoảng thiếu hụt giữa mức tự đánh giá và mức chuẩn yêu cầu tại Bảng B3.`,
              suggestedDuration:
                urgent6m >= 5 ? "03 ngày (Tập trung kết hợp thực hành)" : "02 ngày (Chuyên đề nghiệp vụ)",
            },
          });
        }
      }
    }

    rankedTopics.sort(
      (a, b) =>
        b.urgent6m - a.urgent6m ||
        b.withinYear - a.withinYear ||
        b.totalNeed - a.totalNeed
    );
    const topProposedTopics = rankedTopics.slice(0, 8).map((item) => item.topic);

    // 3. Phân tích khoảng thiếu hụt năng lực chuẩn từ r.deficient.count (Mục 5)
    let gapSummaryText = "";
    if (b3?.rows && Array.isArray(b3.rows)) {
      const gapRows = b3.rows.filter((_, index) => canReadRow("b3", index))
        .filter((r: any) => !r.isAssignedNotYetRow && (r.deficient?.count ?? r.belowBenchmarkCount ?? 0) > 0)
        .sort(
          (a: any, b: any) =>
            (b.deficient?.count ?? b.belowBenchmarkCount ?? 0) -
            (a.deficient?.count ?? a.belowBenchmarkCount ?? 0)
        );

      const uniqueGapWorkgroups = Array.from(
        new Set(gapRows.map((r: any) => `${r.workgroupId} (${r.workgroupTitle})`))
      );

      if (gapRows.length > 0) {
        gapSummaryText = `Qua đối chiếu kết quả tự đánh giá của cán bộ với Ma trận chuẩn năng lực theo từng vai trò công tác (Bảng B3), trên địa bàn ghi nhận ${gapRows.length} cặp vai trò – nhóm công việc xuất hiện khoảng thiếu hụt năng lực (Gap > 0). Trong đó, nhu cầu củng cố chuyên môn tập trung cao nhất tại các mảng: ${uniqueGapWorkgroups.slice(0, 4).join("; ")}.`;
      } else {
        gapSummaryText =
          "Qua đối chiếu tự đánh giá với Ma trận chuẩn năng lực (Bảng B3), đội ngũ cán bộ tham gia khảo sát cơ bản đáp ứng mức yêu cầu hiện hành; đề xuất tập trung cập nhật văn bản mới và tình huống kiểm toán thực tế.";
      }
    } else {
      gapSummaryText = "Đang tổng hợp số liệu khoảng thiếu hụt năng lực theo ma trận chuẩn.";
    }

    // 4. Hình thức đào tạo đề xuất từ B6 (Mục 6)
    const suggestedFormats: string[] = [];
    if (b6?.rows && Array.isArray(b6.rows)) {
      const sortedB6 = b6.rows.filter((_, index) => canReadRow("b6", index)).sort((a, b) => (b.count || 0) - (a.count || 0));
      sortedB6.forEach((r: any) => {
        if (r.count > 0) {
          suggestedFormats.push(
            protection ? r.formatTitle : `${r.formatTitle} (${r.count} lượt lựa chọn — ${Number(r.percentage || 0).toFixed(1)}%)`
          );
        }
      });
    }
    if (suggestedFormats.length === 0) {
      suggestedFormats.push("Bồi dưỡng tập trung ngắn ngày tại địa phương kết hợp giải đáp tình huống thực tế");
    }

    // 5. Khó khăn ngoài đào tạo từ B5 (Mục 10)
    let institutionalText = "";
    if (!protection && b5?.rows && Array.isArray(b5.rows)) {
      const nonTrainingDiffs = b5.rows
        .filter((r: any) => r.category === "NGOAI_DAO_TAO" && (r.count || 0) > 0)
        .sort((a: any, b: any) => (b.count || 0) - (a.count || 0));
      if (nonTrainingDiffs.length > 0) {
        institutionalText = nonTrainingDiffs
          .slice(0, 5)
          .map(
            (d: any) =>
              `- ${d.difficultyLabel || d.difficultyTitle} (mảng ${d.workgroupTitle}): ghi nhận ${d.count} lượt cán bộ phản ánh vướng mắc.`
          )
          .join("\n");
      } else {
        institutionalText =
          "Đề nghị UBND và Sở Tài chính địa phương tiếp tục rà soát, chuẩn hóa quy trình phối hợp nội bộ và công cụ phần mềm kế toán ngân sách - tài sản cấp xã.";
      }
    }

    // 6. Nhóm chưa có dịp thực hiện từ r.assignedNotYet.count (Mục 8)
    let noChanceSummary = "";
    if (!protection && b2?.rows && Array.isArray(b2.rows)) {
      const noChanceCount = b2.rows.reduce(
        (acc: number, r: any) => acc + (r.assignedNotYet?.count ?? r.assignedNotYetCount ?? 0),
        0
      );
      noChanceSummary = `Ghi nhận tổng cộng ${noChanceCount} lượt phân công nhiệm vụ ở trạng thái "Được giao nhưng chưa có dịp thực hiện thực tế". Trường đề xuất bố trí chuyên đề định hướng quy trình chuẩn (orientation module) kèm bài tập mẫu hồ sơ trước khi cán bộ phát sinh nghiệp vụ thực tế.`;
    }

    const todayStr = new Date().toLocaleDateString("vi-VN");

    return {
      provinceCode: options.provinceCode,
      provinceName: options.provinceName,
      campaignCode: options.campaignCode || "Chưa ghi nhận mã đợt",
      schemaVersion: tablesData.schemaVersion,
      title: `Đề xuất chương trình bồi dưỡng nâng cao năng lực quản lý tài chính, tài sản công cấp xã tại ${options.provinceName}`,
      proposalDate: new Date().toISOString(),
      status: "DRAFT",

      item1_meta: {
        provinceName: options.provinceName,
        proposalDate: todayStr,
        schemaVersion: tablesData.schemaVersion,
      },
      item2_dataBasis: {
        totalRespondents: protection && [protection.sample.valid, protection.sample.excluded].includes(HIDDEN) ? null : totalRespondents,
        totalCommunes: protection?.sample.communes === HIDDEN ? null : totalCommunes,
        validCount: protection?.sample.valid === HIDDEN ? null : validCount,
        excludedCount: protection?.sample.excluded === HIDDEN ? null : excludedCount,
        outOfScopeCount: protection?.sample.outOfScope === HIDDEN ? null : outOfScopeCount,
        capturedAt: tablesData.generatedAt,
      },
      item3_proposedTopics: topProposedTopics,
      item4_selectionReasons: protection ? "Đối chiếu B3 và B4 trong báo cáo đã bảo vệ trước khi chọn chuyên đề."
        : `Căn cứ tỷ lệ cán bộ có khoảng thiếu hụt theo tự đánh giá tại Bảng B3 kết hợp với ${eligibleCount} phiếu đủ điều kiện phân tích chuyên sâu (${validCount} phiếu hợp lệ trên ${totalCommunes} xã, phường), các chuyên đề nêu trên có số lượt đăng ký nhu cầu bồi dưỡng cấp thiết trong 06 tháng và 12 tháng cao nhất tại ${options.provinceName}.`,
      item5_capacityGapAnalysis: protection ? "Tra cứu chỉ số đã bảo vệ tại B3." : gapSummaryText,
      item6_suggestedFormats: suggestedFormats,
      item7_timingAndDuration:
        "Dự kiến phối hợp tổ chức thành các đợt trong Quý II và Quý III năm 2026 (mỗi chuyên đề từ 02 đến 03 ngày), bố trí linh hoạt tránh thời điểm lập dự toán và quyết toán ngân sách cuối năm của cơ sở.",
      item8_noChanceModule: noChanceSummary,
      item9_smallGroupStrategy:
        "Đối với các chuyên đề chuyên sâu có dưới 05 cán bộ đăng ký trên phạm vi một địa phương, Trường tổ chức ghép lớp trực tuyến liên tỉnh hoặc cung cấp học liệu điện tử hướng dẫn nghiệp vụ nhằm bảo đảm hiệu quả kinh tế và tuân thủ quy tắc bảo mật thống kê nhóm nhỏ (< 05 người).",
      item10_institutionalRecommendations: institutionalText,
      item11_legalDisclaimer:
        "Các số liệu nêu trên phản ánh kết quả tự đánh giá nhu cầu bồi dưỡng của cán bộ tại thời điểm khảo sát (chưa qua kiểm tra, sát hạch độc lập), chỉ sử dụng làm căn cứ xây dựng kế hoạch đào tạo, bồi dưỡng; tuyệt đối không sử dụng để đánh giá, xếp loại thi đua cá nhân hay xếp hạng các địa phương.",
      item12_approval: {
        createdByName: options.createdByName,
        createdByTitle: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
      },
    };
  }

  /**
   * Xuất Công văn Đề xuất Đào tạo ra file Microsoft Word (.docx) chuẩn OpenXML A4
   */
  static generateDocxBuffer(proposal: Partial<ITrainingProposal>, publicPlan = false, draft = false): Buffer {
    const provName = proposal.provinceName || "Địa phương";
    const docDate = proposal.proposalDate ? new Date(proposal.proposalDate) : new Date();
    const day = String(docDate.getDate()).padStart(2, "0");
    const month = String(docDate.getMonth() + 1).padStart(2, "0");
    const year = docDate.getFullYear();
    const schemaVer = proposal.schemaVersion || "3.3";

    const basis = proposal.item2_dataBasis;
    const validCount = formatProposalCount(basis?.validCount);
    const outOfScope = formatProposalCount(basis?.outOfScopeCount);
    const eligible = formatProposalCount(eligibleProposalCount(basis?.validCount, basis?.outOfScopeCount));
    const totalCommunes = formatProposalCount(basis?.totalCommunes);
    const totalResp = formatProposalCount(basis?.totalRespondents);

    const pXml = (text: string, opts: { bold?: boolean; italic?: boolean; align?: "left" | "center" | "right" | "both"; indent?: boolean; spaceAfter?: number; size?: number } = {}) => {
      const jc = opts.align || "both";
      const ind = opts.indent ? `<w:ind w:firstLine="567"/>` : "";
      const after = opts.spaceAfter ?? 120;
      const sz = (opts.size ?? 13) * 2;
      const rPr = `${opts.bold ? "<w:b/>" : ""}${opts.italic ? "<w:i/>" : ""}<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`;
      return `<w:p><w:pPr><w:jc w:val="${jc}"/>${ind}<w:spacing w:after="${after}" w:line="312" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
    };

    const topics: any[] = Array.isArray(proposal.item3_proposedTopics) ? proposal.item3_proposedTopics : [];
    const topicRowsXml = topics
      .map((t, idx) => {
        const wgCode = `N${String(t.workgroupId || idx + 1).padStart(2, "0")}`;
        const cells = [
          String(idx + 1),
          `${wgCode}: ${t.workgroupTitle || ""}`,
          t.topicTitle || "",
          `${t.targetAudience || ""}${!publicPlan && t.reason ? " (" + t.reason + ")" : ""}`,
          t.suggestedDuration || "02 - 03 ngày",
        ];
        const widths = [600, 2200, 2900, 2300, 1360];
        return `<w:tr>${cells
          .map(
            (c, cIdx) =>
              `<w:tc><w:tcPr><w:tcW w:w="${widths[cIdx]}" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:jc w:val="${
                cIdx === 0 || cIdx === 4 ? "center" : "left"
              }"/><w:spacing w:after="60" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${
                cIdx === 2 ? "<w:b/>" : ""
              }<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${escapeXml(
                c
              )}</w:t></w:r></w:p></w:tc>`
          )
          .join("")}</w:tr>`;
      })
      .join("");

    const formatsList = (publicPlan ? planFormats(proposal.item6_suggestedFormats) : proposal.item6_suggestedFormats || [])
      .map((f: string) => pXml(`- Hình thức đề xuất: ${f}`, { indent: true, spaceAfter: 80 }))
      .join("");

    const instLines = String(proposal.item10_institutionalRecommendations || "")
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => pXml(line, { indent: true, spaceAfter: 80 }))
      .join("");

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${pXml("KIỂM TOÁN NHÀ NƯỚC — TRƯỜNG ĐÀO TẠO VÀ BỒI DƯỠNG NGHIỆP VỤ KIỂM TOÁN", { align: "center", bold: true, size: 11.5, spaceAfter: 40 })}
    ${pXml("ĐỀ XUẤT CHƯƠNG TRÌNH BỒI DƯỠNG NGHIỆP VỤ CẤP XÃ", { align: "center", bold: true, size: 14.5, spaceAfter: 40 })}
    ${proposal.title ? pXml(proposal.title, { align: "center", bold: true, size: 12 }) : ""}
    ${pXml(draft ? "BẢN DỰ THẢO — CHƯA DUYỆT" : `Đã duyệt: ${proposal.item12_approval?.approvedByName || ""}`, { align: "center", bold: true })}
    ${pXml(`Địa bàn áp dụng: ${provName}  •  Đợt: ${proposal.campaignCode || "Chưa ghi nhận mã đợt"}  •  Ngày lập: ${day}/${month}/${year}`, { align: "center", italic: true, size: 12, spaceAfter: 160 })}
    ${pXml(`Thực hiện Kế hoạch khảo sát đánh giá thực trạng và xác định nhu cầu bồi dưỡng năng lực quản lý tài chính - ngân sách, tài sản công đối với đội ngũ cán bộ, công chức cấp xã (Bộ phiếu chuẩn v${schemaVer}), tổng hợp từ 06 bảng dữ liệu (B1–B6) và Ma trận chuẩn năng lực theo từng vai trò công tác, Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán xây dựng bản Đề xuất chương trình bồi dưỡng tại ${provName} với các nội dung cụ thể như sau:`, { indent: true })}
    ${publicPlan ? pXml("Số liệu được tra cứu trong B1–B6 theo quyền được cấp.") : `
    ${pXml("I. CĂN CỨ SỐ LIỆU VÀ NHẬN ĐỊNH THỰC TRẠNG NĂNG LỰC", { bold: true, align: "left", spaceAfter: 100 })}
    ${pXml(`1. Quy mô và cơ cấu mẫu phân tích: Hệ thống đã tiếp nhận phản hồi từ ${totalCommunes} xã, phường trên địa bàn ${provName} với tổng số ${totalResp} lượt phiếu thu thập; sau quy trình rà soát làm sạch dữ liệu, có ${validCount} phiếu hợp lệ (trong đó ${eligible} phiếu đủ điều kiện phân tích chuyên sâu tại các Bảng B2–B6 và ${outOfScope} phiếu ngoài phạm vi kết thúc sớm).`, { indent: true })}
    ${pXml(`2. Nhận diện khoảng thiếu hụt năng lực (Bảng B3): ${proposal.item5_capacityGapAnalysis || ""}`, { indent: true })}
    ${pXml(`3. Căn cứ ưu tiên lựa chọn chuyên đề: ${proposal.item4_selectionReasons || ""}`, { indent: true })}`}
    ${pXml("II. DANH MỤC CHUYÊN ĐỀ VÀ PHƯƠNG THỨC TỔ CHỨC ĐỀ XUẤT", { bold: true, align: "left", spaceAfter: 100 })}
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:insideH w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:insideV w:val="single" w:sz="6" w:space="0" w:color="334155"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        ${["TT", "Nhóm nghiệp vụ", "Tên chuyên đề bồi dưỡng đề xuất", publicPlan ? "Đối tượng" : "Đối tượng & Căn cứ", "Thời lượng"]
          .map(
            (h, idx) =>
              `<w:tc><w:tcPr><w:tcW w:w="${[600, 2200, 2900, 2300, 1360][idx]}" w:type="dxa"/></w:tcPr>${pXml(h, {
                bold: true,
                align: "center",
                size: 12,
                spaceAfter: 60,
              })}</w:tc>`
          )
          .join("")}
      </w:tr>
      ${topicRowsXml}
    </w:tbl>
    ${formatsList}
    ${pXml(`- Thời gian và thời lượng dự kiến: ${proposal.item7_timingAndDuration || ""}`, { indent: true })}
    ${publicPlan ? "" : `${pXml(`- Phương án đối với nhóm chưa có dịp thực hiện: ${proposal.item8_noChanceModule || ""}`, { indent: true })}
    ${pXml(`- Phương án xử lý nhóm nhỏ (< 05 người): ${proposal.item9_smallGroupStrategy || ""}`, { indent: true })}
    ${pXml("III. KIẾN NGHỊ PHỐI HỢP NGOÀI ĐÀO TẠO VÀ LƯU Ý SỬ DỤNG SỐ LIỆU", { bold: true, align: "left", spaceAfter: 100 })}
    ${instLines}`}
    ${pXml(`Lưu ý giới hạn sử dụng số liệu: ${proposal.item11_legalDisclaimer || ""}`, { indent: true, italic: true })}
    ${pXml(`Đơn vị xây dựng đề xuất: ${proposal.item12_approval?.createdByName || "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán"} — Ngày ${day}/${month}/${year}.`, { align: "right", italic: true, size: 12, spaceAfter: 40 })}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const zip = new AdmZip();
    zip.addFile("[Content_Types].xml", Buffer.from(contentTypesXml, "utf-8"));
    zip.addFile("_rels/.rels", Buffer.from(relsXml, "utf-8"));
    zip.addFile("word/document.xml", Buffer.from(documentXml, "utf-8"));
    return zip.toBuffer();
  }

  static async createProposal(data: any): Promise<ITrainingProposal> {
    await connectToDatabase();
    return await TrainingProposal.create(data);
  }

  static async updateProposal(id: string, data: Partial<ProposalWrite>): Promise<ITrainingProposal> {
    await connectToDatabase();
    const updated = await TrainingProposal.findByIdAndUpdate(id, {
      $set: { ...data, status: "DRAFT" },
      $unset: {
        "item12_approval.approvedByName": 1, "item12_approval.approvedAt": 1,
        "item12_approval.approvedByTitle": 1, "item12_approval.approvedByRole": 1, "item12_approval.approvedByUserId": 1,
      },
    }, { returnDocument: "after", runValidators: true });
    if (!updated) {
      throw new Error("Không tìm thấy đề xuất đào tạo.");
    }
    return updated;
  }

  static async getProposals(filter: { provinceCode?: string; provinceCodes?: string[]; status?: string; published?: boolean } = {}) {
    await connectToDatabase();
    const query: Record<string, any> = {};
    if (filter.provinceCodes && filter.provinceCodes.length > 0) {
      query.provinceCode = { $in: filter.provinceCodes };
    } else if (filter.provinceCode && filter.provinceCode !== "ALL") {
      query.provinceCode = filter.provinceCode;
    }
    if (filter.status && filter.status !== "ALL") {
      query.status = filter.status;
    }

    return await TrainingProposal.find(filter.published ? { ...query, ...publishedProposalFilter } : query).sort({ updatedAt: -1 }).lean();
  }

  static async getProposalById(id: string) {
    await connectToDatabase();
    return await TrainingProposal.findById(id).lean();
  }

  static async approveProposal(id: string, approverName: string, actor?: {
    userId: string; role: "TECHNICAL_ADMIN" | "SCHOOL_VIEWER"; expectedUpdatedAt?: Date;
  }): Promise<ITrainingProposal> {
    await connectToDatabase();
    const approvedAt = new Date();
    const proposal = await TrainingProposal.findOneAndUpdate({
      _id: id,
      ...(actor?.expectedUpdatedAt && { updatedAt: actor.expectedUpdatedAt }),
      $or: [
        { status: { $in: ["DRAFT", "SUBMITTED"] } },
        { status: { $in: ["APPROVED", "PUBLISHED"] }, "item12_approval.approvedAt": null },
      ],
    }, {
      $set: {
        status: "APPROVED",
        "item12_approval.approvedByName": approverName,
        "item12_approval.approvedAt": approvedAt,
        ...(actor && {
          "item12_approval.approvedByUserId": actor.userId,
          "item12_approval.approvedByRole": actor.role,
          "item12_approval.approvedByTitle": actor.role === "SCHOOL_VIEWER" ? "Trường" : "Cục CNTT",
        }),
      },
      $push: { approvalHistory: { name: approverName, userId: actor?.userId, role: actor?.role, approvedAt } },
    }, { returnDocument: "after", runValidators: true });
    if (!proposal) {
      throw new Error("Không tìm thấy đề xuất đào tạo.");
    }

    return proposal;
  }

  static async deleteProposal(id: string): Promise<void> {
    await connectToDatabase();
    await TrainingProposal.findByIdAndDelete(id);
  }
}
