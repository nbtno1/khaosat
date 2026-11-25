import type { SurveyLinkStatus } from "@/models/SurveyLink";

export interface CampaignOverview {
  code: string;
  title: string;
  schemaVersion: string;
  startDate: string;
  endDate: string;
  status: "OPEN" | "CLOSED";
}

export interface PublishedCampaignLink {
  campaignCode: string;
  provinceCode: string;
  provinceName: string;
  status: SurveyLinkStatus;
}
