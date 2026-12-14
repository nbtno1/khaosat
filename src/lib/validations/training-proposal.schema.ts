import { z } from "zod";

const text = z.string().max(12000);
const count = z.number().int().nonnegative();
export const proposalIdSchema = z.string().regex(/^[\da-f]{24}$/i);
export const proposalProvinceSchema = z.string().regex(/^(ALL|\d{2})$/);
export const proposalWriteSchema = z.object({
  provinceCode: proposalProvinceSchema,
  provinceName: z.string().trim().min(1).max(180),
  campaignCode: z.string().trim().min(1).max(100),
  schemaVersion: z.string().trim().min(1).max(32),
  title: z.string().trim().min(1).max(300),
  proposalDate: z.coerce.date(),
  item1_meta: z.object({ provinceName: text, proposalDate: text, schemaVersion: text }),
  item2_dataBasis: z.object({
    totalRespondents: count.nullable(), totalCommunes: count.nullable(), validCount: count.nullable(),
    excludedCount: count.nullable(), outOfScopeCount: count.nullable(), capturedAt: z.coerce.date().optional(),
  }),
  item3_proposedTopics: z.array(z.object({
    workgroupId: z.number().int().min(1).max(16), workgroupTitle: text, topicId: text,
    topicTitle: text, targetAudience: text, reason: text, gapSummary: text, suggestedDuration: text,
  })).max(250),
  item4_selectionReasons: text,
  item5_capacityGapAnalysis: text,
  item6_suggestedFormats: z.array(text).max(20),
  item7_timingAndDuration: text,
  item8_noChanceModule: text,
  item9_smallGroupStrategy: text,
  item10_institutionalRecommendations: text,
  item11_legalDisclaimer: text,
});

export type ProposalWrite = z.infer<typeof proposalWriteSchema>;
