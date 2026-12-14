import assert from "node:assert/strict";
import { isSameRequestOrigin } from "../../src/lib/request-origin";
import { randomBytes } from "node:crypto";
import {
  canAccessAdmin,
  resolveProvinceScope,
  type AdminResource,
} from "../../src/lib/admin-policy";
import {
  publishPartition,
  publishAnalytics,
  HIDDEN,
} from "../../src/services/admin-report.service";
import {
  signSessionToken,
  verifySessionToken,
  hasPermission,
  secureSessionCookie,
} from "../../src/lib/auth";
import { encryptSecret, decryptSecret, maskEmailUser } from "../../src/services/email.service";
import {
  buildDefaultProvinceAgencies,
  summarizeAgencyCustomizations,
  filterActiveSurveyAgencies,
} from "../../src/lib/survey-part1-catalog";
import { checkSurveyWindow } from "../../src/lib/survey-window";

assert.ok(isSameRequestOrigin("http://localhost:3001", "localhost:3001", "http:"));
assert.ok(isSameRequestOrigin("http://[::1]:3001", "[::1]:3001", "http:"));
assert.ok(isSameRequestOrigin("https://survey.example", "survey.example:443", "https:"));
assert.ok(!isSameRequestOrigin("http://outside.invalid", "localhost:3001", "http:"));
assert.ok(!isSameRequestOrigin("http://survey.example", "survey.example", "https:"));
assert.ok(isSameRequestOrigin("https://khaosat.sav.gov.vn", "khaosat.sav.gov.vn", "http:", "https"));
assert.ok(!isSameRequestOrigin("http://khaosat.sav.gov.vn", "khaosat.sav.gov.vn", "http:", "https"));
assert.ok(!isSameRequestOrigin("null", "localhost:3001", "http:"));

const resources: AdminResource[] = [
  "progress",
  "analytics",
  "campaigns",
  "duplicates",
  "proposals",
  "catalog",
  "questions",
  "users",
  "usersPage",
  "smtp",
  "reportArchives",
  "guide",
  "logs",
  "export",
  "campaignOverview",
  "duplicateOverview",
  "duplicateDecision",
  "catalogBrowse",
];

let assertions = 6;
function check(ok: boolean) {
  assert.ok(ok);
  assertions++;
}

for (const role of ["TECHNICAL_ADMIN", "SCHOOL_VIEWER", "LOCAL_COORDINATOR"] as const) {
  for (const resource of resources) {
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      const expected =
        role === "TECHNICAL_ADMIN" ||
        (role === "SCHOOL_VIEWER" && resource === "duplicateDecision" && method === "PATCH") ||
        (role === "SCHOOL_VIEWER" && resource === "users" && method === "POST") ||
        (role === "SCHOOL_VIEWER" && resource === "usersPage" && method === "GET") ||
        (role === "SCHOOL_VIEWER" &&
          resource === "proposals" &&
          ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) ||
        (method === "GET" &&
          (["progress", "analytics", "proposals", "guide", "export"].includes(resource) ||
            (role === "SCHOOL_VIEWER" &&
              ["campaignOverview", "duplicateOverview", "catalogBrowse"].includes(resource))));
      check(canAccessAdmin(role, resource, method) === expected);
    }
  }
}

assert.throws(() => resolveProvinceScope("LOCAL_COORDINATOR", []));
assertions++;
assert.throws(() => resolveProvinceScope("LOCAL_COORDINATOR", ["24"], "01"));
assertions++;
check(resolveProvinceScope("LOCAL_COORDINATOR", ["24"]) === "24");
check(resolveProvinceScope("SCHOOL_VIEWER", [], undefined) === undefined);
check(!hasPermission("SCHOOL_VIEWER", "VIEW_RAW_DATA"));
check(!hasPermission("LOCAL_COORDINATOR", "EXPORT_LOCAL_EXCEL"));
check(publishPartition([2, 10, 0, 20]).join("|") === [HIDDEN, HIDDEN, "0", "20"].join("|"));
check(publishPartition([0, 5, 20]).join("|") === "0|5|20");

const safe = publishAnalytics(
  {
    rawSecret: 91371,
    b3: {
      rows: [
        {
          workgroupId: "N01",
          workgroupTitle: "Nhóm thử",
          roleId: "DIRECT",
          denominator: 20,
          requiredLevel: 3,
          level1: { count: 2, percentage: 10 },
          level2: { count: 8 },
          level3: { count: 10 },
          level4: { count: 0 },
          deficient: { count: 10 },
          gap1: { count: 8 },
          gap2: { count: 2 },
          gap3: { count: 0 },
        },
      ],
    },
    b5: {
      rows: [
        {
          workgroupId: "N01",
          workgroupTitle: "Nhóm",
          difficultyId: "D1",
          difficultyTitle: "Khó khăn",
          doingDenominator: 20,
          count: 10,
        },
      ],
    },
  },
  "Bắc Ninh"
);
const row = safe.sections.find((s) => s.id === "b3")!.rows[0];
check(row.cells.slice(3).every((c) => c === HIDDEN));
check(!JSON.stringify(safe).includes("91371"));
check(safe.sections.find((s) => s.id === "b5")!.rows[0].cells.join("|") === "20|10|50%");

