import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { connectToDatabase } from "@/lib/db";
import { SurveyLink } from "@/models/SurveyLink";
import { logActionFromRequest } from "@/lib/audit-logger";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const access = await authorizeAdmin(req, "campaigns", "PATCH");
  if (!access.ok) return access.response;

  try {
    const { token } = await context.params;
    const body = await req.json();

    const openFrom = body?.openFrom ? new Date(body.openFrom) : null;
    const openUntil = body?.openUntil ? new Date(body.openUntil) : null;

    if (openFrom && Number.isNaN(openFrom.getTime())) {
      return NextResponse.json({ success: false, error: "Thời gian mở không hợp lệ." }, { status: 400 });
    }
    if (openUntil && Number.isNaN(openUntil.getTime())) {
      return NextResponse.json({ success: false, error: "Thời gian đóng không hợp lệ." }, { status: 400 });
    }
    if (openFrom && openUntil && openUntil.getTime() <= openFrom.getTime()) {
      return NextResponse.json(
        { success: false, error: "Thời gian đóng phải sau thời gian mở." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const updated = await SurveyLink.findOneAndUpdate(
      { token },
      { $set: { openFrom, openUntil } },
      { new: true }
    );
    if (!updated) {
      return NextResponse.json({ success: false, error: "Không tìm thấy liên kết." }, { status: 404 });
    }

    await logActionFromRequest(req, {
      action: "UPDATE_LINK_SCHEDULE",
      module: "CAMPAIGNS",
      description: `Cập nhật lịch mở/đóng liên kết ${updated.provinceName}`,
      targetResource: token,
    });

    return NextResponse.json({
      success: true,
      data: {
        token: updated.token,
        openFrom: updated.openFrom,
        openUntil: updated.openUntil,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Không cập nhật được lịch mở liên kết." },
      { status: 500 }
    );
  }
}
