import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import AdmZip from "adm-zip";
import ExcelJS from "exceljs";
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
import { GET as listUsers, POST as createUser } from "@/app/api/admin/users/route";
import { GET as smtp } from "@/app/api/admin/users/smtp-settings/route";
import { GET as listProposals, POST as createProposal } from "@/app/api/admin/training-proposals/route";
import { PUT as updateProposal } from "@/app/api/admin/training-proposals/[id]/route";
import { PATCH as approve } from "@/app/api/admin/training-proposals/[id]/approve/route";
import { GET as docx } from "@/app/api/admin/training-proposals/[id]/docx/route";
import { GET as analytics } from "@/app/api/admin/analytics/tables/route";
import { POST as generateProposal } from "@/app/api/admin/training-proposals/generate/route";
import { GET as previewQuestions } from "@/app/api/admin/questions/preview/route";
import { GET as previewCatalogSync } from "@/app/api/admin/administrative-units/sync/route";
import { GET as progress } from "@/app/api/admin/progress/route";
import { GET as excel } from "@/app/api/admin/export/excel/route";
import { GET as raw } from "@/app/api/admin/export/raw-data/route";
import { GET as listArchives, POST as saveArchive } from "@/app/api/admin/export/archives/route";
import { GET as downloadArchive } from "@/app/api/admin/export/archives/[id]/route";

