import {logActionFromRequest} from "@/lib/audit-logger";
import {NextRequest,NextResponse} from "next/server";
import {isSameRequestOrigin} from "@/lib/request-origin";
import {Types} from "mongoose";
import {connectToDatabase} from "@/lib/db";
import {getSessionFromRequest,type SessionPayload} from "@/lib/auth";
import {User} from "@/models/User";
import {canAccessAdmin,type AdminResource} from "@/lib/admin-policy";
export type AccessResult={ok:true;session:SessionPayload}|{ok:false;response:NextResponse};
const reject=(status:number,error:string):AccessResult=>({ok:false,response:NextResponse.json({success:false,error},{status,headers:{"Cache-Control":"no-store"}})});
export async function validateSession(request:NextRequest):Promise<AccessResult>{
 const session=getSessionFromRequest(request);if(!session||!Types.ObjectId.isValid(session.userId))return reject(401,"Vui lòng đăng nhập để tiếp tục.");
 try{await connectToDatabase();const user=await User.findById(session.userId).select("username fullName email role organization assignedProvinceCodes isActive sessionVersion").lean();
 if(!user||!user.isActive||(user.sessionVersion??0)!==(session.sessionVersion??0)||user.role!==session.role||JSON.stringify([...user.assignedProvinceCodes].sort())!==JSON.stringify([...session.assignedProvinceCodes].sort()))return reject(401,"Phiên làm việc đã bị thu hồi. Vui lòng đăng nhập lại.");
 return {ok:true,session:{...session,username:user.username,fullName:user.fullName,email:user.email,organization:user.organization}};
 }catch{return reject(503,"Chưa kết nối được dữ liệu tài khoản. Vui lòng thử lại.");}
}
export async function authorizeAdmin(request:NextRequest,resource:AdminResource,method=request.method):Promise<AccessResult>{
 const result=await validateSession(request);if(!result.ok)return result;
 if(!canAccessAdmin(result.session.role,resource,method)){if(resource==="logs")await logActionFromRequest(request,{action:"UNAUTHORIZED_LOG_ACCESS",module:"AUTH",description:"Truy cập nhật ký ngoài quyền được cấp",targetResource:"AuditLog",status:"WARNING"});return reject(403,"Tài khoản không có quyền thực hiện thao tác này.");}
 if(method!=="GET"){const origin=request.headers.get("origin");if(origin&&!isSameRequestOrigin(origin,request.headers.get("x-forwarded-host")||request.headers.get("host"),request.nextUrl.protocol,request.headers.get("x-forwarded-proto")))return reject(403,"Nguồn yêu cầu không hợp lệ.");}
 return result;
}
