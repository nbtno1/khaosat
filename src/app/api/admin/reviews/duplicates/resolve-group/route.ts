import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";

export async function POST(request: NextRequest) {
  const access = await authorizeAdmin(request, "duplicates", "POST");
  if (!access.ok) return access.response;
  return NextResponse.json({
    success: false,
    error: { message: "Mở nhóm nghi trùng và chốt từng phiếu để ghi đúng căn cứ và lịch sử." },
  }, { status: 410 });
}
