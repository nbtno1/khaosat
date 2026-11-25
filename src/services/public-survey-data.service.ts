import {connectToDatabase} from "@/lib/db";
import {SurveyLink} from "@/models/SurveyLink";
import {Campaign} from "@/models/Campaign";
import {Commune} from "@/models/Commune";
import {SurveySchemaConfig} from "@/models/SurveySchemaConfig";
import type {SurveyLinkMeta,SchemaConfigData} from "@/hooks/useSurveyFormState";
import seed from "@/data/seed-schema-3.3.json";
export async function getPublicSurveyData(token:string):Promise<{linkMeta:SurveyLinkMeta;schemaData:SchemaConfigData}>{
 await connectToDatabase();
 const link=await SurveyLink.findOne({token,status:"ACTIVE"}).lean();
 if(!link)throw Error("Đường dẫn khảo sát không tồn tại hoặc đã tạm dừng.");
 const campaign=await Campaign.findOne({_id:link.campaignId,status:"OPEN"}).lean();
 if(!campaign)throw Error("Đợt khảo sát chưa mở hoặc đã kết thúc.");
 const config=await SurveySchemaConfig.findOne({version:campaign.schemaVersion,isApproved:true}).lean();
 if(!config||config.version!=="3.3")throw Error("Bộ phiếu chưa được duyệt hoặc chưa tương thích với phiên bản khảo sát hiện tại.");
 const communes=await Commune.find({provinceCode:link.provinceCode,isActive:true}).sort({communeCode:1}).lean();
 const schemaData:SchemaConfigData={version:config.version,workgroups:config.workgroups,roles:config.roles,difficulties:config.difficulties,learningFormats:config.learningFormats,urgencyLevels:seed.urgencyLevels};
 return {schemaData,linkMeta:{token,linkId:String(link._id),campaignId:String(campaign._id),campaignCode:campaign.code,campaignTitle:campaign.title,schemaVersion:config.version,provinceCode:link.provinceCode,provinceName:link.provinceName,communes:communes.map(c=>({code:c.communeCode,name:c.name,districtName:c.districtName||c.type})),isPilot:link.isPilot,status:link.status}};
}
