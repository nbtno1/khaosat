"use client";

import { useState } from "react";
import Link from "next/link";
import { ReportStatus, useReadOnlyData } from "@/components/admin/RoleWorkspace";
import { SurveyContainer } from "@/components/survey/SurveyContainer";
import type { SchemaConfigData, SurveyLinkMeta } from "@/hooks/useSurveyFormState";

export default function PreviewWorkspace({ version }: { version: string }) {
  const [selected, setSelected] = useState("");
  const catalog = useReadOnlyData<{ code: string; name: string }[]>("/api/admin/catalog");
  const province = selected || catalog.data?.[0]?.code || "";
  const query = new URLSearchParams({ version, provinceCode: province }).toString();
  const preview = useReadOnlyData<{ schemaData: SchemaConfigData; linkMeta: SurveyLinkMeta }>(
    province ? "/api/admin/questions/preview?" + query : ""
  );
  return <div className="flex h-full min-h-0 flex-col overflow-hidden">
    <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white p-3 text-sm">
      <Link href="/admin/questions" className="font-semibold text-[#12457a] underline">Về bộ câu hỏi</Link>
      <strong>Bộ phiếu {version}</strong>
      <label className="flex items-center gap-2">Địa bàn xem thử
        <select value={province} onChange={event => setSelected(event.target.value)} className="min-h-9 rounded-lg border border-slate-300 px-2">
          {catalog.data?.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </label>
    </header>
    <ReportStatus loading={catalog.loading || (Boolean(province) && preview.loading)}
      error={catalog.error || preview.error} refresh={() => { catalog.reload(); preview.reload(); }} />
    <div className="min-h-0 flex-1">
      {preview.data?.linkMeta.provinceCode === province &&
        <SurveyContainer key={version + "/" + province} {...preview.data} preview />}
    </div>
  </div>;
}
