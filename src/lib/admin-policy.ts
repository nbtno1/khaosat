import type { UserRole } from "@/models/User";
export type AdminResource = "progress"|"analytics"|"campaigns"|"duplicates"|"proposals"|"catalog"|"questions"|"users"|"guide"|"logs"|"export"|"campaignOverview"|"duplicateOverview"|"duplicateDecision"|"catalogBrowse";
export const DEMO_ROLES: UserRole[] = ["TECHNICAL_ADMIN","SCHOOL_VIEWER","LOCAL_COORDINATOR"];
export function canAccessAdmin(role:UserRole,resource:AdminResource,method="GET"):boolean {
 if(role==="TECHNICAL_ADMIN")return true;
 if(resource==="duplicateDecision")return role==="SCHOOL_VIEWER" && method==="PATCH";
 if(method!=="GET")return false;
 if(role==="SCHOOL_VIEWER")return ["progress","analytics","proposals","guide","campaignOverview","duplicateOverview","catalogBrowse"].includes(resource);
 return ["progress","analytics","guide"].includes(resource);
}
export function resourceForAdminPage(pathname:string):AdminResource|null {
 const pages:Array<[string,AdminResource]>=[["/admin/dashboard","progress"],["/admin/analytics","analytics"],["/admin/campaigns","campaignOverview"],["/admin/reviews/duplicates","duplicateOverview"],["/admin/training-proposals","proposals"],["/admin/administrative-units","catalogBrowse"],["/admin/questions","questions"],["/admin/users","users"],["/admin/guide","guide"],["/admin/audit-logs","logs"]];
 return pages.find(([p])=>pathname===p||pathname.startsWith(p+"/"))?.[1]??null;
}
export function resolveProvinceScope(role:UserRole,codes:string[],requested?:string):string|undefined {
 if(role!=="LOCAL_COORDINATOR")return requested;
 const assigned=codes.filter(Boolean);
 if(!assigned.length)throw new Error("Tài khoản chưa được gán địa bàn. Vui lòng liên hệ Cục CNTT.");
 if(requested&&!assigned.includes(requested))throw new Error("Địa bàn yêu cầu nằm ngoài phạm vi được cấp.");
 return requested||assigned[0];
}