const smallRoot = publishAnalytics(
  {
    b1: {
      totalIncluded: 6,
      totalExcluded: 0,
      agencyRows: [{ agencyName: "Cơ quan", validCount: 6, outOfScopeCount: 2 }],
    },
    b2: { denominator: 4, rows: [] },
  },
  "Test"
);
check(smallRoot.sections[0].rows[0].cells.every((c) => c === HIDDEN));

const cookieEnv = {
  NODE_ENV: process.env.NODE_ENV,
  ADMIN_DEMO_LOCAL: process.env.ADMIN_DEMO_LOCAL,
  MONGODB_URI: process.env.MONGODB_URI,
};
Object.assign(process.env, {
  NODE_ENV: "production",
  ADMIN_DEMO_LOCAL: "true",
  MONGODB_URI: "mongodb://127.0.0.1:27017/khaosat_admin_demo_20261123",
});
check(!secureSessionCookie());
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/real_database";
check(secureSessionCookie());
for (const [key, value] of Object.entries(cookieEnv)) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

const previous = process.env.AUTH_SECRET;
process.env.AUTH_SECRET = randomBytes(48).toString("hex");
const payload = {
  userId: "012345678901234567890123",
  username: "test",
  fullName: "Test",
  email: "test@example.invalid",
  role: "LOCAL_COORDINATOR" as const,
  organization: "Demo",
  assignedProvinceCodes: ["24"],
  sessionVersion: 3,
};
const token = signSessionToken(payload);
check(verifySessionToken(token)?.sessionVersion === 3);
check(verifySessionToken(token + ".extra") === null);
check(verifySessionToken(token.slice(0, -4) + "bad!") == null);
check(verifySessionToken(signSessionToken(payload, -1)) === null);

// Step 3A: Email secret encryption & masking checks
process.env.SMTP_ENCRYPTION_KEY = "test-only-key-for-encryption-separate-from-the-auth-secret";
const cipherText = encryptSecret("abcd efgh ijkl mnop");
check(cipherText !== "abcd efgh ijkl mnop" && decryptSecret(cipherText) === "abcd efgh ijkl mnop");
check(maskEmailUser("truongdtbd@gmail.com") === "tru***@gmail.com");

// Step 3B: Survey time-window checks (Campaign & SurveyLink schedule)
const baseCamp = { status: "OPEN", startDate: "2026-12-10T00:00:00Z", endDate: "2026-12-20T23:59:59Z" };
const baseLink = { status: "ACTIVE", openFrom: null, openUntil: null };
check(checkSurveyWindow(baseCamp, baseLink, new Date("2026-12-15T10:00:00Z")).ok === true);
check(checkSurveyWindow(baseCamp, baseLink, new Date("2026-12-09T23:00:00Z")).ok === false);
check(checkSurveyWindow(baseCamp, baseLink, new Date("2026-12-21T00:01:00Z")).ok === false);
check(
  checkSurveyWindow(
    baseCamp,
    { status: "ACTIVE", openFrom: "2026-12-16T00:00:00Z", openUntil: "2026-12-18T00:00:00Z" },
    new Date("2026-12-15T10:00:00Z")
  ).ok === false
);
check(
  checkSurveyWindow(
    baseCamp,
    { status: "ACTIVE", openFrom: "2026-12-16T00:00:00Z", openUntil: "2026-12-18T00:00:00Z" },
    new Date("2026-12-17T10:00:00Z")
  ).ok === true
);
const defaultCatalog = filterActiveSurveyAgencies(buildDefaultProvinceAgencies());
check(defaultCatalog.length === 11);

delete process.env.AUTH_SECRET;
assert.throws(() => signSessionToken(payload));
assertions++;
check(verifySessionToken(token) === null);
if (previous) process.env.AUTH_SECRET = previous;

const analysis = {
  b1: {
    totalIncluded: 39,
    totalExcluded: 3,
    communesCount: 10,
    exclusionReasons: [{ reason: "Lý do đối soát", count: 3 }],
  },
  b2: { denominator: 31, rows: [] },
  b5: {
    rows: [
      {
        workgroupId: "N01",
        workgroupTitle: "Quản lý",
        difficultyTitle: "Công cụ",
        category: "NGOAI_DAO_TAO",
        count: 7,
        doingDenominator: 10,
      },
    ],
  },
  b6: { limitations: ["Kết quả theo tự đánh giá."], rows: [] },
};
const internal = publishAnalytics(analysis, "Demo", false);
const published = publishAnalytics(analysis, "Demo", true);
check(internal.sample.valid === "39" && internal.sample.outOfScope === "8" && internal.sample.eligible === "31");
check(internal.exclusionReasons[0]?.count === "3");
check(Object.values(published.sample).every((value) => value === HIDDEN));
check(published.exclusionReasons.length === 0 && !JSON.stringify(published).includes("Lý do đối soát"));
check(published.sections.find((section) => section.id === "b5")?.rows[0]?.category === "Ngoài đào tạo");
check(published.limitations[0] === "Kết quả theo tự đánh giá.");
const demoPublished = publishAnalytics(analysis, "Demo", false, false);
check(demoPublished.sample.excluded === "3" && demoPublished.sample.eligible === "31");
check(demoPublished.exclusionReasons.length === 0 && !JSON.stringify(demoPublished).includes("Lý do đối soát"));
check(publishPartition([0, 1, 2, 3, 4, 5], false).join("|") === "0|1|2|3|4|5");

console.log(
  "PASS admin demo: " +
  assertions +
  " assertions (policy, scope, server publication, token integrity, SMTP crypto, Q2-Q3 config)."
);
