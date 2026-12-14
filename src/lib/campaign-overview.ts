import type { SurveyLinkStatus } from "@/models/SurveyLink";
import type { surveyAvailability } from "@/lib/survey-window";

export interface CampaignOverview {
  code: string;
  title: string;
  schemaVersion: string;
  startDate: string;
  endDate: string;
  status: "DRAFT" | "OPEN" | "CLOSED";
}

export interface PublishedCampaignLink {
  campaignCode: string;
  provinceCode: string;
  provinceName: string;
  status: SurveyLinkStatus;
  availability?: ReturnType<typeof surveyAvailability>;
}
