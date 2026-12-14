import type { Part1AgencyOption } from "./survey-part1-catalog";
import type { RoleId } from "./validations/survey.schema";

export interface SurveyPositionMapping {
  agencyCode: string;
  positionCode: string;
  suggestedWorkgroupIds: string[];
  commonRoleId?: RoleId | null;
  estimatedMinutes?: number;
}

export function resolveSurveyPosition(
  agencies: Part1AgencyOption[],
  mappings: SurveyPositionMapping[],
  agencyCode: string,
  positionCode: string,
  allGroupIds: string[]
) {
  const agency = agencies.find(item => item.code === agencyCode && item.positions.some(position => position.code === positionCode))
    ?? agencies.find(item => item.baseAgencyCode === agencyCode && item.positions.some(position => position.code === positionCode));
  const position = agency?.positions.find(item => item.code === positionCode);
  if (!agency || !position) return null;

  const mapping = mappings.find(item =>
    item.agencyCode === agency.baseAgencyCode && item.positionCode === position.basePositionCode
  );
  const other = position.basePositionCode.endsWith("_VI_TRI_KHAC");
  return {
    agency,
    position,
    other,
    groupIds: other ? allGroupIds : allGroupIds.filter(id => mapping?.suggestedWorkgroupIds.includes(id)),
    commonRoleId: other ? null : mapping?.commonRoleId ?? null,
    estimatedMinutes: mapping?.estimatedMinutes || 15,
  };
}
