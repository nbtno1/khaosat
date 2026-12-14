import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { UserAdminService } from "@/services/user-admin.service";
import { logActionFromRequest } from "@/lib/audit-logger";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await authorizeAdmin(req, "users", "PATCH");
  if (!access.ok) return access.response;

  try {
    const session = access.session;

    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ success: false, error: "Mã tài khoản không hợp lệ." }, { status: 400 });

    const newStatus = await UserAdminService.toggleUserStatus(id, session.userId);

    await logActionFromRequest(req, {
      action: newStatus ? "USER_UNLOCK" : "USER_LOCK",
      module: "USER_ADMIN",
      description: `${newStatus ? "Mở khóa" : "Khóa tạm thời"} tài khoản ID: ${id}`,
      targetResource: "User",
      targetId: id,
      details: { isActive: newStatus },
    });

    return NextResponse.json({
      success: true,
      message: newStatus ? "Mở khóa tài khoản thành công" : "Đã khóa tài khoản",
      data: { isActive: newStatus },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Lỗi khi đổi trạng thái tài khoản." },
      { status: 400 }
    );
  }
}
