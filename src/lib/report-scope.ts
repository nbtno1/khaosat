import {z} from "zod";
import {NextRequest} from "next/server";
import type {SessionPayload} from "@/lib/auth";
import {resolveProvinceScope} from "@/lib/admin-policy";
import {Province} from "@/models/Province";
import {connectToDatabase} from "@/lib/db";
import {Campaign} from "@/models/Campaign";
const querySchema=z.object({provinceCode:z.string().regex(/^\d{2}$/).optional(),campaignId:z.string().regex(/^[a-fA-F0-9]{24}$/).optional(),agencyCode:z.string().max(50).optional()});
export async function reportScope(request:NextRequest,session:SessionPayload){
 const p=request.nextUrl.searchParams;
 const provinceParam=p.get("provinceCode");
 const q=querySchema.parse({provinceCode:provinceParam==="ALL"?undefined:provinceParam||undefined,campaignId:p.get("campaignId")||undefined,agencyCode:p.get("agencyCode")||undefined});
 const provinceCode=resolveProvinceScope(session.role,session.assignedProvinceCodes,q.provinceCode);
 await connectToDatabase();
 const province=provinceCode?await Province.findOne({provinceCode,isActive:true}).lean():null;
 if(provinceCode&&!province)throw new Error("Địa bàn không tồn tại hoặc đã ngừng hoạt động.");
 if(session.role!=="TECHNICAL_ADMIN"&&q.agencyCode)throw new Error("Nhóm chỉ xem chưa được cấp bộ lọc cơ quan.");
 const campaign = q.campaignId ? await Campaign.findById(q.campaignId).select("status title schemaVersion").lean() : null;
 const technical = session.role === "TECHNICAL_ADMIN";
 if (q.campaignId && (!campaign || (!technical && !["OPEN", "CLOSED"].includes(campaign.status)))) {
   throw new Error("Đợt khảo sát nằm ngoài phạm vi công bố.");
 }
 const campaignIds = !technical && !q.campaignId
   ? (await Campaign.find({status:{$in:["OPEN","CLOSED"]}}).select("_id").lean()).map(item => String(item._id))
   : undefined;
 return {
   filter:{campaignId:q.campaignId,campaignIds,provinceCode,agencyCode:q.agencyCode,schemaVersion:campaign?.schemaVersion},
   label:province?.fullName||"Toàn hệ thống",
   campaignTitle:campaign?.title,
 };
}
