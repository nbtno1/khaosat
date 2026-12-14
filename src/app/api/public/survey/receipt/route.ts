import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { SurveyLink } from "@/models/SurveyLink";
import { SurveyResponse } from "@/models/SurveyResponse";
import { connectToDatabase } from "@/lib/db";
import { clientKey, throttle } from "@/lib/rate-limit";

export async function POST(req:NextRequest) {
  const input = z.object({token:z.string().min(1).max(256), submissionId:z.string().regex(/^[a-f0-9]{32}$/)}).safeParse(await req.json().catch(()=>null));
  if (!input.success) return NextResponse.json({success:false},{status:400});
  try {
    await connectToDatabase();
    const limited = await throttle("receipt",clientKey(req),600,60);
    if(limited)return limited;
    const link = await SurveyLink.findOne({token:input.data.token}).select("_id").lean();
    const received = !!link && !!await SurveyResponse.exists({linkId:link._id,submissionId:input.data.submissionId});
    return NextResponse.json({received},{headers:{"Cache-Control":"no-store"}});
  } catch { return NextResponse.json({success:false},{status:503}); }
}