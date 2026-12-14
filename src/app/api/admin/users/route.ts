import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { UserAdminService } from "@/services/user-admin.service";
import { CreateUserSchema } from "@/lib/validations/user-admin.schema";
import { UserFilters } from "@/lib/validations/user-admin.schema";
import { logActionFromRequest } from "@/lib/audit-logger";
import { Province } from "@/models/Province";

export async function GET(req: NextRequest) {
  const access = await authorizeAdmin(req, "users", "GET");
  if (!access.ok) return access.response;

  try {
    const filters = UserFilters.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!filters.success) return NextResponse.json({ success: false, error: "Bộ lọc không hợp lệ." }, { status: 400 });
    const [result, stats] = await Promise.all([
      UserAdminService.getUsers(filters.data),
      UserAdminService.getUserStats(),
    ]);

    return NextResponse.json({
      success: true,
      data: result.users,
      pagination: result.pagination,
      stats,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: "Lỗi khi lấy danh sách người dùng." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const access = await authorizeAdmin(req, "users", "POST");
  if (!access.ok) return access.response;

  try {
    const session = access.session;

    const body = await req.json().catch(() => null);
    const parsed = CreateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Dữ liệu không hợp lệ", details: parsed.error.format() },
        { status: 400 }
      );
    }

    if (session.role === "SCHOOL_VIEWER") {
      if (parsed.data.role !== "LOCAL_COORDINATOR") {
        return NextResponse.json(
          {
            success: false,
            error: "Tài khoản Trường chỉ được phép tạo tài khoản Đầu mối Địa phương (Đơn vị).",
          },
          { status: 403 }
        );
      }
      if (!parsed.data.assignedProvinceCodes || parsed.data.assignedProvinceCodes.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: "Vui lòng chọn ít nhất 1 tỉnh/thành phố phụ trách cho tài khoản Đơn vị.",
          },
          { status: 400 }
        );
      }
      if (!parsed.data.assignedProvinceCodes.every(code => session.assignedProvinceCodes.includes(code))) {
        return NextResponse.json({ success: false, error: "Địa bàn nằm ngoài phạm vi tạo tài khoản được cấp cho Trường." }, { status: 403 });
      }
    }
    const provinceCodes = [...new Set(parsed.data.assignedProvinceCodes)];
    if (provinceCodes.length && await Province.countDocuments({
      provinceCode: { $in: provinceCodes }, isActive: true,
    }) !== provinceCodes.length) {
      return NextResponse.json({ success: false, error: "Tỉnh/thành được chọn không tồn tại hoặc đã ngừng hoạt động." }, { status: 400 });
    }

    const newUser = await UserAdminService.createUser({ ...parsed.data, assignedProvinceCodes: provinceCodes });
    const createdId = String(newUser._id);

    await logActionFromRequest(req, {
      action: "USER_CREATE",
      module: "USER_ADMIN",
      description: `Tạo tài khoản người dùng mới: ${newUser.username} (${newUser.fullName})`,
      targetResource: "User",
      targetId: createdId,
      details: {
        username: newUser.username,
        role: newUser.role,
        organization: newUser.organization,
        emailStatus: newUser.emailDeliveryStatus,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: newUser.isActive ? "Đã tạo tài khoản. Thư kích hoạt đã được xếp hàng gửi." : "Đã tạo tài khoản đang khóa.",
        data: newUser,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error && error.message.includes("đã") ? "Tên đăng nhập hoặc email đã được sử dụng." : "Lỗi khi tạo người dùng." },
      { status: 400 }
    );
  }
}