test("Quy tắc demo đã duyệt trên MongoDB và route handlers thật", async () => {
  const uri = new URL(process.env.MONGODB_URI ?? "");
  assert.ok(["127.0.0.1", "localhost"].includes(uri.hostname));
  assert.equal(uri.pathname, "/khaosat_admin_demo_20261123_tests");
  assert.ok(process.env.AUTH_SECRET);
  const nonce = randomBytes(5).toString("hex");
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
    const [school, technical, local] = await Promise.all(["demo_truong", "demo_cuc", "demo_bacninh"].map(session));
    const { linkMeta, schemaData } = await getPublicSurveyData("pilot_dot-1-2026_p24");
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
    const submitPath = "/api/public/survey/submit";
    assert.equal((await submit(make(submitPath, "POST", undefined, { ...survey, part1: { ...survey.part1, provinceCode: "01" } }))).status, 400);
    assert.equal((await submit(make(submitPath, "POST", undefined, { ...survey, part1: { ...survey.part1, communeCode: "99999" } }))).status, 400);
    assert.equal((await submit(make(submitPath, "POST", undefined, { ...survey, schemaVersion: "3.2" }))).status, 400);
    const unmapped = ALL_WORKGROUP_IDS.find(group => !mapped.groupIds.includes(group));
    assert.ok(unmapped);
    assert.equal((await submit(make(submitPath, "POST", undefined, {
      ...survey,
      part2: { workgroupStatuses: { ...survey.part2.workgroupStatuses, [unmapped]: "CHI_PHOI_HOP" } },
    }))).status, 400);
    const [attemptA, attemptB] = await Promise.all([
      submit(make(submitPath, "POST", undefined, survey)),
      submit(make(submitPath, "POST", undefined, survey)),
    ]);
    assert.deepEqual([attemptA.status, attemptB.status].sort(), [200, 201]);
    const [valid, repeated] = attemptA.status === 201 ? [attemptA, attemptB] : [attemptB, attemptA];
    assert.equal(valid.status, 201, await valid.clone().text());
    const savedId = (await valid.json()).data.responseId;
    assert.equal((await repeated.json()).data.responseId, savedId);
    const retry = await submit(make(submitPath, "POST", undefined, survey));
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).data.responseId, savedId);
    assert.equal(await SurveyResponse.countDocuments({ submissionId: survey.submissionId }), 1);
    const saved = await SurveyResponse.findById(savedId).lean();
    assert.ok(saved);
    assert.equal(saved?.originalSubmission?.part1.communeCode, commune.code);
    assert.match(saved?.configurationHash ?? "", /^[a-f0-9]{64}$/);

    const usersPath = "/api/admin/users";
    const account = {
      username: "unitqa_" + nonce, password: "DemoTest@" + nonce, email: "unitqa_" + nonce + "@example.invalid",
      fullName: "Tài khoản kiểm thử", organization: "Đơn vị minh họa", role: "LOCAL_COORDINATOR",
      assignedProvinceCodes: ["24"], sendWelcomeEmail: false,
    };
    assert.equal((await listUsers(make(usersPath, "GET", school))).status, 403);
    assert.equal((await smtp(make(usersPath + "/smtp-settings", "GET", school))).status, 403);
    assert.equal((await createUser(make(usersPath, "POST", school, { ...account, assignedProvinceCodes: ["01"] }))).status, 403);
    const createdAccount = await createUser(make(usersPath, "POST", school, account));
    assert.equal(createdAccount.status, 201, await createdAccount.clone().text());

    const proposalsPath = "/api/admin/training-proposals";
    const proposal = {
      provinceCode: "24", provinceName: linkMeta.provinceName, campaignCode: linkMeta.campaignCode,
      schemaVersion: schemaData.version, title: "Đề xuất test " + nonce, proposalDate: new Date().toISOString(),
      item1_meta: { provinceName: linkMeta.provinceName, proposalDate: "12/12/2026", schemaVersion: schemaData.version },
      item2_dataBasis: { totalRespondents: 9, totalCommunes: 2, validCount: 9, excludedCount: 0, outOfScopeCount: 4 },
      item3_proposedTopics: [], item4_selectionReasons: "Nội dung làm việc nội bộ", item5_capacityGapAnalysis: "Nội dung phân tích nội bộ",
      item6_suggestedFormats: ["Tập trung"], item7_timingAndDuration: "02 ngày", item8_noChanceModule: "",
      item9_smallGroupStrategy: "", item10_institutionalRecommendations: "", item11_legalDisclaimer: "Minh họa kiểm thử",
    };
    const created = await createProposal(make(proposalsPath, "POST", school, proposal));
    assert.equal(created.status, 201, await created.clone().text());
    const draft = (await created.json()).data;
    assert.equal(draft.status, "DRAFT");
    const params = { params: Promise.resolve({ id: draft._id }) };
    const downloadPath = proposalsPath + "/" + draft._id + "/docx";
    assert.equal((await docx(make(downloadPath, "GET", local), params)).status, 404);
    const draftWord = await docx(make(downloadPath, "GET", school), params);
    assert.equal(draftWord.status, 200);
    assert.match(new AdmZip(Buffer.from(await draftWord.arrayBuffer())).readAsText("word/document.xml"), /BẢN DỰ THẢO/);
    const reviewPath = proposalsPath + "/" + draft._id + "/approve";
    const reviewed = await approve(make(reviewPath, "PATCH", school, { updatedAt: draft.updatedAt }), params);
    assert.equal(reviewed.status, 200, await reviewed.clone().text());
    const approved = (await reviewed.json()).data;
    assert.equal(approved.item12_approval.approvedByRole, "SCHOOL_VIEWER");
    assert.equal((await approve(make(reviewPath, "PATCH", technical, { updatedAt: approved.updatedAt }), params)).status, 409);
    const visible = (await (await listProposals(make(proposalsPath, "GET", local))).json()).data;
    const published = visible.find((item: { _id: string }) => item._id === draft._id);
    assert.ok(published);
    assert.equal(published.item2_dataBasis, undefined);
    const approvedWord = await docx(make(downloadPath, "GET", local), params);
    assert.equal(approvedWord.status, 200);
    assert.doesNotMatch(new AdmZip(Buffer.from(await approvedWord.arrayBuffer())).readAsText("word/document.xml"), /Nội dung phân tích nội bộ/);

    const detailPath = proposalsPath + "/" + draft._id;
    const edited = await updateProposal(make(detailPath, "PUT", school, { ...proposal, title: proposal.title + " (sửa)" }), params);
    assert.equal(edited.status, 200, await edited.clone().text());
    const newDraft = (await edited.json()).data;
    assert.equal(newDraft.status, "DRAFT");
    assert.equal((await docx(make(downloadPath, "GET", local), params)).status, 404);
    const departmentApproval = await approve(make(reviewPath, "PATCH", technical, { updatedAt: newDraft.updatedAt }), params);
    assert.equal(departmentApproval.status, 200, await departmentApproval.clone().text());
    assert.equal((await departmentApproval.json()).data.item12_approval.approvedByRole, "TECHNICAL_ADMIN");
    assert.equal((await docx(make(downloadPath, "GET", local), params)).status, 200);

    const scope = "?provinceCode=24&campaignId=" + linkMeta.campaignId;
    const scopedProgress = await progress(make("/api/admin/progress" + scope, "GET", local));
    assert.equal(scopedProgress.status, 200, await scopedProgress.clone().text());
    assert.equal((await scopedProgress.json()).data.provinces[0].code, "24");
    const draftCampaign = await Campaign.findOne({ status: "DRAFT" }).select("_id").lean();
    if (draftCampaign) {
      assert.equal((await progress(make("/api/admin/progress?campaignId=" + draftCampaign._id, "GET", local))).status, 403);
    }
    const report = await analytics(make("/api/admin/analytics/tables" + scope, "GET", local));
    assert.equal(report.status, 200, await report.clone().text());
    const publishedReport = (await report.json()).data;
    const generated = await generateProposal(make(proposalsPath + "/generate", "POST", school, {
      provinceCode: "24", campaignCode: linkMeta.campaignCode,
    }));
    assert.equal(generated.status, 200, await generated.clone().text());
    const safeDraft = (await generated.json()).data;
    const basis = safeDraft.item2_dataBasis;
    const countLabel = basis.validCount === null ? "Ẩn để bảo vệ nhóm nhỏ" : basis.validCount.toLocaleString("vi-VN");
    assert.equal(countLabel, publishedReport.sample.valid);
    assert.ok(basis.capturedAt);
    const previewPath = "/api/admin/questions/preview?version=3.3&provinceCode=24";
    assert.equal((await previewQuestions(make(previewPath, "GET", school))).status, 403);
    const preview = await previewQuestions(make(previewPath, "GET", technical));
    assert.equal(preview.status, 200, await preview.clone().text());
    assert.equal((await preview.json()).data.linkMeta.token, "");
    const syncPreview = "/api/admin/administrative-units/sync";
    assert.equal((await previewCatalogSync(make(syncPreview, "GET", school))).status, 403);
    assert.equal((await previewCatalogSync(make(syncPreview, "GET", technical))).status, 200);
    const file = await excel(make("/api/admin/export/excel" + scope, "GET", local));
    assert.equal(file.status, 200, await file.clone().text());
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await file.arrayBuffer());
    assert.equal(workbook.worksheets.length, 6);
    const excelCounts = workbook.getWorksheet("B1")!.getRow(4).values;
    assert.ok(Array.isArray(excelCounts));
    assert.deepEqual(excelCounts.slice(1), Object.values(publishedReport.sample));
    const evidencePath = "/api/admin/export/raw-data" + scope;
    assert.equal((await raw(make(evidencePath, "GET", local))).status, 403);
    const evidence = await raw(make(evidencePath, "GET", technical));
    assert.equal(evidence.status, 200);
    const evidenceBook = new ExcelJS.Workbook();
    await evidenceBook.xlsx.load(await evidence.arrayBuffer());
    const evidenceSheet = evidenceBook.getWorksheet("CanCu_Phieu");
    assert.ok(evidenceSheet);
    let foundOriginal = false;
    evidenceSheet.eachRow(row => {
      if (row.getCell(1).text === savedId && row.getCell(4).text === saved.configurationHash) foundOriginal = true;
    });
    assert.ok(foundOriginal);

    const archivePath = "/api/admin/export/archives";
    assert.equal((await listArchives(make(archivePath, "GET", school))).status, 403);
    const archive = await saveArchive(make(archivePath + scope, "POST", technical));
    assert.equal(archive.status, 201, await archive.clone().text());
    const archiveId = (await archive.json()).data.id;
    const archiveParams = { params: Promise.resolve({ id: archiveId }) };
    const archived = await downloadArchive(make(archivePath + "/" + archiveId, "GET", technical), archiveParams);
    assert.equal(archived.status, 200, await archived.clone().text().then(text => text.slice(0, 100)));
    const downloaded = Buffer.from(await archived.arrayBuffer());
    const zip = new AdmZip(downloaded);
    assert.ok(zip.getEntry("Bao_cao_B1_B6.xlsx"));
    const manifest = JSON.parse(zip.readAsText("Can_cu_phieu.json"));
    assert.ok(manifest.answers.length > 0);
    if (saved.reviewStatus === "VALID") {
      assert.ok(manifest.answers.some((answer: { id: string }) => answer.id === savedId));
    }
    const again = await downloadArchive(make(archivePath + "/" + archiveId, "GET", technical), archiveParams);
    assert.deepEqual(Buffer.from(await again.arrayBuffer()), downloaded);
  } finally {
    await mongoose.disconnect();
  }
});
