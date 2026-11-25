"use client";

import { useState } from "react";
import { SchoolDuplicateCases } from "./SchoolDuplicateCases";
import { DuplicateReviewExplanation, DuplicateReviewSteps } from "./DuplicateReviewExplanation";
import { inputClass, MetricCards, RefreshButton, ReportStatus, useReadOnlyData, WorkspaceHeading } from "./RoleWorkspace";

interface CampaignOverviewItem {
  code: string;
  title: string;
  schemaVersion: string;
  startDate: string;
  endDate: string;
  status: "OPEN" | "CLOSED";
}

export function SchoolCampaignOverview() {
  const { data, error, loading, reload } = useReadOnlyData<CampaignOverviewItem[]>("/api/admin/campaigns/overview");
  const [status, setStatus] = useState("ALL");
  const campaigns = (data ?? []).filter(campaign => status === "ALL" || campaign.status === status);

  return <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
    <div className="mx-auto max-w-[1440px] space-y-4">
      <WorkspaceHeading title="Đợt khảo sát" description="Xem lịch và trạng thái các đợt đã mở hoặc đã kết thúc."
        actions={<RefreshButton refresh={reload} loading={loading} label="Làm mới đợt khảo sát" />} />
      <MetricCards items={[
        { label: "Đợt khảo sát", value: String(data?.length ?? "—") },
        { label: "Đang mở", value: data ? String(data.filter(item => item.status === "OPEN").length) : "—" },
        { label: "Đã đóng", value: data ? String(data.filter(item => item.status === "CLOSED").length) : "—" },
      ]} />
      <ReportStatus loading={loading && !data} error={error} refresh={reload} />
      <section className="civic-panel rounded-[14px] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="text-lg font-bold">Danh sách đợt</h2>
          <select className={inputClass} aria-label="Trạng thái đợt khảo sát" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="ALL">Tất cả trạng thái</option><option value="OPEN">Đang mở</option><option value="CLOSED">Đã đóng</option>
          </select>
        </div>
        <ul className="divide-y divide-slate-200">
          {campaigns.map(campaign => <li key={campaign.code} className="grid gap-2 p-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div><h3 className="text-base font-semibold">{campaign.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{campaign.code} · Bộ phiếu {campaign.schemaVersion} · {new Date(campaign.startDate).toLocaleDateString("vi-VN")} – {new Date(campaign.endDate).toLocaleDateString("vi-VN")}</p>
            </div>
            <span className="self-start justify-self-start rounded-md bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-700">{campaign.status === "OPEN" ? "Đang mở" : "Đã đóng"}</span>
          </li>)}
        </ul>
        {data && !campaigns.length && <p className="p-5 text-slate-600">Không có đợt khảo sát ở trạng thái đã chọn.</p>}
      </section>
    </div>
  </div>;
}

export function SchoolDuplicateOverview() {
  const { data, error, loading, reload } = useReadOnlyData<Array<{label:string; value:string}>>("/api/admin/reviews/duplicates/overview");
  return <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8">
    <div className="mx-auto max-w-[1440px] space-y-4">
      <WorkspaceHeading title="Rà soát phiếu nghi trùng" description="Đối chiếu nhóm nghi trùng và chốt quyết định có căn cứ."
        actions={<RefreshButton refresh={reload} loading={loading} label="Làm mới tình hình rà soát" />} />
      <ReportStatus loading={loading && !data} error={error} refresh={reload} />
      {data && <MetricCards items={data} />}
      <SchoolDuplicateCases onDecision={reload} />
      <DuplicateReviewExplanation />
      <DuplicateReviewSteps />
    </div>
  </div>;
}
