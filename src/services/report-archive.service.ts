import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import AdmZip from "adm-zip";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { AnalyticsAggregationService, type AnalyticsFilter } from "./analytics-aggregation.service";
import { ExcelExportService } from "./excel-export.service";

async function archiveBucket() {
  await connectToDatabase();
  const db = mongoose.connection.db;
  if (!db) throw Error("Chưa kết nối kho lưu báo cáo.");
  return new mongoose.mongo.GridFSBucket(db, { bucketName: "reportArchives" });
}

export async function archiveReport(scope: { filter: AnalyticsFilter; label: string; campaignTitle?: string }, actor: string) {
  const sample = await AnalyticsAggregationService.loadSample(scope.filter);
  const tables = await AnalyticsAggregationService.generateAllTables(scope.filter, sample);
  const workbook = await ExcelExportService.generateWorkbookBuffer(tables, {
    mode: "INTERNAL", provinceName: scope.label, campaignTitle: scope.campaignTitle,
  });
  const answers = [...sample.valid, ...sample.excluded].map(row => ({
    id: String(row._id), schemaVersion: row.schemaVersion, configurationHash: row.configurationHash,
    status: row.reviewStatus, reviewRevision: row.reviewRevision ?? 0, outOfScope: row.isOutOfScope,
  }));
  const date = tables.generatedAt.toISOString();
  const archive = new AdmZip();
  archive.addFile("Bao_cao_B1_B6.xlsx", workbook);
  archive.addFile("Can_cu_phieu.json", Buffer.from(JSON.stringify({ date, scope, actor, answers }, null, 2)));
  const bucket = await archiveBucket();
  const filename = `Ky_bao_cao_B1_B6_${date.replaceAll(":", "-")}.zip`;
  const upload = bucket.openUploadStream(filename, {
    metadata: { scope: scope.label, filter: scope.filter, campaignTitle: scope.campaignTitle, actor, valid: sample.valid.length, excluded: sample.excluded.length },
  });
  try {
    await pipeline(Readable.from([archive.toBuffer()]), upload);
  } catch (error) {
    await upload.abort().catch(() => undefined);
    throw error;
  }
  return { id: String(upload.id), filename };
}

export async function listReportArchives(page=1, campaign="", province="", date="") {
  const bucket = await archiveBucket();
  const start = date ? new Date(date+"T00:00:00+07:00") : null;
  const rows = await bucket.find({
    ...(campaign ? {"metadata.campaignTitle":{$regex:campaign.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),$options:"i"}} : {}),
    ...(province ? {"metadata.filter.provinceCode":province} : {}),
    ...(start ? {uploadDate:{$gte:start,$lt:new Date(+start+86400000)}} : {})
  }).sort({ uploadDate: -1, _id: -1 }).skip((page-1)*20).limit(21).toArray();
  return rows.map(row => ({
    id: String(row._id), actor: row.metadata?.actor, filename: row.filename, savedAt: row.uploadDate,
    scope: row.metadata?.scope, campaignTitle: row.metadata?.campaignTitle,
    valid: row.metadata?.valid, excluded: row.metadata?.excluded,
  }));
}

export async function readReportArchive(id: string) {
  const bucket = await archiveBucket();
  const _id = new mongoose.mongo.ObjectId(id);
  const item = await bucket.find({ _id }).next();
  if (!item) return null;
  return { filename: item.filename, length: item.length, stream: Readable.toWeb(bucket.openDownloadStream(_id)) as ReadableStream<Uint8Array> };
}
