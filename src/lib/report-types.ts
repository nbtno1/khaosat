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

export interface SafeProgressReport {
  kind: "restricted";
  scope: string;
  isDemo: boolean;
  summary: Array<{ label: string; value: string }>;
  provinces: Array<{ code: string; name: string; received: string; valid: string; completion: string }>;
}
