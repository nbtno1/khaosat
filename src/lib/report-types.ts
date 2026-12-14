export interface ReportRow {
  id: string;
  label: string;
  cells: string[];
  note?: string;
  group?: { code: string; name: string };
  category?: string;
}

export interface ReportSection {
  id: string;
  title: string;
  columns: string[];
  rows: ReportRow[];
  note?: string;
}

export interface AnalyticsCampaign {
  id: string;
  code: string;
  title: string;
}

export interface SafeAnalyticsReport {
  kind: "restricted";
  scope: string;
  isDemo: boolean;
  generatedAt: string;
  sections: ReportSection[];
  sample: { valid: string; outOfScope: string; eligible: string; excluded: string; communes: string };
  exclusionReasons: Array<{ reason: string; count: string }>;
  limitations: string[];
}

export interface SafeUnitSurveyKit {
  provinceCode: string;
  provinceName: string;
  surveyUrl: string;
  qrCodeDataUrl?: string;
  status: "ACTIVE" | "PAUSED" | "EXPIRED";
}

export interface SafeCommuneProgressRow {
  code: string;
  name: string;
  type: string;
  hasSubmissions: boolean;
  received: string;
  valid: string;
}

export interface SafeProgressReport {
  kind: "restricted";
  scope: string;
  isDemo: boolean;
  summary: Array<{ label: string; value: string }>;
  coverage: {
    activeProvinces: number;
    totalProvinces: number;
    surveyedCommunes: string;
    totalCommunes: number;
  };
  sampleQuality: Array<{
    key: "eligible" | "outOfScope" | "pending" | "excluded";
    label: string;
    count: string;
  }>;
  agencyDistribution: Array<{ code: string; name: string; count: string }>;
  provinces: Array<{
    code: string;
    name: string;
    received: string;
    valid: string;
    communesSurveyed: string;
    totalCommunes: number;
    deploymentStatus: "SURVEYING" | "CLOSED" | "NOT_STARTED" | null;
    completion: string;
  }>;
  unitSurveyKit?: SafeUnitSurveyKit | null;
  communeBreakdown?: SafeCommuneProgressRow[];
}
