import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import AdmZip from "adm-zip";
import QRCode from "qrcode";
import {SurveyLink} from "@/models/SurveyLink";
import { logActionFromRequest } from "@/lib/audit-logger";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "campaigns", "GET");
  if (!access.ok) return access.response;

  try {
    const links = await SurveyLink.find({status:"ACTIVE"}).sort({provinceCode:1}).lean();
    const provinces=links.map(l=>({code:l.provinceCode,name:l.provinceName,token:l.token}));
    const host = request.headers.get("host") || "localhost:3000";
    const protocol = request.headers.get("x-forwarded-proto") || "http";
    const baseUrl = `${protocol}://${host}`;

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

      const filename = `QR_KhaoSat_${prov.code}_${safeProvName}.png`;
      zip.addFile(filename, qrBuffer);
    }

    // Thêm file README.txt giải thích cách sử dụng
    const readmeContent = `TRƯỜNG ĐÀO TẠO VÀ BỒI DƯỠNG NGHIỆP VỤ KIỂM TOÁN - KIỂM TOÁN NHÀ NƯỚC
BỘ MÃ QR ĐANG HOẠT ĐỘNG KHẢO SÁT NĂNG LỰC QUẢN LÝ TÀI CHÍNH CẤP XÃ NĂM 2026
-------------------------------------------------------------------------------
Bộ tệp này gồm các mã QR đang hoạt động định dạng hình ảnh PNG độ phân giải cao (512x512)
tương ứng với các địa phương, thành phố trực thuộc Trung ương trong đợt khảo sát.

Hướng dẫn sử dụng:
1. Mỗi tỉnh/thành phố sử dụng duy nhất một mã QR được gán theo mã tỉnh của mình.
2. Mã QR có thể in vào công văn hướng dẫn gửi Ủy ban nhân dân cấp xã,
   hoặc trình chiếu tại các hội nghị triển khai để cán bộ quét bằng điện thoại.
3. Không gửi chéo mã QR của tỉnh này cho tỉnh khác để tránh sai lệch địa bàn.
-------------------------------------------------------------------------------
Ngày tạo: ${new Date().toLocaleDateString("vi-VN")}
Nguồn: đường dẫn đang hoạt động trong database; môi trường demo dùng dữ liệu minh họa.
`;
    zip.addFile("HUONG_DAN_SU_DUNG.txt", Buffer.from(readmeContent, "utf-8"));

    const zipBuffer = zip.toBuffer();
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const zipFilename = `Bo_Ma_QR_KhaoSat_KTNN_${timestamp}.zip`;

    // Ghi log tải mã QR ZIP
    await logActionFromRequest(request, {
      action: "DOWNLOAD_QR_ZIP",
      module: "CAMPAIGN",
      description: "Tải trọn bộ các mã QR đang hoạt động khảo sát định dạng ZIP độ phân giải cao (512x512)",
      targetResource: "Campaign QR Codes",
      details: { totalProvinces: provinces.length, filesizeBytes: zipBuffer.length },
      status: "SUCCESS",
    });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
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
