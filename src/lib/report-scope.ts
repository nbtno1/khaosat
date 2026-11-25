import {z} from "zod";
import {NextRequest} from "next/server";
import type {SessionPayload} from "@/lib/auth";
import {resolveProvinceScope} from "@/lib/admin-policy";
import {Province} from "@/models/Province";
import {connectToDatabase} from "@/lib/db";
const querySchema=z.object({provinceCode:z.string().regex(/^\d{2}$/).optional(),campaignId:z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),agencyCode:z.string().max(50).optional()});
export async function reportScope(request:NextRequest,session:SessionPayload){
 const p=request.nextUrl.searchParams;
 const q=querySchema.parse({provinceCode:p.get("provinceCode")||undefined,campaignId:p.get("campaignId")||undefined,agencyCode:p.get("agencyCode")||undefined});
 const provinceCode=resolveProvinceScope(session.role,session.assignedProvinceCodes,q.provinceCode);
 await connectToDatabase();
 const province=provinceCode?await Province.findOne({provinceCode,isActive:true}).lean():null;
 if(provinceCode&&!province)throw new Error("Địa bàn không tồn tại hoặc đã ngừng hoạt động.");
 if(session.role!=="TECHNICAL_ADMIN"&&q.agencyCode)throw new Error("Nhóm chỉ xem chưa được cấp bộ lọc cơ quan.");
 return {filter:{campaignId:q.campaignId,provinceCode,agencyCode:q.agencyCode},label:province?.fullName||"Toàn hệ thống"};
}
