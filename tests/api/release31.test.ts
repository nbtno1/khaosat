import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import AdmZip from "adm-zip";

import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { signSessionToken } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";
import { SurveyResponse } from "@/models/SurveyResponse";
import { Campaign } from "@/models/Campaign";
import { ALL_WORKGROUP_IDS } from "@/lib/validations/survey.schema";
import { getPublicSurveyData } from "@/services/public-survey-data.service";
import { resolveSurveyPosition } from "@/lib/survey-position";
import { POST as submit } from "@/app/api/public/survey/submit/route";
import { POST as createUser } from "@/app/api/admin/users/route";

import { POST, GET, PATCH } from "@/app/api/admin/campaigns/overview/route";
import { GET as qr } from "@/app/api/admin/campaigns/qr-zip/route";
import { POST as receipt } from "@/app/api/public/survey/receipt/route";
import { SurveyLink } from "@/models/SurveyLink";
import { Province } from "@/models/Province";
import { Commune } from "@/models/Commune";
import { listReportArchives } from "@/services/report-archive.service";
import { ProgressMonitoringService } from "@/services/progress-monitoring.service";

test("fresh production seed, campaign scope, receipts, targets, archives", async () => {
  assert.equal(process.env.MONGODB_URI,"mongodb://127.0.0.1:27018/khaosat_release_qa");
  process.env.AUTH_SECRET=randomBytes(32).toString("hex");
  const make = (path: string, method = "GET", token?: string, body?: unknown) => {
    const headers = new Headers();
    if (token) headers.set("authorization", "Bearer " + token);
    if (body !== undefined) headers.set("content-type", "application/json");
    return new NextRequest("http://localhost:3319" + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
  };
  const session = async (username: string) => {
    const user = await User.findOne({ username }).lean();
    assert.ok(user);
    return signSessionToken({
      userId: String(user._id), username: user.username, fullName: user.fullName, email: user.email,
      role: user.role, organization: user.organization, assignedProvinceCodes: user.assignedProvinceCodes,
      sessionVersion: user.sessionVersion,
    });
  };

  await connectToDatabase();
  try {

    const technical=await session("qa_admin");
    const code="QA-"+randomBytes(4).toString("hex").toUpperCase();
    const title="Kiểm thử "+code;
    const info={code,title,schemaVersion:"3.3",startDate:new Date(Date.now()-3600000).toISOString(),endDate:new Date(Date.now()+86400000).toISOString()};
    const route="/api/admin/campaigns/overview";
    const create=await POST(make(route,"POST",technical,info));
    assert.equal(create.status,201,await create.text());
    const campaign=await Campaign.findOne({code}).lean();
    assert.ok(campaign);
    const links=await SurveyLink.find({campaignId:campaign._id}).lean();
    assert.equal(links.length,34);
    assert.equal(await Commune.countDocuments({isActive:true}),3321);
    for(const l of links) {
      assert.ok(await Province.exists({provinceCode:l.provinceCode,fullName:l.provinceName}));
      assert.ok(await Commune.exists({provinceCode:l.provinceCode}));
      assert.equal(l.status,"PAUSED");
      assert.equal(l.isPilot,false);
    }
    const link=links.find(l=>l.provinceCode==="24")!;
    const other=links.find(l=>l.provinceCode==="51")!;
    const list=async (flag:string)=>(await (await GET(make(route+flag,"GET",technical))).json()).data.some((row:{code:string})=>row.code===code);
    assert.equal(await list("?manage=1"),true);
    assert.equal(await list(""),false);
    assert.equal((await PATCH(make(route,"PATCH",technical,info))).status,200);
    assert.equal((await PATCH(make(route,"PATCH",technical,{...info,status:"OPEN"}))).status,400);
    const open=await PATCH(make(route,"PATCH",technical,{...info,status:"OPEN",selected:["24"],targets:{"24":350}}));
    assert.equal(open.status,200,await open.text());
    assert.equal(await list(""),true);
    assert.equal(await SurveyLink.countDocuments({campaignId:campaign._id,status:"ACTIVE"}),1);
    await assert.rejects(getPublicSurveyData(other.token));
    const getZip=(p:string)=>qr(make("/api/admin/campaigns/qr-zip?campaign="+code+"&provinces="+p,"GET",technical));
    assert.equal((await getZip("51")).status,400);
    const zip=new AdmZip(Buffer.from(await (await getZip("24")).arrayBuffer()));
    assert.equal(zip.getEntries().filter(e=>e.entryName.endsWith(".png")&&e.entryName.includes(code)).length,1);
    const { linkMeta, schemaData } = await getPublicSurveyData(link.token);
    const resolve = (positionCode: string) => resolveSurveyPosition(linkMeta.part1Agencies!, schemaData.positionMappings!,
      "UBND", positionCode, schemaData.workgroups.map(group => group.id));
    assert.equal(resolve("UBND_VI_TRI_KHAC")?.groupIds.length, 16);
    const mapped = resolve("CHU_TICH_UBND");
    assert.ok(mapped && mapped.groupIds.length > 0 && mapped.groupIds.length < 16);
    const commune = linkMeta.communes[0];
    const survey = {
      token: linkMeta.token, schemaVersion: schemaData.version,
      submissionId: randomBytes(16).toString("hex"),
      part1: {
        provinceCode: linkMeta.provinceCode, provinceName: linkMeta.provinceName,
        communeCode: commune.code, communeName: commune.name, districtName: commune.districtName || "Xã",
        agencyCode: "UBND", agencyName: mapped.agency.name,
        positionCode: mapped.position.code, positionName: mapped.position.name,
        capacities: ["CAN_BO"], experienceYears: "OVER_3",
      },
      part2: { workgroupStatuses: Object.fromEntries(ALL_WORKGROUP_IDS.map(id => [id, "KHONG_DUOC_GIAO"])) },
      part3: [],
    };

    const send=(value:unknown)=>submit(make("/api/public/survey/submit","POST",undefined,value));
    assert.equal((await send({...survey,token:other.token})).status,403);
    assert.equal((await send(survey)).status,201);
    assert.equal((await send(survey)).status,200);
    assert.equal((await send({...survey,part1:{...survey.part1,experienceYears:"UNDER_1"}})).status,409);
    assert.equal((await (await receipt(make("/api/public/survey/receipt","POST",undefined,{token:link.token,submissionId:survey.submissionId}))).json()).received,true);
    assert.equal(await SurveyResponse.countDocuments({submissionId:survey.submissionId}),1);
    const summary=await ProgressMonitoringService.getSummary(undefined,[String(campaign._id)]);
    assert.equal(summary.totalTarget,350);
    const filter={campaignTitle:title,actor:"qa",filter:{provinceCode:"24"}};
    const bucket=new mongoose.mongo.GridFSBucket(mongoose.connection.db!,{bucketName:"reportArchives"});
    for(let i=0;i<101;i++) await new Promise<void>((resolve,reject)=>bucket.openUploadStream("qa-"+i,{metadata:filter}).on("finish",()=>resolve()).on("error",reject).end("test"));
    assert.equal((await listReportArchives(6,title,"24")).length,1);
    assert.equal((await listReportArchives(1,title,"51")).length,0);
    const add=async (role:string,province:string,actor:string)=>{
      const username="tester"+randomBytes(5).toString("hex");
      const res=await createUser(make("/api/admin/users","POST",actor,{username,role,email:username+"@example.invalid",fullName:"Kiểm thử",organization:"Test QA",assignedProvinceCodes:[province]}));
      if(!res.ok)return res.status;
      return session(username);
    };
    const school=await add("SCHOOL_VIEWER","24",technical);
    assert.ok(typeof school==="string",String(school));
    assert.equal(await add("LOCAL_COORDINATOR","51",school),403);
    const unit=await add("LOCAL_COORDINATOR","24",school);
    assert.ok(typeof unit==="string");
    for(const token of [school,unit]) assert.equal((await PATCH(make(route,"PATCH",token,info))).status,403);
    assert.equal((await PATCH(make(route,"PATCH",technical,{...info,status:"CLOSED"}))).status,200);
    await assert.rejects(getPublicSurveyData(link.token));
  } finally {await mongoose.disconnect();}
});
