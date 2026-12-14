"use client";

import React, { useState, useEffect } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface ActiveProvinceChartItem {
  code: string;
  name: string;
  submissions: number;
  validSubmissions: number | null;
  communesSurveyed: number | null;
  totalCommunes: number;
  communeCoverageRate: number | null;
}

export interface DeploymentBreakdown {
  surveying: number;
  closed: number;
  notStarted: number;
  total: number;
  surveyedCommunes: string;
  totalCommunes: number;
}

export interface SampleQualityChartItem {
  key: "eligible" | "outOfScope" | "pending" | "excluded";
  label: string;
  count: number;
  hidden: boolean;
}

export interface AgencyChartItem {
  code: string;
  name: string;
  count: number;
  hidden: boolean;
}

interface ProgressChartsProps {
  isSingleScope?: boolean;
  dailyTimeline: Array<{ date: string; submissions: number; cumulative: number }> | null;
  activeProvinces: ActiveProvinceChartItem[];
  deploymentBreakdown?: DeploymentBreakdown;
  sampleQuality: SampleQualityChartItem[];
  agencyDistribution: AgencyChartItem[];
  totalReceived: number;
  totalValid: number;
}

const QUALITY_STYLES: Record<
  SampleQualityChartItem["key"],
  { bar: string; badge: string }
