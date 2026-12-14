import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin } from "@/lib/admin-access";
import { Commune } from "@/models/Commune";
import { Province } from "@/models/Province";
import { filterActiveSurveyAgencies } from "@/lib/survey-part1-catalog";
import type { SurveyLinkMeta } from "@/hooks/useSurveyFormState";
import { loadSurveyConfiguration } from "@/services/public-survey-data.service";

const params = z.object({ version: z.string().regex(/^\d+(\.\d+){1,3}$/), provinceCode: z.string().regex(/^\d{2}$/) });

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "questions");
  if (!access.ok) return access.response;
  const query = params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ success: false, error: "Chọn phiên bản và địa bàn hợp lệ." }, { status: 400 });
  const { version, provinceCode } = query.data;
  try {
    const [schemaData, province, communes] = await Promise.all([
      loadSurveyConfiguration(version, true),
      Province.findOne({ provinceCode, isActive: true }).lean(),
      Commune.find({ provinceCode, isActive: true }).sort({ communeCode: 1 }).lean(),
    ]);
    if (!schemaData || !province) {
      return NextResponse.json({ success: false, error: "Chưa có phiên bản hoặc địa bàn để xem thử." }, { status: 404 });
    }
    const linkMeta: SurveyLinkMeta = {
      token: "", linkId: "", campaignId: "", campaignCode: "", campaignTitle: "Xem thử bộ phiếu", schemaVersion: version,
      provinceCode, provinceName: province.fullName || province.name,
      communes: communes.map(c => ({ code: c.communeCode, name: c.name, districtName: c.districtName || c.type })),
      part1Agencies: filterActiveSurveyAgencies(null), isPilot: false, status: "ACTIVE",
    };
    return NextResponse.json({ success: true, data: { linkMeta, schemaData } }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được bản xem thử." }, { status: 503 });
  }
}
