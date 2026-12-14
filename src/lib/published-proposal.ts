import type { ITrainingProposal } from "@/models/TrainingProposal";

export const publishedProposalFilter = {
  status: { $in: ["APPROVED", "PUBLISHED"] },
  "item12_approval.approvedAt": { $type: "date" },
  "item12_approval.approvedByName": { $type: "string", $ne: "" },
};

export function isPublishedProposal(proposal: Pick<ITrainingProposal, "status" | "item12_approval">): boolean {
  return ["APPROVED", "PUBLISHED"].includes(proposal.status) &&
    Boolean(proposal.item12_approval?.approvedAt && proposal.item12_approval?.approvedByName?.trim());
}

export function planFormats(formats: string[] = []): string[] {
  return formats.map(format => format.replace(/\s*\(\d+ lượt lựa chọn\s+—\s+[\d.,]+%\)$/, ""));
}

export function publishProposal(p: Pick<ITrainingProposal, "_id" | "title" | "provinceCode" | "provinceName" |
  "campaignCode" | "schemaVersion" | "proposalDate" | "item3_proposedTopics" | "item6_suggestedFormats" |
  "item7_timingAndDuration" | "item11_legalDisclaimer" | "item12_approval">) {
  return {
    _id: String(p._id),
    title: p.title,
    provinceCode: p.provinceCode,
    provinceName: p.provinceName,
    campaignCode: p.campaignCode,
    schemaVersion: p.schemaVersion,
    proposalDate: p.proposalDate,
    status: "APPROVED" as const,
    item3_proposedTopics: (p.item3_proposedTopics ?? []).map(topic => ({
      workgroupId: topic.workgroupId,
      workgroupTitle: topic.workgroupTitle,
      topicId: topic.topicId,
      topicTitle: topic.topicTitle,
      targetAudience: topic.targetAudience,
      suggestedDuration: topic.suggestedDuration,
    })),
    item6_suggestedFormats: planFormats(p.item6_suggestedFormats),
    item7_timingAndDuration: p.item7_timingAndDuration,
    item11_legalDisclaimer: p.item11_legalDisclaimer,
    item12_approval: {
      createdByName: p.item12_approval.createdByName,
      createdByTitle: p.item12_approval.createdByTitle,
      approvedByName: p.item12_approval.approvedByName,
      approvedByTitle: p.item12_approval.approvedByTitle,
      approvedAt: p.item12_approval.approvedAt,
    },
  };
}

export type PublishedProposal = ReturnType<typeof publishProposal>;
