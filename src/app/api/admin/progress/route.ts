import {NextRequest,NextResponse} from "next/server";
import {authorizeAdmin} from "@/lib/admin-access";
import {reportScope} from "@/lib/report-scope";
import {ProgressMonitoringService} from "@/services/progress-monitoring.service";
import {publishProgress} from "@/services/admin-report.service";
export async function GET(request:NextRequest){
 const access=await authorizeAdmin(request,"progress","GET");if(!access.ok)return access.response;
 let scope;try{scope=await reportScope(request,access.session);}catch(error){return NextResponse.json({success:false,error:error instanceof Error?error.message:"Bộ lọc không hợp lệ"},{status:403});}
 try{const summary=await ProgressMonitoringService.getSummary(scope.filter.provinceCode);
 return NextResponse.json({success:true,data:access.session.role==="TECHNICAL_ADMIN"?summary:publishProgress(summary,scope.label)},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({success:false,error:"Chưa tải được tiến độ từ cơ sở dữ liệu."},{status:503});}
}
