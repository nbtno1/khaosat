import { isIsolatedAdminDemo } from "@/lib/admin-demo-env";
import type {ReportSection,SafeAnalyticsReport,SafeProgressReport} from "@/lib/report-types";
import type {ProgressSummary} from "@/services/progress-monitoring.service";
export const HIDDEN="Ẩn để bảo vệ nhóm nhỏ";
const small=(n:number)=>n>0&&n<5;
const obj=(v:unknown):Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v)?v as Record<string,unknown>:{};
const list=(v:unknown):Record<string,unknown>[]=>Array.isArray(v)?v.map(obj):[];
const num=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?v:0;
const text=(v:unknown)=>typeof v==="string"?v:"";
const count=(v:unknown)=>num(obj(v).count);
const group=(r:Record<string,unknown>)=>({code:text(r.workgroupId),name:text(r.workgroupTitle)});
const difficultyCategories:Record<string,string>={DAO_TAO:"Đào tạo",NGOAI_DAO_TAO:"Ngoài đào tạo",KHONG_KHO_KHAN:"Không khó khăn"};
const fmt=(n:number)=>n.toLocaleString("vi-VN");
/** Primary and complementary suppression. Returned strings contain no hidden raw values. */
export function publishPartition(values:number[],protect=true):string[]{
 if(!protect)return values.map(fmt);
 const hidden=new Set(values.map((n,i)=>small(n)?i:-1).filter(i=>i>=0));
 if(hidden.size===1){const next=values.map((n,i)=>({n,i})).filter(x=>x.n>0&&!hidden.has(x.i)).sort((a,b)=>a.n-b.n)[0];if(next)hidden.add(next.i);}
 return values.map((n,i)=>hidden.has(i)?HIDDEN:fmt(n));
}
function pct(n:number,d:number):string{return d>0?(Math.round(n/d*1000)/10).toLocaleString("vi-VN")+"%":"—";}
const roleNames:Record<string,string>={DIRECT:"Trực tiếp thực hiện",ADVISORY:"Tham mưu",SUPERVISORY:"Kiểm tra, giám sát",APPROVAL:"Phê duyệt",ASSIGNED_NOT_YET:"Được giao, chưa có dịp thực hiện"};
export function publishAnalytics(input:unknown,scope:string,protect=true,includeExclusionReasons=!protect):SafeAnalyticsReport{
 const formatCounts=(values:number[])=>publishPartition(values,protect);
 const all=obj(input),b1=obj(all.b1),sections:ReportSection[]=[];
 const distribution=(id:string,title:string,rows:Record<string,unknown>[],label:string,key:string,second?:string)=>{
  const a=formatCounts(rows.map(r=>num(r[key]))),b=second?formatCounts(rows.map(r=>num(r[second]))):[];
  sections.push({id,title,columns:second?["Phiếu hợp lệ","Ngoài phạm vi"]:["Số người"],rows:rows.map((r,i)=>({id:id+i,label:label==="capacity"?({"CAN_BO":"Cán bộ","CONG_CHUC":"Công chức","VIEN_CHUC":"Viên chức","DAI_BIEU_HDND":"Đại biểu HĐND","KHONG_CHUYEN_TRACH":"Người hoạt động không chuyên trách","NGUOI_LAO_DONG":"Người lao động","KHAC":"Khác"}[text(r[label])]||text(r[label])):text(r[label]),cells:second?[a[i],b[i]]:[a[i]]}))});
 };
 distribution("b1","B1 · Người trả lời theo cơ quan",list(b1.agencyRows),"agencyName","validCount","outOfScopeCount");
 distribution("b1-position","B1 · Người trả lời theo vị trí",list(b1.positionRows),"positionTitle","validCount","outOfScopeCount");
 distribution("b1-capacity","B1 · Tư cách tham gia",list(b1.capacityRows),"capacity","count");
 const b2=obj(all.b2);
 sections.push({id:"b2",title:"B2 · Nhóm công việc",columns:["Mẫu số","Đang thực hiện","Được giao, chưa làm","Chỉ phối hợp","Không được giao"],rows:list(b2.rows).map((r,i)=>{
  const d=num(r.denominator),values=["currentlyDoing","assignedNotYet","coordinatingOnly","notAssigned"].map(k=>count(r[k])),shown=formatCounts(values);
  return {id:"b2"+i,group:group(r),label:text(r.workgroupTitle),cells:protect&&small(d)?Array(5).fill(HIDDEN):[fmt(d),...shown.map((s,j)=>s===HIDDEN?s:s+" · "+pct(values[j],d))]};
 })});
 sections.push({id:"b3",title:"B3 · Khoảng thiếu hụt theo tự đánh giá",note:"Gap = mức yêu cầu − mức tự đánh giá. Dưới chuẩn khi Gap > 0. Không đồng nhất với năng lực thực tế đã được kiểm chứng; không dùng để xếp hạng địa phương.",columns:["Vai trò","Mức yêu cầu","Mẫu số","Mức 1","Mức 2","Mức 3","Mức 4","Dưới chuẩn","Gap 1","Gap 2","Gap 3"],rows:list(obj(all.b3).rows).map((r,i)=>{
  const d=num(r.denominator),keys=["level1","level2","level3","level4","deficient","gap1","gap2","gap3"],values=keys.map(k=>count(r[k]));
  const notYet=r.isAssignedNotYetRow===true,hide=protect&&(small(d)||values.some(small));
  const stats=notYet?Array(8).fill("Không áp dụng"):hide?Array(8).fill(HIDDEN):values.map((n,j)=>r.hasBenchmark===false && j>=4?"Chưa có chuẩn":d>0?fmt(n)+" · "+pct(n,d):"—");
  return {id:"b3"+i,group:group(r),label:text(r.workgroupTitle),cells:[roleNames[text(r.roleId)]||text(r.roleId),notYet?"Không áp dụng":typeof r.requiredLevel==="number"?String(r.requiredLevel):"Chưa có chuẩn",protect&&small(d)?HIDDEN:fmt(d),...stats],note:hide?"Ẩn đồng thời số lượng và chỉ số suy ra của dòng.":undefined};
 })});
 sections.push({id:"b4",title:"B4 · Nội dung cần học",columns:["Tổng chọn","Đang làm","Chưa có dịp","Trong 6 tháng","Trong năm","Sau 1 năm"],rows:list(obj(all.b4).rows).map((r,i)=>{
  const values=["totalSelected","currentlyDoingCount","assignedNotYetCount","urgent6mCount","withinYearCount","after1yCount"].map(k=>num(r[k]));
  return {id:"b4"+i,group:group(r),label:text(r.topicTitle),cells:protect&&values.some(small)?Array(6).fill(HIDDEN):values.map(fmt)};
 })});
 const b5Rows=list(obj(all.b5).rows),groups=new Set(b5Rows.filter(r=>small(num(r.count))||small(num(r.doingDenominator))).map(r=>text(r.workgroupId)));
 sections.push({id:"b5",title:"B5 · Khó khăn",columns:["Mẫu số","Số người","Tỷ lệ"],rows:b5Rows.map((r,i)=>{
  const d=num(r.doingDenominator),n=num(r.count),hide=protect&&groups.has(text(r.workgroupId));
  return {id:"b5"+i,group:group(r),category:difficultyCategories[text(r.category)],label:text(r.difficultyLabel)||text(r.difficultyTitle)||text(r.difficultyId),cells:hide?[HIDDEN,HIDDEN,HIDDEN]:[fmt(d),fmt(n),pct(n,d)]};
 })});
 const b6=obj(all.b6),b6Rows=list(b6.rows),hide6=protect&&b6Rows.some(r=>small(num(r.count))||small(num(r.denominator)));
 sections.push({id:"b6",title:"B6 · Hình thức học",note:"Có thể chọn tối đa hai hình thức; tổng tỷ lệ có thể vượt 100%.",columns:["Mẫu số","Số người","Tỷ lệ"],rows:b6Rows.map((r,i)=>({id:"b6"+i,label:text(r.formatTitle),cells:hide6?[HIDDEN,HIDDEN,HIDDEN]:[fmt(num(r.denominator)),fmt(num(r.count)),pct(num(r.count),num(r.denominator))]}))});
 const valid=num(b1.totalIncluded), excluded=num(b1.totalExcluded), eligible=num(b2.denominator);
 const outOfScope=Math.max(0,valid-eligible), communes=num(b1.communesCount);
 const globalHidden=protect&&[valid,excluded,outOfScope,eligible].some(small);
 if(globalHidden)for(const section of sections)for(const row of section.rows)row.cells=row.cells.map((cell,i)=>["Vai trò","Mức yêu cầu"].includes(section.columns[i])?cell:HIDDEN);
 const sampleValue=(n:number)=>globalHidden||(protect&&small(n))?HIDDEN:fmt(n);
 return {
  kind:"restricted",scope,isDemo:isIsolatedAdminDemo(),generatedAt:new Date().toISOString(),sections,
  sample:{valid:sampleValue(valid),outOfScope:sampleValue(outOfScope),eligible:sampleValue(eligible),excluded:sampleValue(excluded),communes:sampleValue(communes)},
  exclusionReasons:includeExclusionReasons&&!protect?list(b1.exclusionReasons).map(row=>({reason:text(row.reason),count:fmt(num(row.count))})):[],
  limitations:Array.isArray(b6.limitations)?b6.limitations.map(text).filter(Boolean):[],
 };
}
export function publishProgress(s:ProgressSummary,scope:string):SafeProgressReport{
 const demo=isIsolatedAdminDemo(),protect=true;
 const statuses=publishPartition([s.totalValid,s.totalPendingReview,s.totalExcluded],protect);
 const received=protect&&small(s.totalSubmissions)?HIDDEN:fmt(s.totalSubmissions);
 const surveyedCommunes=protect&&small(s.totalCommunesSurveyed)?HIDDEN:fmt(s.totalCommunesSurveyed);
 const totals=publishPartition(s.provinces.map(p=>p.totalSubmissions),protect);
 const valid=publishPartition(s.provinces.map(p=>p.validSubmissions),protect);
 const communes=publishPartition(s.provinces.map(p=>p.communesSurveyed),protect);
 const qualityVals=publishPartition([s.sampleQuality.eligible,s.sampleQuality.outOfScope,s.sampleQuality.pending,s.sampleQuality.excluded],protect);
 const agencyVals=publishPartition(s.agencyDistribution.map(a=>a.count),protect);
 const visibleActiveProvinces=s.provinces.filter((p,i)=>p.totalSubmissions>0&&totals[i]!==HIDDEN).length;
 const cList=s.communeBreakdown||[];
 const cTotals=publishPartition(cList.map(c=>c.totalSubmissions),protect);
 const cValids=publishPartition(cList.map(c=>c.validSubmissions),protect);
 return {
  kind:"restricted",
  scope,
  isDemo:demo,
  summary:[{label:"Phiếu đã tiếp nhận",value:received},{label:"Phiếu hợp lệ",value:statuses[0]},{label:"Chờ rà soát",value:statuses[1]},{label:"Đã loại trừ",value:statuses[2]}],
  coverage:{activeProvinces:protect?visibleActiveProvinces:s.activeProvincesCount,totalProvinces:s.totalProvincesCount,surveyedCommunes,totalCommunes:s.totalCommunesNationwide},
  sampleQuality:[
   {key:"eligible",label:"Đủ điều kiện phân tích sâu (B2–B6)",count:qualityVals[0]},
   {key:"outOfScope",label:"Hợp lệ ngoài phạm vi (Kết thúc sớm)",count:qualityVals[1]},
   {key:"pending",label:"Đang chờ thẩm tra nghi trùng",count:qualityVals[2]},
   {key:"excluded",label:"Đã loại trừ sau đối soát",count:qualityVals[3]},
  ],
  agencyDistribution:s.agencyDistribution.map((a,i)=>({code:a.code,name:a.name,count:agencyVals[i]})),
  provinces:s.provinces.map((p,i)=>({
   code:p.provinceCode,
   name:p.provinceName,
   received:totals[i],
   valid:valid[i],
   communesSurveyed:communes[i],
   totalCommunes:p.totalCommunes,
   deploymentStatus:totals[i]===HIDDEN?null:p.deploymentStatus,
   completion:totals[i]===HIDDEN||communes[i]===HIDDEN?HIDDEN:p.communeCoverageRate+"%",
  })),
  unitSurveyKit:s.provinces.length===1&&s.unitSurveyKit?{
   provinceCode:s.unitSurveyKit.provinceCode,
   provinceName:s.unitSurveyKit.provinceName,
   surveyUrl:s.unitSurveyKit.surveyUrl,
   qrCodeDataUrl:s.unitSurveyKit.qrCodeDataUrl,
   status:s.unitSurveyKit.status,
  }:null,
  communeBreakdown:cList.length>0?cList.map((c,i)=>({
   code:c.communeCode,
   name:c.name,
   type:c.type,
   hasSubmissions:c.totalSubmissions>0,
   received:cTotals[i],
   valid:cValids[i],
  })):undefined,
 };
}
