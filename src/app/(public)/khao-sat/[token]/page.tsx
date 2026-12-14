import React from "react";
import { Metadata } from "next";

import { SurveyContainer } from "@/components/survey/SurveyContainer";
import { SurveyLinkMeta, SchemaConfigData } from "@/hooks/useSurveyFormState";
import {getPublicSurveyData} from "@/services/public-survey-data.service";

import { AlertCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Khảo sát Nhu cầu Đào tạo Cấp Xã — Kiểm toán nhà nước",
  description:
    "Cổng khảo sát trực tuyến đánh giá năng lực và xác định nhu cầu đào tạo, bồi dưỡng quản lý tài chính, tài sản công cấp xã năm 2026.",
};

async function getSurveyData(token: string): Promise<{
  linkMeta: SurveyLinkMeta | null;
  schemaData: SchemaConfigData | null;
  errorMessage?: string;
}> {
  try {
    return await getPublicSurveyData(token);
  } catch (err) {
    return {
      linkMeta: null,
      schemaData: null,
      errorMessage: err instanceof Error ? err.message : "Lỗi tải thông tin liên kết",
    };
  }
}

export default async function SurveyPublicPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { linkMeta, schemaData, errorMessage } = await getSurveyData(token);

  if (errorMessage || !linkMeta || !schemaData) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-lg text-center max-w-md space-y-4">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Đường dẫn không khả dụng
          </h2>
          <p className="text-sm text-slate-600">
            {errorMessage ||
              "Đường dẫn khảo sát này không tồn tại hoặc đợt khảo sát đã kết thúc. Vui lòng liên hệ Đầu mối địa phương để được hỗ trợ."}
          </p>
        </div>
      </div>
    );
  }

  // Pass token into linkMeta
  linkMeta.token = token;

  return (
    <div className="h-screen max-h-screen w-screen overflow-hidden bg-slate-50 flex flex-col">
      <SurveyContainer linkMeta={linkMeta} schemaData={schemaData} />
    </div>
  );
}
