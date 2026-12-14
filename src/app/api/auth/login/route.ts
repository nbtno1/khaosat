import { throttle, clientKey } from "@/lib/rate-limit";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {connectToDatabase} from "@/lib/db";
import {User} from "@/models/User";
import {signSessionToken,verifyPassword,COOKIE_NAME,ROLE_LABELS,secureSessionCookie} from "@/lib/auth";
import {logActionFromRequest} from "@/lib/audit-logger";
const loginSchema=z.object({username:z.string().trim().min(1).max(50),password:z.string().min(1).max(100)});
export async function POST(request:NextRequest){
 let input:unknown;try{input=await request.json();}catch{return NextResponse.json({success:false,error:"Dữ liệu đăng nhập không hợp lệ"},{status:400});}
 const parsed=loginSchema.safeParse(input);if(!parsed.success)return NextResponse.json({success:false,error:"Vui lòng nhập tên đăng nhập và mật khẩu"},{status:400});
 try{await connectToDatabase();const key=clientKey(request);
 const blocked=await throttle("login-ip",key,key==="shared"?300:60,60) || await throttle("login",parsed.data.username.toLowerCase(),10,900);
 if(blocked)return blocked;
 const user=await User.findOne({username:parsed.data.username.toLowerCase()});
 if(!user||user.pendingActivation||!await verifyPassword(parsed.data.password,user.passwordHash)){await logActionFromRequest(request,{action:"LOGIN_FAILED",module:"AUTH",description:"Đăng nhập không thành công",targetResource:"Session Auth",status:"FAILED",overrideUser:{username:parsed.data.username.toLowerCase(),role:"UNKNOWN"}});return NextResponse.json({success:false,error:"Tên đăng nhập hoặc mật khẩu không chính xác"},{status:401});}
 if(!user.isActive)return NextResponse.json({success:false,error:"Tài khoản đã bị vô hiệu hóa"},{status:403});
 if(user.lockedUntil&&user.lockedUntil>new Date())return NextResponse.json({success:false,error:"Tài khoản tạm khóa. Vui lòng thử lại sau."},{status:403});
 await throttle("login",user.username,10,900,true);
 const token=signSessionToken({userId:user._id.toString(),username:user.username,fullName:user.fullName,email:user.email,role:user.role,organization:user.organization,assignedProvinceCodes:user.assignedProvinceCodes,sessionVersion:user.sessionVersion||0});
 await User.updateOne({_id:user._id},{$set:{lastLoginAt:new Date()}});
 await logActionFromRequest(request,{action:"LOGIN_SUCCESS",module:"AUTH",description:"Đăng nhập quản trị",targetResource:"Session Auth",status:"SUCCESS",overrideUser:{userId:user._id.toString(),username:user.username,fullName:user.fullName,role:user.role,organization:user.organization}});
 const response=NextResponse.json({success:true,user:{id:user._id.toString(),username:user.username,fullName:user.fullName,role:user.role,roleLabel:ROLE_LABELS[user.role],organization:user.organization,assignedProvinceCodes:user.assignedProvinceCodes}});
 response.cookies.set({name:COOKIE_NAME,value:token,httpOnly:true,secure:secureSessionCookie(),path:"/",sameSite:"lax",maxAge:86400});
 response.headers.set("Cache-Control","no-store");return response;
 }catch{return NextResponse.json({success:false,error:"Chưa thể đăng nhập. Vui lòng kiểm tra kết nối và cấu hình máy chủ."},{status:503});}
}
