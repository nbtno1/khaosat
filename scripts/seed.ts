import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import fs from "fs";
import path from "path";
import { z } from "zod";
import provinceCatalog from "../src/data/real-provinces.json";
import communeCatalog from "../src/data/real-communes.json";
import { Province } from "../src/models/Province";
import { Commune } from "../src/models/Commune";

// Import Models
import { SurveySchemaConfig } from "../src/models/SurveySchemaConfig";
import { BenchmarkMatrix } from "../src/models/BenchmarkMatrix";
import { PositionWorkgroupsMapping } from "../src/models/PositionWorkgroupsMapping";
import { User } from "../src/models/User";

import { SurveyLink } from "../src/models/SurveyLink";

const setup = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
  APP_PUBLIC_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  BOOTSTRAP_ADMIN_USERNAME: z.string().trim().min(3).max(60).optional(),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(16).refine(value => Buffer.byteLength(value) <= 72).optional(),
});
const provinces = provinceCatalog.dong;
const communes = communeCatalog.dong;

async function main() {
  console.log("=================================================");
  console.log("   KHAOSAT SEED SCRIPT (v3.3) — SPEC-DRIVEN     ");
  console.log("=================================================");
  const parsed = setup.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== "")));
  if (!parsed.success) throw new Error("Cấu hình seed không hợp lệ: " + parsed.error.issues.map(issue => issue.path.join(".")).join(", "));
  const config = parsed.data;
  const appUrl = config.APP_PUBLIC_URL || config.NEXT_PUBLIC_APP_URL;
  if (!appUrl) throw new Error("Cần cấu hình APP_PUBLIC_URL trước khi seed.");
  const url = new URL(appUrl);
  if (!["https:", "http:"].includes(url.protocol) || url.pathname !== "/" || url.username || url.password || url.search || url.hash) {
    throw new Error("APP_PUBLIC_URL phải là địa chỉ gốc của ứng dụng.");
  }
  if (process.env.NODE_ENV === "production" && (url.protocol !== "https:" || ["localhost","127.0.0.1"].includes(url.hostname))) {
    throw new Error("Production yêu cầu APP_PUBLIC_URL HTTPS.");
  }
  await mongoose.connect(config.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const existingAdmin = await User.findOne({ role: "TECHNICAL_ADMIN", isActive: true });
  if (!existingAdmin && (!config.BOOTSTRAP_ADMIN_USERNAME || !config.BOOTSTRAP_ADMIN_EMAIL || !config.BOOTSTRAP_ADMIN_PASSWORD)) {
    throw new Error("DB chưa có quản trị viên Cục. Cần cấu hình ba biến BOOTSTRAP_ADMIN trước khi seed.");
  }
  const provinceCodes = provinces.map(item => item.ma_tinh);
  if (new Set(provinceCodes).size !== 34 || provinces.length !== 34 || communes.length !== 3321 ||
      new Set(communes.map(item => item.ma_xa)).size !== 3321 ||
      communes.some(item => !provinceCodes.includes(item.ma_tinh))) {
    throw new Error("Danh mục nguồn không đủ 34 tỉnh và 3.321 xã hoặc có mã không hợp lệ.");
  }
  await Promise.all([Province.init(), Commune.init()]);
  const fullName = new Map(provinces.map(item => [item.ma_tinh, item.ten_day_du]));
  await Province.bulkWrite(provinces.map(item => ({ updateOne: {
    filter: { provinceCode: item.ma_tinh },
    update: { $setOnInsert: { provinceCode: item.ma_tinh, name: item.ten, fullName: item.ten_day_du,
      type: item.loai, communeCount: item.so_don_vi_cap_xa, isActive: true } },
    upsert: true,
  } })));
  await Commune.bulkWrite(communes.map(item => ({ updateOne: {
    filter: { communeCode: item.ma_xa },
    update: { $setOnInsert: { communeCode: item.ma_xa, name: item.ten, type: item.loai,
      provinceCode: item.ma_tinh, provinceName: fullName.get(item.ma_tinh), isActive: true } },
    upsert: true,
  } })));
  const [provinceCount, communeCount] = await Promise.all([
    Province.countDocuments({ provinceCode: { $in: provinceCodes } }),
    Commune.countDocuments({ communeCode: { $in: communes.map(item => item.ma_xa) } }),
  ]);
  if (provinceCount !== 34 || communeCount !== 3321) throw new Error("Danh mục DB chưa được nạp đầy đủ.");
  console.log(`[1/6] Đã xác minh ${provinceCount} tỉnh và ${communeCount} xã.`);

  // 1. SurveySchemaConfig (v3.3)
  console.log("\n[2/6] Nạp SurveySchemaConfig phiên bản 3.3...");
  const schemaPath = path.join(__dirname, "../src/data/seed-schema-3.3.json");
  const schemaData = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
  
  await SurveySchemaConfig.findOneAndUpdate(
    { version: schemaData.version },
    { $setOnInsert: {
      version: schemaData.version,
      isApproved: true,
      approvedAt: new Date("2026-11-14"),
      approvedBy: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
      workgroups: schemaData.workgroups,
      roles: schemaData.roles,
      difficulties: schemaData.difficulties,
      learningFormats: schemaData.learningFormats,
      sections: schemaData.sections,
    } },
    { upsert: true, returnDocument: "after" }
  );
  console.log(`  -> Đã nạp thành công Schema v${schemaData.version} (16 nhóm việc, 4 vai trò, 7 khó khăn, 5 hình thức học).`);

  // 2. BenchmarkMatrix
  console.log("\n[3/6] Nạp BenchmarkMatrix (64 mức chuẩn theo Thuyết minh Phần II.B)...");
  const benchmarkPath = path.join(__dirname, "../src/data/seed-benchmark-matrix.json");
  const benchmarkData = JSON.parse(fs.readFileSync(benchmarkPath, "utf-8"));

  let bmCount = 0;
  for (const bm of benchmarkData) {
    await BenchmarkMatrix.findOneAndUpdate(
      {
        schemaVersion: bm.schemaVersion,
        workgroupId: bm.workgroupId,
        roleId: bm.roleId,
      },
      { $setOnInsert: {
        schemaVersion: bm.schemaVersion,
        workgroupId: bm.workgroupId,
        roleId: bm.roleId,
        requiredLevel: bm.requiredLevel,
        rationale: bm.rationale,
      } },
      { upsert: true }
    );
    bmCount++;
  }
  console.log(`  -> Đã nạp thành công ${bmCount} mục Benchmark Matrix.`);

  // 3. PositionWorkgroupsMapping
  console.log("\n[4/6] Nạp PositionWorkgroupsMapping (40 cấu hình vị trí - nhóm việc gợi ý)...");
  const posPath = path.join(__dirname, "../src/data/seed-position-mappings.json");
  const posData = JSON.parse(fs.readFileSync(posPath, "utf-8"));

  let posCount = 0;
  for (const pos of posData) {
    await PositionWorkgroupsMapping.findOneAndUpdate(
      {
        schemaVersion: pos.schemaVersion,
        agencyCode: pos.agencyCode,
        positionCode: pos.positionCode,
      },
      { $setOnInsert: {
        schemaVersion: pos.schemaVersion,
        agencyCode: pos.agencyCode,
        agencyName: pos.agencyName,
        positionCode: pos.positionCode,
        positionTitle: pos.positionTitle,
        suggestedWorkgroupIds: pos.suggestedWorkgroupIds,
        commonRoleId: pos.commonRoleId,
        estimatedMinutes: pos.estimatedMinutes,
      } },
      { upsert: true }
    );
    posCount++;
  }
  console.log(`  -> Đã nạp thành công ${posCount} cấu hình Position Mappings.`);

  // 4. Default Admin User
  console.log("\n[5/6] Khởi tạo tài khoản Quản trị viên (admin)...");
  if (!existingAdmin) await User.create({
      username: config.BOOTSTRAP_ADMIN_USERNAME?.toLowerCase(),
      email: config.BOOTSTRAP_ADMIN_EMAIL?.toLowerCase(),
      passwordHash: await bcrypt.hash(config.BOOTSTRAP_ADMIN_PASSWORD!, 10),
      fullName: "Quản trị viên Hệ thống",
      organization: "Kiểm toán nhà nước",
      role: "TECHNICAL_ADMIN",
      assignedProvinceCodes: [],
      isActive: true,
  });
  console.log("  -> Đã xác minh tài khoản quản trị Cục.");

  // Production starts without a published campaign. Existing data is never rewritten.
  const [allProvinces,allCommunes] = await Promise.all([Province.find({isActive:true}).lean(), Commune.find({isActive:true}).lean()]);
  const names = new Map(allProvinces.map(p=>[p.provinceCode,p.fullName]));
  const locations = new Map(allCommunes.map(c=>[c.communeCode,c.provinceCode]));
  if (names.size !== provinces.length || locations.size !== communes.length ||
      provinces.some(p=>names.get(p.ma_tinh)!==p.ten_day_du) ||
      communes.some(c=>locations.get(c.ma_xa)!==c.ma_tinh)) throw Error("Địa bàn cũ chưa khớp danh mục. Dừng để đối soát.");
  const oldLinks = await SurveyLink.find().select("provinceCode provinceName").lean();
  if(oldLinks.some(l=>names.get(l.provinceCode)!==l.provinceName)) throw Error("Có liên kết cũ khác địa bàn. Giữ nguyên để đối soát.");
  console.log("[6/6] Cục tạo đợt nháp và chọn tỉnh trên trang Đợt khảo sát.");

  console.log("\n=================================================");
  console.log("   HOÀN THÀNH NẠP DỮ LIỆU SEED (v3.3) THÀNH CÔNG! ");
  console.log("=================================================");

}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "[URI MongoDB]") : "Lỗi không xác định";
  console.error("Khởi tạo dữ liệu thất bại.", message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
