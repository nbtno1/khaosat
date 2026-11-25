import {NextRequest,NextResponse} from "next/server";
import {authorizeAdmin} from "@/lib/admin-access";
import {Province} from "@/models/Province";
export async function GET(request:NextRequest){
 const access=await authorizeAdmin(request,"analytics","GET");if(!access.ok)return access.response;
 const s=access.session;if(s.role==="LOCAL_COORDINATOR"&&!s.assignedProvinceCodes.length)return NextResponse.json({success:false,error:"Chưa được gán địa bàn."},{status:403});
 const provinces=await Province.find({isActive:true,...(s.role==="LOCAL_COORDINATOR"?{provinceCode:{$in:s.assignedProvinceCodes}}:{})}).select("provinceCode name fullName").sort({provinceCode:1}).lean();
 return NextResponse.json({success:true,data:provinces.map(p=>({code:p.provinceCode,name:p.fullName||p.name}))},{headers:{"Cache-Control":"no-store"}});
}
