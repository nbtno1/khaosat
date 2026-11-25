import { z } from "zod";
import { Types } from "mongoose";
import { Campaign } from "@/models/Campaign";
import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { SurveyResponse } from "@/models/SurveyResponse";
import { ExcelExportService } from "@/services/excel-export.service";
import { logActionFromRequest } from "@/lib/audit-logger";

export async function GET(req: NextRequest) {
  const access = await authorizeAdmin(req, "export", "GET");
  if (!access.ok) return access.response;

  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }

    // Kiểm tra phân quyền: Đầu mối địa phương tuyệt đối cấm truy cập dữ liệu gốc (Spec 05 UC-15 & BR-16)
    if (
      session.role !== "TECHNICAL_ADMIN" &&
      session.role !== "SYSTEM_ADMIN" &&
      session.role !== "CONTENT_ADMIN" &&
      session.role !== "REVIEWER"
    ) {
      // Ghi log cảnh báo an ninh truy cập trái phép
      await logActionFromRequest(req, {
        action: "UNAUTHORIZED_RAW_DATA_ACCESS",
        module: "ANALYTICS",
        description: `Tài khoản ${session.username} cố ý truy cập tệp dữ liệu gốc (Raw Data) không có thẩm quyền.`,
        status: "WARNING",
      });

      return NextResponse.json(
        {
          success: false,
          error: "Bạn không có quyền truy cập hoặc trích xuất tệp Dữ liệu gốc (Raw Data).",
        },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const { searchParams } = new URL(req.url);
    const provinceCode = searchParams.get("provinceCode");
    const campaignId = z.string().regex(/^[a-f\d]{24}$/i).optional().safeParse(searchParams.get("campaignId") || undefined);
    if (!campaignId.success) return NextResponse.json({ success: false, error: "Mã đợt khảo sát không hợp lệ." }, { status: 400 });
    const campaign = campaignId.data ? await Campaign.findById(campaignId.data).select("title").lean() : null;
    if (campaignId.data && !campaign) return NextResponse.json({ success: false, error: "Không tìm thấy đợt khảo sát." }, { status: 404 });

    const query: { campaignId?: Types.ObjectId; "part1.provinceCode"?: string } = {};
    if (campaignId.data) query.campaignId = new Types.ObjectId(campaignId.data);
    if (provinceCode && provinceCode !== "ALL") {
      query["part1.provinceCode"] = provinceCode;
    }

    const responses = await SurveyResponse.find(query)
      .sort({ createdAt: -1 })
      .lean();

    const buffer = await ExcelExportService.generateRawDataWorkbookBuffer(responses, {
      provinceName: provinceCode && provinceCode !== "ALL" ? `Tỉnh mã ${provinceCode}` : "Toàn quốc",
      campaignTitle: campaign?.title ?? "Các đợt khảo sát",
    });

    // Ghi log kiểm toán thao tác xuất dữ liệu thô
    await logActionFromRequest(req, {
      action: "EXPORT_RAW_DATA",
      module: "ANALYTICS",
      description: `Xuất tệp dữ liệu gốc (Raw Data) gồm ${responses.length} phiếu (${provinceCode || "Toàn quốc"})`,
      targetResource: "SurveyResponse",
      details: {
        totalRecords: responses.length,
        provinceCode: provinceCode || "ALL",
      },
    });

    const filename = `${process.env.NEXT_PUBLIC_DEMO_MODE==="true"?"DEMO_":""}Du_Lieu_Goc_Khao_Sat_${provinceCode || "ToanQuoc"}_${new Date().toISOString().split("T")[0]}.xlsx`;

    return new NextResponse(buffer as any, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi xuất tệp dữ liệu gốc." },
      { status: 500 }
    );
  }
}
