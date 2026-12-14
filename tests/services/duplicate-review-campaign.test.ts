
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { SurveyResponse } from "../../src/models/SurveyResponse";
import { DuplicateDetectionService } from "../../src/services/duplicate-detection.service";

const testDb = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/khaosat_admin_demo_20261123_tests";
const uri = new URL(testDb);
assert.ok(["127.0.0.1", "localhost"].includes(uri.hostname) && uri.pathname === "/khaosat_admin_demo_20261123_tests");
process.env.MONGODB_URI = testDb;
const currentCampaign = new Types.ObjectId();
const otherCampaign = new Types.ObjectId();
const linkId = new Types.ObjectId();
const hash = "role-review-test-" + randomUUID();
const fixtureIds = [new Types.ObjectId(), new Types.ObjectId(), new Types.ObjectId()];

async function run() {
  await mongoose.connect(testDb);
  const other = {
    businessHash: hash, linkId, schemaVersion: "3.3",
    part1: {
      provinceCode: "24", provinceName: "Địa bàn kiểm thử", communeCode: "00001",
      communeName: "Xã kiểm thử", agencyCode: "UBND", agencyName: "Cơ quan kiểm thử",
      positionCode: "CHUYEN_VIEN", positionTitle: "Chuyên viên", capacities: ["CAN_BO"], experienceYears: "GT_3" as const,
    },
    part2: { workgroupStatuses: [] }, part4: { preferredFormats: [] },
  };
  try {
    await SurveyResponse.create([
      { ...other, _id: fixtureIds[0], campaignId: currentCampaign, reviewStatus: "VALID", submittedAt: new Date("2026-11-01T09:00:00Z") },
      { ...other, _id: fixtureIds[1], campaignId: currentCampaign, isSuspectedDuplicate: true,
        duplicateGroupId: String(fixtureIds[0]), reviewStatus: "PENDING_REVIEW", submittedAt: new Date("2026-11-01T09:05:00Z") },
      { ...other, _id: fixtureIds[2], campaignId: otherCampaign, isSuspectedDuplicate: true,
        reviewStatus: "PENDING_REVIEW", submittedAt: new Date("2026-11-01T09:07:00Z") },
    ]);
    const [group] = await DuplicateDetectionService.getDuplicateGroups({ campaignId: String(currentCampaign), reviewStatus: "PENDING_REVIEW" });
    assert.equal(group.count, 2);
    assert.deepEqual(group.responses.map(response => response._id), fixtureIds.slice(0,2).map(String));
    assert.equal(group.responses[0].reviewStatus, "VALID");
    assert.equal(group.responses[1].reviewStatus, "PENDING_REVIEW");
    const found = (await DuplicateDetectionService.getDuplicateGroups()).filter(item => item.businessHash === hash);
    assert.deepEqual(found.map(item => ({ campaignId: item.campaignId, count: item.count })), [
      { campaignId: String(currentCampaign), count: 2 },
    ]);
    const school = { id: String(new Types.ObjectId()), role: 'SCHOOL_VIEWER' as const };
    const department = { id: String(new Types.ObjectId()), role: 'TECHNICAL_ADMIN' as const };
    const target = String(fixtureIds[1]);
    const first = await DuplicateDetectionService.makeDecision(target, 'EXCLUDED', 'Trường xác minh phiếu nộp lại', school, 0);
    assert.equal(first.revision, 1);
    await assert.rejects(DuplicateDetectionService.makeDecision(target, 'VALID', 'Sửa', school, 1), { status: 403 });
    await assert.rejects(DuplicateDetectionService.makeDecision(target, 'VALID', 'Bản cũ', department, 0), { status: 409 });
    await assert.rejects(DuplicateDetectionService.makeDecision(target, 'VALID', '  ', department, 1), { status: 400 });
    const correction = await DuplicateDetectionService.makeDecision(target, 'VALID', 'Cục xác minh đây là phiếu của người khác', department, 1);
    assert.equal(correction.revision, 2);
    assert.equal(correction.override, true);
    const record = await SurveyResponse.findById(target).lean();
    assert.deepEqual(record?.reviewHistory?.map(entry => [entry.actorRole,entry.previousStatus,entry.decision]), [
      ['SCHOOL_VIEWER','PENDING_REVIEW','EXCLUDED'], ['TECHNICAL_ADMIN','EXCLUDED','VALID'],
    ]);
    assert.equal(record?.reviewStatus, 'VALID');
    assert.equal(record?.exclusionReason, null);
    await assert.rejects(DuplicateDetectionService.makeDecision(String(fixtureIds[2]), 'VALID', 'Nhóm chưa đủ phiếu', department, 0), { status: 404 });
    assert.equal((await SurveyResponse.findById(fixtureIds[2]).lean())?.reviewStatus, 'PENDING_REVIEW');
    const parallel = await Promise.allSettled([
      DuplicateDetectionService.makeDecision(String(fixtureIds[0]), 'VALID', 'Kiểm tra xử lý đồng thời', school, 0),
      DuplicateDetectionService.makeDecision(String(fixtureIds[0]), 'EXCLUDED', 'Kiểm tra phiên bản đồng thời', school, 0),
    ]);
    assert.equal(parallel.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(await SurveyResponse.countDocuments({ _id: { $in: fixtureIds } }), 3);
    console.log('PASS: Trường chốt, Cục sửa, bản cũ/chưa đủ phiếu bị chặn, lịch sử và phiếu gốc còn đủ.');
  } finally {
    await SurveyResponse.deleteMany({ _id: { $in: fixtureIds } });
    await mongoose.disconnect();
  }
}
run().catch(error => { console.error(error instanceof Error ? error.message : "Kiểm thử thất bại"); process.exitCode = 1; });