> = {
  eligible: {
    bar: "bg-[#0f3d6e]",
    badge: "bg-[#edf5fc] text-[#0f3d6e] border-[#c4d8ee]",
  },
  outOfScope: {
    bar: "bg-teal-600",
    badge: "bg-teal-50 text-teal-800 border-teal-200",
  },
  pending: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
  },
  excluded: {
    bar: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export const ProgressCharts: React.FC<ProgressChartsProps> = ({
  isSingleScope = false,
  dailyTimeline,
  activeProvinces,
  deploymentBreakdown,
  sampleQuality,
  agencyDistribution,
  totalReceived,
  totalValid,
}) => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-72 bg-slate-100 rounded-2xl animate-pulse" />
        <div className="h-72 bg-slate-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  const maxProvinceSubmissions = Math.max(
    1,
    ...activeProvinces.map((p) => p.submissions)
  );
  const totalProvinces = deploymentBreakdown?.total ?? 34;
  const deployedProvincesCount = deploymentBreakdown
    ? deploymentBreakdown.surveying + deploymentBreakdown.closed
    : activeProvinces.length;
  const notStartedCount = Math.max(0, totalProvinces - deployedProvincesCount);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. CARD 1 (Multi-province only): Quy mô thu thập tại các địa phương đã triển khai */}
      {!isSingleScope && (
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between mb-4 gap-3">
              <div>
                <h3 className="text-[17.5px] font-bold text-[#0e1c2e]">
                  Quy mô thu thập tại các địa phương đã triển khai
                </h3>
                <p className="text-[14px] text-slate-500 mt-0.5">
                  Số phiếu tiếp nhận, phiếu hợp lệ và độ phủ cấp xã theo từng đợt mở khảo sát
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-[13px] font-semibold bg-[#edf5fc] text-[#0f3d6e] border border-[#c4d8ee] shrink-0">
                {deployedProvincesCount}/{totalProvinces} tỉnh đã mở đợt
              </span>
            </div>

            {activeProvinces.length > 0 ? (
              <div className="space-y-3 mt-2 max-h-64 overflow-y-auto pr-1">
                {activeProvinces.map((prov) => {
                  const totalWidthPct = Math.min(
                    100,
                    Math.max(8, Math.round((prov.submissions / maxProvinceSubmissions) * 100))
                  );
                  const validRatio =
                    prov.validSubmissions !== null && prov.submissions > 0
                      ? Math.min(100, Math.round((prov.validSubmissions / prov.submissions) * 100))
                      : 100;

                  return (
                    <div
                      key={prov.code}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-3 hover:bg-[#f5f9ff] transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[14.5px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-md font-mono text-[12.5px] font-bold bg-slate-200/80 text-slate-700 shrink-0">
                            {prov.code}
                          </span>
                          <span className="font-bold text-[#0e1c2e] truncate" title={prov.name}>
                            {prov.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 tabular-nums text-[13.5px]">
                          <span>
                            <strong className="font-bold text-[#0e1c2e]">
                              {prov.submissions.toLocaleString("vi-VN")}
                            </strong>{" "}
                            <span className="text-slate-500">tiếp nhận</span>
                          </span>
                          {prov.validSubmissions !== null && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-semibold text-[#12633c]">
                                {prov.validSubmissions.toLocaleString("vi-VN")} hợp lệ
                              </span>
                            </>
                          )}
                          {prov.communesSurveyed !== null && prov.totalCommunes > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[12px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200/70">
                              {prov.communesSurveyed}/{prov.totalCommunes} xã
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 h-2.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-300 overflow-hidden flex transition-all duration-300"
                          style={{ width: `${totalWidthPct}%` }}
                        >
                          <div
                            className="h-full bg-gradient-to-r from-[#0f3d6e] to-[#2563eb]"
                            style={{ width: `${validRatio}%` }}
                            title="Tỷ trọng phiếu hợp lệ"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="h-52 grid place-items-center text-slate-500 text-[14.5px]">
                Chưa có địa phương nào phát sinh phiếu khảo sát.
              </p>
            )}
          </div>

          <p className="text-[13px] text-slate-500 border-t border-slate-100 pt-3 mt-3">
            Khảo sát triển khai cuốn chiếu theo từng địa phương (không đặt chỉ tiêu cứng hay xếp hạng thi đua). Hiện còn{" "}
            <strong>{notStartedCount}</strong> tỉnh, thành phố chưa mở đợt thu thập.
          </p>
        </div>
      )}

      {/* 2. CARD 2 (Multi-province only): Lịch sử tiếp nhận 7 ngày (Cục) HOẶC Tình hình triển khai 34 địa phương (Trường) */}
      {!isSingleScope && (
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          {dailyTimeline ? (
            <>
              <div className="flex flex-wrap items-start justify-between mb-4 gap-3">
                <div>
                  <h3 className="text-[17.5px] font-bold text-[#0e1c2e]">
                    Lịch sử tiếp nhận phiếu 7 ngày gần nhất
                  </h3>
                  <p className="text-[14px] text-slate-500 mt-0.5">
                    Số phiếu phát sinh từng ngày (cột) và tổng lũy kế hệ thống (đường)
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[13px] font-semibold text-slate-600 shrink-0">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-[#93c5fd] inline-block" />
                    Trong ngày
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#0f3d6e]">
                    <span className="w-3 h-0.5 bg-[#0f3d6e] inline-block relative">
                      <span className="w-2 h-2 rounded-full bg-[#0f3d6e] absolute -top-[3px] left-0.5" />
                    </span>
                    Lũy kế
                  </span>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={dailyTimeline}
                    margin={{ top: 12, right: 12, left: -14, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 13, fill: "#475569", fontWeight: 600 }}
                      axisLine={{ stroke: "#cbd5e1" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 13, fill: "#475569" }}
                      axisLine={{ stroke: "#cbd5e1" }}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(18, 69, 122, 0.05)" }}
                      contentStyle={{
                        backgroundColor: "#0e1c2e",
                        borderRadius: "10px",
                        border: "none",
                        color: "#fff",
                        fontSize: "13.5px",
                        boxShadow: "0 10px 20px -5px rgba(15, 23, 42, 0.25)",
                      }}
                      labelStyle={{ fontWeight: "bold", color: "#93c5fd", marginBottom: "4px" }}
                      labelFormatter={(label) => `Ngày ${label}`}
                      formatter={(val: number, key: string) => [
                        `${val.toLocaleString("vi-VN")} phiếu`,
                        key === "cumulative" ? "Tổng lũy kế" : "Mới trong ngày",
                      ]}
                    />
                    <Bar
                      dataKey="submissions"
                      fill="#93c5fd"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={32}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="cumulative"
                      stroke="#0f3d6e"
                      strokeWidth={2.75}
                      dot={{ r: 4, fill: "#0f3d6e", strokeWidth: 2, stroke: "#fff" }}
                      activeDot={{ r: 5.5, fill: "#2563eb", stroke: "#fff", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="flex flex-col h-full justify-between">
              <div>
                <h3 className="text-[17.5px] font-bold text-[#0e1c2e]">
                  Tình hình triển khai {totalProvinces} tỉnh, thành phố
                </h3>
                <p className="text-[14px] text-slate-500 mt-0.5">
                  Phân loại các đơn vị cấp tỉnh theo trạng thái mở đợt khảo sát thực tế
                </p>
              </div>

              <div className="space-y-4 my-auto py-4">
                {[
                  {
                    label: "Đang mở đợt khảo sát",
                    count: deploymentBreakdown?.surveying ?? 0,
                    bar: "bg-[#1d5ca3]",
                    badge: "bg-blue-50 text-[#0f3d6e] border-blue-200",
                  },
                  {
                    label: "Đã đóng đợt khảo sát",
                    count: deploymentBreakdown?.closed ?? 0,
                    bar: "bg-emerald-600",
                    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
                  },
                  {
                    label: "Chưa triển khai đợt khảo sát",
                    count: deploymentBreakdown?.notStarted ?? 0,
                    bar: "bg-slate-400",
                    badge: "bg-slate-100 text-slate-700 border-slate-200",
                  },
                ].map((item) => {
                  const pct =
                    totalProvinces > 0 ? Math.round((item.count / totalProvinces) * 100) : 0;
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[14.5px]">
                        <span className="font-semibold text-slate-700">{item.label}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[13px] font-bold border tabular-nums ${item.badge}`}
                        >
                          {item.count} tỉnh, thành ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${item.bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-[13px] text-slate-500 border-t border-slate-100 pt-3">
                Đã ghi nhận phản hồi tại{" "}
                <strong>
                  {deploymentBreakdown?.surveyedCommunes ?? "—"} /{" "}
                  {(deploymentBreakdown?.totalCommunes ?? 3321).toLocaleString("vi-VN")}
                </strong>{" "}
                xã, phường trên toàn quốc.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. CARD 3 (All roles): Cơ cấu chất lượng phiếu thu thập */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-start justify-between mb-4 gap-3">
            <div>
              <h3 className="text-[17.5px] font-bold text-[#0e1c2e]">
                Cơ cấu chất lượng phiếu thu thập
              </h3>
              <p className="text-[14px] text-slate-500 mt-0.5">
                Phân loại {totalReceived > 0 ? `${totalReceived.toLocaleString("vi-VN")} phiếu đã tiếp nhận` : "phiếu thu thập"} theo quy trình làm sạch &amp; thẩm tra
              </p>
            </div>
          </div>

          <div className="space-y-3.5 mt-2">
            {sampleQuality.map((item) => {
              const style = QUALITY_STYLES[item.key];
              const pct =
                !item.hidden && totalReceived > 0
                  ? Math.round((item.count / totalReceived) * 1000) / 10
                  : 0;
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[14px]">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[12.5px] font-bold border tabular-nums shrink-0 ${style.badge}`}
                    >
                      {item.hidden
                        ? "Ẩn"
                        : `${item.count.toLocaleString("vi-VN")} phiếu (${pct.toLocaleString("vi-VN")}%)`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    {!item.hidden && (
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                        style={{ width: `${pct > 0 ? Math.min(100, Math.max(3, pct)) : 0}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-[13px] text-slate-500 border-t border-slate-100 pt-3 mt-4">
          Tổng phiếu hợp lệ (Bảng B1) = Đủ điều kiện phân tích sâu (B2–B6) + Hợp lệ ngoài phạm vi (kết thúc sớm ở Phần II).
        </p>
      </div>

      {/* 4. CARD 4 (All roles): Phân bổ người trả lời theo Nhóm cơ quan (Câu 2) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-start justify-between mb-4 gap-3">
            <div>
              <h3 className="text-[17.5px] font-bold text-[#0e1c2e]">
                Phân bổ người trả lời theo Nhóm cơ quan (Câu 2)
              </h3>
              <p className="text-[14px] text-slate-500 mt-0.5">
                Cơ cấu phiếu hợp lệ phân theo khối cơ quan công tác tại cấp xã, phường
              </p>
            </div>
            {totalValid > 0 && (
              <span className="px-2.5 py-1 rounded-full text-[12.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70 shrink-0">
                Mẫu n = {totalValid.toLocaleString("vi-VN")}
              </span>
            )}
          </div>

          {agencyDistribution.length > 0 ? (
            <div className="space-y-3 mt-2 max-h-60 overflow-y-auto pr-1">
              {agencyDistribution.map((ag) => {
                const pct =
                  !ag.hidden && totalValid > 0
                    ? Math.round((ag.count / totalValid) * 1000) / 10
                    : 0;
                return (
                  <div key={ag.code} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-[14px]">
                      <span className="font-semibold text-slate-700 truncate" title={ag.name}>
                        {ag.name}
                      </span>
                      <span className="text-[13px] font-bold text-[#0e1c2e] tabular-nums shrink-0">
                        {ag.hidden
                          ? "Ẩn"
                          : `${ag.count.toLocaleString("vi-VN")} (${pct.toLocaleString("vi-VN")}%)`}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      {!ag.hidden && (
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#12457a] to-[#3b82f6] transition-all duration-300"
                          style={{ width: `${pct > 0 ? Math.min(100, Math.max(3, pct)) : 0}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="h-44 grid place-items-center text-slate-500 text-[14.5px]">
              Chưa có dữ liệu phân bổ cơ quan đủ điều kiện hiển thị.
            </p>
          )}
        </div>

        <p className="text-[13px] text-slate-500 border-t border-slate-100 pt-3 mt-4">
          Giúp nhận diện mức độ đại diện của các bộ phận chuyên môn cấp xã trong đợt khảo sát.
        </p>
      </div>
    </div>
  );
};
