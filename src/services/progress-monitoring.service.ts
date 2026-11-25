import { connectToDatabase } from "@/lib/db";
import { SurveyResponse } from "@/models/SurveyResponse";
import { Province } from "@/models/Province";
import { Commune } from "@/models/Commune";
import {SurveyLink} from "@/models/SurveyLink";
import fs from "fs";
import path from "path";

export interface ProvinceProgressItem {
  provinceCode: string;
  provinceName: string;
  targetRespondents: number;
  totalSubmissions: number;
  validSubmissions: number;
  communesSurveyed: number;
  completionRate: number; // Percentage 0 - 100
  status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED";
  surveyToken: string;
}

export interface ProgressSummary {
  totalTarget: number;
  totalSubmissions: number;
  totalValid: number;
  totalPendingReview: number;
  totalExcluded: number;
  totalCommunesSurveyed: number;
  totalCommunesNationwide: number;
  nationalCompletionRate: number;
  provinces: ProvinceProgressItem[];
  dailyTimeline: Array<{ date: string; submissions: number; cumulative: number }>;
  topProvinces: Array<{ name: string; submissions: number }>;
}

export class ProgressMonitoringService {
  /**
   * Lấy danh sách 34 tỉnh từ file thực tế hoặc seed chuẩn
   */
  static getProvincesList(): Array<{ code: string; name: string }> {
    try {
      const realPath = path.join(process.cwd(), "src/data/real-provinces.json");
      if (fs.existsSync(realPath)) {
        const raw = JSON.parse(fs.readFileSync(realPath, "utf-8"));
        const list = raw.dong || raw;
        if (Array.isArray(list) && list.length > 0) {
          return list.map((p: any) => ({
            code: p.ma_tinh,
            name: p.ten_day_du || p.ten,
          }));
        }
      }

      const filePath = path.join(process.cwd(), "src/data/seed-provinces-pilot.json");
      const raw = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(raw).provinces || [];
    } catch {
      return [
        { code: "01", name: "Thành phố Hà Nội" },
        { code: "19", name: "Tỉnh Thái Nguyên" },
        { code: "20", name: "Tỉnh Lạng Sơn" },
        { code: "22", name: "Tỉnh Quảng Ninh" },
      ];
    }
  }

  /**
   * Tổng hợp tiến độ toàn quốc và từng địa phương
   */
  static async getSummary(provinceCode?: string): Promise<ProgressSummary> {
    await connectToDatabase();
    const catalog = await Province.find({isActive:true,...(provinceCode?{provinceCode}:{})}).lean();
    const provinces = catalog.map(p=>({code:p.provinceCode,name:p.fullName||p.name,target:p.targetRespondents}));
    const currentLinks=await SurveyLink.find(provinceCode?{provinceCode}:{}).sort({updatedAt:-1}).lean();
    const linkTokens=new Map<string,string>();for(const link of currentLinks)if(!linkTokens.has(link.provinceCode))linkTokens.set(link.provinceCode,link.token);
    const TARGET_PER_PROVINCE = 100;
    const TOTAL_COMMUNES_NATIONWIDE = await Commune.countDocuments({isActive:true,...(provinceCode?{provinceCode}:{})});

    const responses = await SurveyResponse.find(provinceCode?{"part1.provinceCode":provinceCode}:{}).lean();
    // Gom nhóm theo tỉnh
    const provinceMap = new Map<
      string,
      { total: number; valid: number; communes: Set<string> }
    >();

    let totalValid = 0;
    let totalPendingReview = 0;
    let totalExcluded = 0;
    const globalCommunes = new Set<string>();
    const dateMap = new Map<string, number>();

    for (const r of responses) {
      const pCode = r.part1?.provinceCode || "UNKNOWN";
      const cCode = r.part1?.communeCode || "UNKNOWN";
      const status = r.reviewStatus || "VALID";

      if (!provinceMap.has(pCode)) {
        provinceMap.set(pCode, { total: 0, valid: 0, communes: new Set() });
      }
      const pEntry = provinceMap.get(pCode)!;
      pEntry.total += 1;
      pEntry.communes.add(cCode);
      globalCommunes.add(`${pCode}_${cCode}`);

      if (status === "VALID") {
        totalValid += 1;
        pEntry.valid += 1;
      } else if (status === "PENDING_REVIEW") {
        totalPendingReview += 1;
      } else if (status === "EXCLUDED") {
        totalExcluded += 1;
      }

      // Nhóm theo ngày nộp
      const created = r.createdAt ? new Date(r.createdAt) : new Date();
      const dateKey = created.toISOString().slice(5, 10); // MM-DD
      dateMap.set(dateKey, (dateMap.get(dateKey) || 0) + 1);
    }

    // Tạo danh sách tiến độ 34 tỉnh
    const provinceItems: ProvinceProgressItem[] = provinces.map((p) => {
      const entry = provinceMap.get(p.code);
      const total = entry?.total || 0;
      const valid = entry?.valid || 0;
      const communes = entry?.communes.size || 0;
      const rate = Math.min(100, Math.round((total / (p.target || TARGET_PER_PROVINCE)) * 100));

      let status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED" = "NOT_STARTED";
      if (rate >= 100) status = "COMPLETED";
      else if (total > 0) status = "IN_PROGRESS";

      return {
        provinceCode: p.code,
        provinceName: p.name,
        targetRespondents: p.target || TARGET_PER_PROVINCE,
        totalSubmissions: total,
        validSubmissions: valid,
        communesSurveyed: communes,
        completionRate: rate,
        status,
        surveyToken: linkTokens.get(p.code) || "",
      };
    });

    // Sắp xếp theo số lượng phiếu giảm dần
    const sortedProvinces = [...provinceItems].sort(
      (a, b) => b.totalSubmissions - a.totalSubmissions
    );

    const topProvinces = sortedProvinces.slice(0, 8).map((p) => ({
      name: p.provinceName.replace("Tỉnh ", "").replace("Thành phố ", "TP. "),
      submissions: p.totalSubmissions,
    }));

    // Chuẩn bị Daily Timeline (7 ngày gần nhất)
    const dates = Array.from(dateMap.keys()).sort();
    let cumulative = 0;
    const dailyTimeline = dates.map((date) => {
      const count = dateMap.get(date) || 0;
      cumulative += count;
      return {
        date,
        submissions: count,
        cumulative,
      };
    });

    const totalSubmissions = responses.length;
    const totalTarget = provinces.reduce((sum,p)=>sum+(p.target||TARGET_PER_PROVINCE),0);
    const nationalRate = totalTarget > 0 ? Math.round((totalSubmissions / totalTarget) * 100) : 0;

    return {
      totalTarget,
      totalSubmissions,
      totalValid,
      totalPendingReview,
      totalExcluded,
      totalCommunesSurveyed: globalCommunes.size,
      totalCommunesNationwide: TOTAL_COMMUNES_NATIONWIDE,
      nationalCompletionRate: nationalRate,
      provinces: provinceItems,
      dailyTimeline,
      topProvinces,
    };
  }

}
