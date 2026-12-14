import { connectToDatabase } from "@/lib/db";
import { SurveyLink } from "@/models/SurveyLink";
import { Campaign } from "@/models/Campaign";
import { Commune } from "@/models/Commune";
import { SurveySchemaConfig } from "@/models/SurveySchemaConfig";
import { filterActiveSurveyAgencies } from "@/lib/survey-part1-catalog";
import { checkSurveyWindow } from "@/lib/survey-window";
import type { SurveyLinkMeta, SchemaConfigData } from "@/hooks/useSurveyFormState";
import seed from "@/data/seed-schema-3.3.json";
import seedMappings from "@/data/seed-position-mappings.json";
import { PositionWorkgroupsMapping } from "@/models/PositionWorkgroupsMapping";
import type { SurveyPositionMapping } from "@/lib/survey-position";
import { RoleIdEnum } from "@/lib/validations/survey.schema";

const configurations = new Map<string, { until: number; result: Promise<SchemaConfigData | null> }>();

export async function loadSurveyConfiguration(version: string, preview = false) {
  if (preview) return readConfiguration(version, true);
  const cached = configurations.get(version);
  if (cached && cached.until > Date.now()) return cached.result;
  if (configurations.size >= 16) configurations.delete(configurations.keys().next().value!);
  const result = readConfiguration(version);
  configurations.set(version, { until: Date.now() + 30000, result });
  const invalidate = () => {
    if (configurations.get(version)?.result === result) configurations.delete(version);
  };
  result.then(value => { if (!value) invalidate(); }, invalidate);
  return result;
}

async function readConfiguration(version: string, preview = false): Promise<SchemaConfigData | null> {
  const config = await SurveySchemaConfig.findOne({ version, ...(!preview && { isApproved: true }) }).lean();
  if (!config) return null;
  const stored = await PositionWorkgroupsMapping.find({ schemaVersion: version }).lean();
  const mappings = new Map<string, SurveyPositionMapping>();
  for (const item of [...seedMappings.filter(row => row.schemaVersion === version), ...stored]) {
    const role = RoleIdEnum.safeParse(item.commonRoleId);
    mappings.set(JSON.stringify([item.agencyCode, item.positionCode]), {
      agencyCode: item.agencyCode,
      positionCode: item.positionCode,
      suggestedWorkgroupIds: item.suggestedWorkgroupIds,
      commonRoleId: role.success ? role.data : null,
      estimatedMinutes: item.estimatedMinutes,
    });
  }
  return {
    version: config.version,
    workgroups: config.workgroups,
    roles: config.roles,
    difficulties: config.difficulties,
    learningFormats: config.learningFormats,
    urgencyLevels: seed.urgencyLevels,
    positionMappings: [...mappings.values()],
  };
}

async function readCommunes(provinceCode: string) {
  return Commune.find({ provinceCode, isActive: true })
    .select("communeCode name districtName type -_id").sort({ communeCode: 1 }).lean();
}

// Only the display catalogue is cached. Submission checks the live commune record.
const lists = new Map<string, { until: number; result: ReturnType<typeof readCommunes> }>();
function listCommunes(code: string) {
  const current = lists.get(code);
  if (current && current.until > Date.now()) return current.result;
  if (lists.size >= 40) lists.delete(lists.keys().next().value!);
  const result = readCommunes(code);
  lists.set(code, { until: Date.now() + 15000, result });
  result.catch(() => { if (lists.get(code)?.result === result) lists.delete(code); });
  return result;
}

export async function getPublicSurveyData(
  token: string
): Promise<{ linkMeta: SurveyLinkMeta; schemaData: SchemaConfigData }> {
  await connectToDatabase();
  const link = await SurveyLink.findOne({ token }).select("campaignId provinceCode provinceName isPilot status openFrom openUntil").lean();
  if (!link) throw Error("Đường dẫn khảo sát không tồn tại hoặc đã tạm dừng.");
  const campaign = await Campaign.findById(link.campaignId).select("code title schemaVersion status startDate endDate").lean();
  const windowCheck = checkSurveyWindow(campaign, link);
  if (!windowCheck.ok) throw Error(windowCheck.message);
  if (!campaign) throw Error("Đợt khảo sát chưa mở hoặc đã kết thúc.");
  const [schemaData, communes] = await Promise.all([
    loadSurveyConfiguration(campaign.schemaVersion),
    listCommunes(link.provinceCode),
  ]);
  if (!schemaData) {
    throw Error("Bộ phiếu chưa được duyệt hoặc chưa tương thích với phiên bản khảo sát hiện tại.");
  }

  const part1Agencies = filterActiveSurveyAgencies(null);

  return {
    schemaData,
    linkMeta: {
      token,
      linkId: String(link._id),
      campaignId: String(campaign._id),
      campaignCode: campaign.code,
      campaignTitle: campaign.title,
      schemaVersion: schemaData.version,
      provinceCode: link.provinceCode,
      provinceName: link.provinceName,
      communes: communes.map((c) => ({
        code: c.communeCode,
        name: c.name,
        districtName: c.districtName || c.type,
      })),
      part1Agencies,
      isPilot: link.isPilot,
      status: link.status,
    },
  };
}
