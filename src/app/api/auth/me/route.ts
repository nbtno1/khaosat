import {NextRequest,NextResponse} from "next/server";
import {validateSession} from "@/lib/admin-access";
import {ROLE_LABELS} from "@/lib/auth";
export async function GET(request:NextRequest){
 const access=await validateSession(request);if(!access.ok)return access.response;
 const s=access.session;return NextResponse.json({success:true,user:{id:s.userId,username:s.username,fullName:s.fullName,email:s.email,role:s.role,roleLabel:ROLE_LABELS[s.role],organization:s.organization,assignedProvinceCodes:s.assignedProvinceCodes,canViewAuditLogs:s.role==="TECHNICAL_ADMIN"}},{headers:{"Cache-Control":"no-store"}});
}
