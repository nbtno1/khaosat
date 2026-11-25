import mongoose, { Types } from "mongoose";
import { createHash } from "node:crypto";
import { computeBusinessHash } from "../src/lib/validations/survey.schema";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import QRCode from "qrcode";
import {z} from "zod";
import {User} from "../src/models/User";
import {Province} from "../src/models/Province";
import {Commune} from "../src/models/Commune";
import {SurveySchemaConfig} from "../src/models/SurveySchemaConfig";
import {BenchmarkMatrix} from "../src/models/BenchmarkMatrix";
import {PositionWorkgroupsMapping} from "../src/models/PositionWorkgroupsMapping";
import {Campaign} from "../src/models/Campaign";
import {SurveyLink} from "../src/models/SurveyLink";
import {SurveyResponse,type IPart3GroupEvaluation,type IWorkgroupStatusItem} from "../src/models/SurveyResponse";
import {TrainingProposal} from "../src/models/TrainingProposal";
import schema from "../src/data/seed-schema-3.3.json";
import benchmarks from "../src/data/seed-benchmark-matrix.json";
import mappings from "../src/data/seed-position-mappings.json";
const pSchema=z.object({ma_tinh:z.string(),ten:z.string(),ten_day_du:z.string(),loai:z.string(),so_don_vi_cap_xa:z.number()});
const cSchema=z.object({ma_xa:z.string(),ten:z.string(),loai:z.string(),ma_tinh:z.string(),ten_tinh:z.string()});
async function main(){
 const uri=process.env.MONGODB_URI||"";
 const parsed=new URL(uri);
 if(process.env.NODE_ENV==="production"||!["localhost","127.0.0.1","[::1]"].includes(parsed.hostname)||!["/khaosat_admin_demo_20261123",...(process.env.ADMIN_DEMO_TEST==="true"?["/khaosat_admin_demo_20261123_tests"]:[])].includes(parsed.pathname))throw Error("Từ chối seed: chỉ cho phép database demo local riêng.");
 await mongoose.connect(uri,{serverSelectionTimeoutMS:3000});
 const before=await SurveyResponse.countDocuments();
 const pRaw=JSON.parse(fs.readFileSync(path.join(process.cwd(),"src/data/real-provinces.json"),"utf8")) as {dong:unknown[]};
 const cRaw=JSON.parse(fs.readFileSync(path.join(process.cwd(),"src/data/real-communes.json"),"utf8")) as {dong:unknown[]};
 const provinces=z.array(pSchema).parse(pRaw.dong),communes=z.array(cSchema).parse(cRaw.dong),bacninh=provinces.find(p=>p.ten==="Bắc Ninh");
 if(!bacninh)throw Error("Catalog thiếu Bắc Ninh; không tự sáng tạo mã địa bàn.");
 await Province.bulkWrite(provinces.map(p=>({updateOne:{filter:{provinceCode:p.ma_tinh},update:{$setOnInsert:{provinceCode:p.ma_tinh,name:p.ten,fullName:p.ten_day_du,type:p.loai,communeCount:p.so_don_vi_cap_xa,targetRespondents:100,isActive:true}},upsert:true}})));
 await Commune.bulkWrite(communes.map(c=>({updateOne:{filter:{communeCode:c.ma_xa},update:{$setOnInsert:{communeCode:c.ma_xa,name:c.ten,type:c.loai,provinceCode:c.ma_tinh,provinceName:c.ten_tinh,isActive:true}},upsert:true}})));
 const passwordHash=await bcrypt.hash("Demo@2026",10);
 const accounts=[
  {username:"demo_cuc",role:"TECHNICAL_ADMIN",fullName:"Cục CNTT · Tài khoản demo",organization:"Cục Công nghệ thông tin",assignedProvinceCodes:[]},
  {username:"demo_truong",role:"SCHOOL_VIEWER",fullName:"Trường · Tài khoản demo",organization:"Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",assignedProvinceCodes:[]},
  {username:"demo_bacninh",role:"LOCAL_COORDINATOR",fullName:"Bắc Ninh · Tài khoản demo",organization:bacninh.ten_day_du,assignedProvinceCodes:[bacninh.ma_tinh]}
 ];
 for(const a of accounts){
  const existing=await User.findOne({username:a.username});
  if(existing&&(existing.role!==a.role||JSON.stringify(existing.assignedProvinceCodes)!==JSON.stringify(a.assignedProvinceCodes)))throw Error("Tài khoản demo đã được thay đổi; seed không ghi đè: "+a.username);
  await User.updateOne({username:a.username},{$setOnInsert:{...a,email:a.username+"@example.invalid",passwordHash,isActive:true,sessionVersion:0}},{upsert:true});
 }
 const admin=await User.findOne({username:"demo_cuc"});if(!admin)throw Error("Thiếu tài khoản Cục.");
 await SurveySchemaConfig.updateOne({version:"3.3"},{$setOnInsert:{version:"3.3",isApproved:true,approvedAt:new Date("2026-11-23"),approvedBy:"Cục CNTT · DEMO",workgroups:schema.workgroups,roles:schema.roles,difficulties:schema.difficulties,learningFormats:schema.learningFormats}},{upsert:true});
 for(const b of benchmarks)await BenchmarkMatrix.updateOne({schemaVersion:b.schemaVersion,workgroupId:b.workgroupId,roleId:b.roleId},{$setOnInsert:b},{upsert:true});
 for(const m of mappings)await PositionWorkgroupsMapping.updateOne({schemaVersion:m.schemaVersion,agencyCode:m.agencyCode,positionCode:m.positionCode},{$setOnInsert:m},{upsert:true});
 const campaign=await Campaign.findOneAndUpdate({code:"DOT-1-2026"},{$setOnInsert:{code:"DOT-1-2026",title:"[DEMO] Khảo sát nhu cầu đào tạo năm 2026",schemaVersion:"3.3",startDate:new Date("2026-01-01"),endDate:new Date("2030-12-31"),status:"OPEN",createdBy:admin._id,participatingProvinces:provinces.map(p=>({provinceCode:p.ma_tinh,provinceName:p.ten_day_du,targetRespondents:100}))}},{upsert:true,new:true});
 for(const p of provinces){
  const token="pilot_dot-1-2026_p"+p.ma_tinh;
  const qrCodeDataUrl=await QRCode.toDataURL("http://localhost:3001/khao-sat/"+token,{width:300,margin:2});
  await SurveyLink.updateOne({campaignId:campaign._id,provinceCode:p.ma_tinh},{$setOnInsert:{campaignId:campaign._id,provinceCode:p.ma_tinh,provinceName:p.ten_day_du,token,qrCodeDataUrl,status:"ACTIVE",isPilot:true}},{upsert:true});
 }
 for(const code of [bacninh.ma_tinh,"01"]){
  const p=provinces.find(v=>v.ma_tinh===code),link=await SurveyLink.findOne({campaignId:campaign._id,provinceCode:code}),local=communes.filter(c=>c.ma_tinh===code).slice(0,8);
  if(!p||!link||!local.length)throw Error("Dữ liệu demo thiếu địa bàn/link.");
  const total=code===bacninh.ma_tinh?96:64;
  for(let i=0;i<total;i++){
   const out=i>=64&&i<72,reviewStatus=i<72?"VALID":i<88?"PENDING_REVIEW":"EXCLUDED";
   const statuses:IWorkgroupStatusItem[]=schema.workgroups.map((w,j)=>({workgroupId:w.id,status:out?"NOT_ASSIGNED":j===15?(i<4?"CURRENTLY_DOING":"NOT_ASSIGNED"):j>7&&i%2?"ASSIGNED_NOT_YET":"CURRENTLY_DOING"}));
   const part3:IPart3GroupEvaluation[]=statuses.filter(s=>s.status==="CURRENTLY_DOING"||s.status==="ASSIGNED_NOT_YET").map(s=>{
    const w=schema.workgroups.find(g=>g.id===s.workgroupId)!;
    const doing=s.status==="CURRENTLY_DOING";
    return {workgroupId:s.workgroupId,status:doing?"CURRENTLY_DOING":"ASSIGNED_NOT_YET",roles:doing?["DIRECT"]:[],evaluations:doing?[{roleId:"DIRECT",selfAssessedLevel:(Math.floor(i/2)%4)+1}]:[],difficulties:doing?["D"+((Math.floor(i/4)%4)+1)]:[],selectedTopics:[w.learningTopics[i%Math.min(2,w.learningTopics.length)].topicId],urgencyLevel:["IMMEDIATE_6M","WITHIN_YEAR","AFTER_1Y"][Math.floor(i/4)%3] as IPart3GroupEvaluation["urgencyLevel"]};
   });
   const c=local[i%local.length],businessHash="admin-demo-20261123-"+code+"-"+i;
   await SurveyResponse.updateOne({businessHash},{$setOnInsert:{businessHash,campaignId:campaign._id,linkId:link._id,schemaVersion:"3.3",part1:{provinceCode:code,provinceName:p.ten_day_du,communeCode:c.ma_xa,communeName:c.ten,agencyCode:"UBND",agencyName:"Ủy ban nhân dân",positionCode:"CHU_TICH_UBND",positionTitle:"Vị trí minh họa",capacities:["CAN_BO"],experienceYears:"GT_3"},part2:{workgroupStatuses:statuses},part3:out?[]:part3,part4:{preferredFormats:["F"+((Math.floor(i/8)%4)+1)],otherOpinions:"Dữ liệu minh họa — không phải phiếu khảo sát thật."},isOutOfScope:out,reviewStatus,isSuspectedDuplicate:reviewStatus==="PENDING_REVIEW",duplicateGroupId:reviewStatus==="PENDING_REVIEW"?"DEMO-"+code:null,exclusionReason:reviewStatus==="EXCLUDED"?"Phiếu minh họa đã loại":null,submittedAt:new Date(Date.UTC(2026,10,17+i%7,8)),createdAt:new Date(Date.UTC(2026,10,17+i%7,8))}},{upsert:true});
  }
 }
 // Stable synthetic cases. Re-running seed preserves decisions already made.
 for (const index of [0, 1]) {
   const template = await SurveyResponse.findOne({ businessHash: 'admin-demo-20261123-' + bacninh.ma_tinh + '-' + index }).lean();
   if (!template) throw Error('Thiếu dữ liệu mẫu để tạo hồ sơ nghi trùng.');
   const statuses = Object.fromEntries(template.part2.workgroupStatuses.map(item => [item.workgroupId, item.status]));
   const businessHash = computeBusinessHash(template.part1.communeCode, template.part1.agencyCode, template.part1.positionCode, statuses);
   const idFor = (order: number) => new Types.ObjectId(createHash('sha256').update('demo-duplicate-case-' + index + '-' + order).digest('hex').slice(0,24));
   for (const order of [0, 1]) {
     const submittedAt = new Date(Date.UTC(2026, 10, 23, 8 + index, order * 3));
     await SurveyResponse.updateOne({ _id: idFor(order) }, { $setOnInsert: {
       campaignId: template.campaignId, linkId: template.linkId, schemaVersion: template.schemaVersion,
       part1: template.part1, part2: template.part2, part3: template.part3, part4: template.part4,
       businessHash, isOutOfScope: false, submittedAt, createdAt: submittedAt, updatedAt: submittedAt,
       isSuspectedDuplicate: order === 1, duplicateGroupId: order === 1 ? String(idFor(0)) : null,
       reviewStatus: order === 1 ? 'PENDING_REVIEW' : 'VALID', reviewRevision: 0, reviewHistory: [],
     } }, { upsert: true, timestamps: false });
   }
 }
 for(const status of ["DRAFT","APPROVED"] as const){
  const title="[DEMO] Đề xuất đào tạo Bắc Ninh · "+(status==="APPROVED"?"Đã duyệt":"Bản nháp nội bộ");
  await TrainingProposal.updateOne({title},{$setOnInsert:{title,provinceCode:bacninh.ma_tinh,provinceName:bacninh.ten_day_du,campaignCode:"DOT-1-2026",schemaVersion:"3.3",status,proposalDate:new Date("2026-11-23"),item1_meta:{provinceName:bacninh.ten_day_du,proposalDate:"23/11/2026",schemaVersion:"3.3"},item2_dataBasis:{totalRespondents:96,totalCommunes:8,validCount:72,excludedCount:8,outOfScopeCount:8},item3_proposedTopics:[{workgroupId:1,workgroupTitle:schema.workgroups[0].title,topicId:"N01_01",topicTitle:schema.workgroups[0].learningTopics[0].topicTitle,targetAudience:"Cán bộ đang thực hiện công việc (minh họa)",reason:"Lựa chọn để trình diễn luồng đọc đề xuất.",gapSummary:"Dữ liệu tự đánh giá minh họa.",suggestedDuration:"Theo kế hoạch được phê duyệt"}],item4_selectionReasons:"Nội dung mẫu phục vụ trình diễn, không thay thế đề xuất nghiệp vụ thật.",item5_capacityGapAnalysis:"Gap phản ánh khoảng thiếu hụt theo tự đánh giá; không dùng xếp hạng.",item6_suggestedFormats:["Lớp tập trung ngắn ngày"],item7_timingAndDuration:"Lịch minh họa, chưa phải lịch tổ chức chính thức.",item8_noChanceModule:"Bố trí nội dung riêng cho người chưa có dịp thực hiện.",item9_smallGroupStrategy:"Không công bố số liệu nhóm nhỏ; tổng hợp ở phạm vi phù hợp.",item10_institutionalRecommendations:"Rà soát quy trình và công cụ hỗ trợ công việc.",item11_legalDisclaimer:"Đây là tài liệu DEMO và dữ liệu giả lập. Không sử dụng làm kết quả khảo sát hoặc quyết định thực tế.",item12_approval:{createdByName:"Cục CNTT · Demo",createdByTitle:"Tài khoản minh họa",...(status==="APPROVED"?{approvedByName:"Người duyệt · Demo",approvedAt:new Date("2026-11-23")}:{})}}},{upsert:true});
 }
 fs.mkdirSync("output/admin-demo",{recursive:true});
 const evidence={database:parsed.pathname.slice(1),source:"synthetic",users:accounts.map(a=>({username:a.username,role:a.role,assignedProvinceCodes:a.assignedProvinceCodes})),responsesBefore:before,responsesAfter:await SurveyResponse.countDocuments(),provinces:await Province.countDocuments(),communes:await Commune.countDocuments(),proposals:await TrainingProposal.countDocuments(),bacNinhCode:bacninh.ma_tinh};
 fs.writeFileSync(process.env.ADMIN_DEMO_TEST==="true"?"output/admin-demo/test-seed-evidence.json":"output/admin-demo/seed-evidence.json",JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence));console.log("Mật khẩu DEMO tạm: Demo@2026. Seed không xóa hoặc ghi đè bản ghi cũ.");
}
main().catch(error=>{console.error(error instanceof Error?error.message:"Seed demo thất bại");process.exitCode=1;}).finally(()=>mongoose.disconnect());
