import {NextRequest,NextResponse} from "next/server";
import {getPublicSurveyData} from "@/services/public-survey-data.service";
export async function GET(_request:NextRequest,{params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 try{const {linkMeta}=await getPublicSurveyData(token);return NextResponse.json({success:true,data:{...linkMeta,isValid:true}},{headers:{"Cache-Control":"no-store"}});}
 catch(error){return NextResponse.json({success:false,error:{code:"LINK_UNAVAILABLE",message:error instanceof Error?error.message:"Đường dẫn không khả dụng."}},{status:404});}
}
