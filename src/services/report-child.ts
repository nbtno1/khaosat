import { AnalyticsAggregationService, ReportVersionError } from "./analytics-aggregation.service";
import { publishAnalytics } from "./admin-report.service";
import { ExcelExportService } from "./excel-export.service";
import type { reportScope } from "@/lib/report-scope";

export type Job = {
  scope: Awaited<ReturnType<typeof reportScope>>;
  protect: boolean;
  format: "excel" | "tables" | "raw";
  technical: boolean;
};

export async function generate(job: Job) {
  const { scope, protect } = job;
  const tables = await AnalyticsAggregationService.generateAllTables(scope.filter);
  if (job.format === "raw") return tables;
  if (job.format === "tables") return publishAnalytics(tables, scope.label, protect, job.technical);
  const file = protect
    ? await ExcelExportService.generatePublishedWorkbookBuffer(publishAnalytics(tables, scope.label, true, false))
    : await ExcelExportService.generateWorkbookBuffer(tables, { mode: "INTERNAL", provinceName: scope.label, campaignTitle: scope.campaignTitle });
  return Buffer.from(file).toString("base64");
}

// Separate process. Only accept server-resolved filters from the parent over IPC.
if (process.send && process.env.KHAOSAT_REPORT_CHILD === "1") {
  process.on("disconnect", () => process.exit(0));
  process.on("message", async (job: Job) => {
    // Only repeat the read-only calculation. Auditing and delivery stay in the parent.
    const started = Date.now();
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const data = await generate(job);
        process.send?.({ data });
        return;
      } catch (error) {
        if (error instanceof ReportVersionError) {
          process.send?.({ failed: true, version: error.message });
          return;
        }
        const elapsed = Date.now() - started;
        const retry = attempt === 1 && elapsed < 30000;
        console.error(JSON.stringify({
          event: "report.worker", format: job.format, attempt, elapsed, retry,
          type: error instanceof Error ? error.name : "Unknown", time: new Date().toISOString(),
        }));
        if (!retry) {
          process.send?.({ failed: true });
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 350));
      }
    }
  });
}
