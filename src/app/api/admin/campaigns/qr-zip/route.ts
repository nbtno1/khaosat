import { Campaign } from "@/models/Campaign";
import { checkSurveyWindow } from "@/lib/survey-window";
import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import AdmZip from "adm-zip";
import QRCode from "qrcode";
import {SurveyLink} from "@/models/SurveyLink";
import { logActionFromRequest } from "@/lib/audit-logger";
import { resolvePublicOrigin } from "@/lib/request-origin";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "campaigns", "GET");
  if (!access.ok) return access.response;

  try {
    const query = request.nextUrl.searchParams;
    const code = query.get("campaign");
    const codes = [...new Set((query.get("provinces")||"").split(","))];
    const prep = query.get("mode")==="prepare";
    const invalid = () => NextResponse.json({success:false,error:"Chọn đúng đợt, địa bàn và trạng thái QR."},{status:400});
    if (!code || !/^[a-zA-Z0-9_-]{1,64}$/.test(code) || codes.some(c=>!/^\d{2}$/.test(c))) return invalid();
    const campaign = await Campaign.findOne({code,status:{$ne:"ARCHIVED"}}).lean();
    if (!campaign) return invalid();
    const links = await SurveyLink.find({campaignId:campaign._id,provinceCode:{$in:codes}}).sort({provinceCode:1}).lean();
    if (links.length!==codes.length || links.some(l=>l.status==="EXPIRED" || (!prep && !checkSurveyWindow(campaign,l).ok))) return invalid();
    const provinces=links.map(l=>({code:l.provinceCode,name:l.provinceName,token:l.token}));
    const baseUrl = resolvePublicOrigin(request);

    const zip = new AdmZip();

    // Sinh mã QR PNG độ nét cao cho từng tỉnh
    for (const prov of provinces) {
      const token = prov.token;
      const surveyUrl = `${baseUrl}/khao-sat/${token}`;

      // Sinh buffer ảnh PNG
      const qrBuffer = await QRCode.toBuffer(surveyUrl, {
        type: "png",
        width: 512,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#0F172A",
          light: "#FFFFFF",
        },
      });

      // Đặt tên file tiếng Việt không dấu hoặc gạch dưới chuẩn
      const safeProvName = prov.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "d")
        .replace(/[^a-zA-Z0-9]/g, "_");

      const filename = `QR_${code}_${prov.code}_${safeProvName}.png`;
      zip.addFile(filename, qrBuffer);
    }

    // Thêm file README.txt giải thích cách sử dụng
    const readmeContent = [campaign.code,campaign.title,prep?"Chuẩn bị phát hành • Kiểm tra lịch trước khi gửi":"Đang có hiệu lực",...provinces.map(p=>p.name)].join("\n");
    zip.addFile("HUONG_DAN_SU_DUNG.txt", Buffer.from(readmeContent, "utf-8"));

    const zipBuffer = zip.toBuffer();
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const zipFilename = `QR_${code}_${prep?"prepare":"active"}_${timestamp}.zip`;

    // Ghi log tải mã QR ZIP
    await logActionFromRequest(request, {
      action: "DOWNLOAD_QR_ZIP",
      module: "CAMPAIGN",
      description: "Tải trọn bộ các mã QR đang hoạt động khảo sát định dạng ZIP độ phân giải cao (512x512)",
      targetResource: "Campaign QR Codes",
      details: {code,prep,totalProvinces: provinces.length, filesizeBytes: zipBuffer.length },
      status: "SUCCESS",
    });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Cache-Control":"no-store", "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipFilename}"`,
        "Content-Length": zipBuffer.length.toString(),
      },
    });
  } catch (error: any) {
    console.error("[CAMPAIGNS_QR_ZIP_ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Không thể tạo tệp nén mã QR", details: error?.message },
      { status: 500 }
    );
  }
}
