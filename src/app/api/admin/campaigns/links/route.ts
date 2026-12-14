import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { CampaignLinkService } from "@/services/campaign-link.service";
import { resolvePublicOrigin } from "@/lib/request-origin";

export async function GET(req: NextRequest) {
  const access = await authorizeAdmin(req, "campaigns", "GET");
  if (!access.ok) return access.response;

  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }

    const baseUrl = resolvePublicOrigin(req);

    const { items, stats } = await CampaignLinkService.getLinksOverview(baseUrl);

    return NextResponse.json({
      success: true,
      data: items,
      stats,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi nạp danh sách liên kết." },
      { status: 500 }
    );
  }
}
