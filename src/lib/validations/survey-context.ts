import type { SchemaConfigData } from "@/hooks/useSurveyFormState";
import { filterActiveSurveyAgencies, type Part1AgencyOption } from "@/lib/survey-part1-catalog";
import { resolveSurveyPosition } from "@/lib/survey-position";
import { ALL_WORKGROUP_IDS, getActiveWorkgroupsForPart3, type SurveySubmissionInput } from "./survey.schema";

interface SubmissionContext {
  provinceCode: string;
  provinceName: string;
  commune: { code: string; name: string; districtName: string } | null;
  schema: SchemaConfigData;
  agencies?: Part1AgencyOption[];
}

export function validateSurveyContext(data: SurveySubmissionInput, context: SubmissionContext) {
  if (data.schemaVersion !== context.schema.version) return { ok: false, error: "Phiên bản phiếu đã thay đổi. Vui lòng tải lại liên kết." } as const;
  if (data.part1.provinceCode !== context.provinceCode || context.commune?.code !== data.part1.communeCode) {
    return { ok: false, error: "Địa bàn công tác không hợp lệ đối với liên kết khảo sát này." } as const;
  }
  const position = resolveSurveyPosition(
    filterActiveSurveyAgencies(context.agencies),
    context.schema.positionMappings ?? [],
    data.part1.agencyCode,
    data.part1.positionCode,
    context.schema.workgroups.map(group => group.id)
  );
  if (!position?.groupIds.length) return { ok: false, error: "Cơ quan, vị trí hoặc nhóm công việc chưa được cấu hình hợp lệ." } as const;
  const allowed = new Set(position.groupIds);
  const statuses = data.part2.workgroupStatuses;
  if (Object.keys(statuses).length !== ALL_WORKGROUP_IDS.length ||
      ALL_WORKGROUP_IDS.some(id => !allowed.has(id) && statuses[id] !== "KHONG_DUOC_GIAO")) {
    return { ok: false, error: "Trạng thái nhóm việc không khớp với vị trí đã chọn." } as const;
  }
  const active = new Set(getActiveWorkgroupsForPart3(statuses));
  const roles = new Set(context.schema.roles.map(role => role.roleId));
  const unique = (values: readonly string[]) => new Set(values).size === values.length;
  const groups = new Map(context.schema.workgroups.map(group => [group.id, group]));
  const difficulties = new Map(context.schema.difficulties.map(option => [option.id, option]));
  const evaluationsValid = data.part3.length === active.size && unique(data.part3.map(item => item.workgroupId)) && data.part3.every(item => {
    const group = groups.get(item.workgroupId);
    const topics = new Set(group?.learningTopics.map(topic => topic.topicId));
    return active.has(item.workgroupId) && item.status === statuses[item.workgroupId] &&
      unique(item.roles) && item.roles.every(role => roles.has(role)) &&
      item.selfEvaluations.length === item.roles.length && unique(item.selfEvaluations.map(entry => entry.roleId)) &&
      item.selfEvaluations.every(entry => item.roles.includes(entry.roleId)) &&
      unique(item.difficulties) && item.difficulties.every(id => difficulties.has(id)) &&
      (item.status !== "DANG_THUC_HIEN" || item.difficulties.length > 0) &&
      (item.difficulties.length < 2 || !item.difficulties.some(id => difficulties.get(id)?.isExclusive)) &&
      unique(item.learningTopics) && item.learningTopics.every(id => topics.has(id)) &&
      (item.learningTopics.length > 0 || !item.urgencyLevel);
  });
  if (!evaluationsValid) return { ok: false, error: "Nội dung đánh giá không khớp với bộ câu hỏi áp dụng." } as const;
  if (data.part4 && (!active.size || !unique(data.part4.learningFormats) ||
      !data.part4.learningFormats.every(id => context.schema.learningFormats.some(option => option.id === id)))) {
    return { ok: false, error: "Hình thức học không thuộc những lựa chọn áp dụng." } as const;
  }
  return {
    ok: true,
    position,
    part1: {
      ...data.part1,
      provinceName: context.provinceName,
      communeName: context.commune.name,
      districtName: context.commune.districtName,
      agencyCode: position.agency.baseAgencyCode,
      agencyName: position.agency.name,
      positionName: position.position.name,
    },
  } as const;
}
