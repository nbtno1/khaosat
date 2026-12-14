"use client";

import { submitWithRetry } from "@/lib/survey-retry";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import type { Part1AgencyOption } from "@/lib/survey-part1-catalog";
import { filterActiveSurveyAgencies } from "@/lib/survey-part1-catalog";
import { resolveSurveyPosition, type SurveyPositionMapping } from "@/lib/survey-position";
import {
  ALL_WORKGROUP_IDS,
  WorkgroupStatus,
  RoleId,
  isUserOutOfScope,
  getActiveWorkgroupsForPart3,
  Part1Data,
  WorkgroupEvaluation,
  Part4Data,
} from "@/lib/validations/survey.schema";

export interface SurveyLinkMeta {
  token?: string;
  linkId: string;
  campaignId: string;
  campaignCode: string;
  campaignTitle: string;
  schemaVersion: string;
  provinceCode: string;
  provinceName: string;
  communes: Array<{ code: string; name: string; districtName?: string }>;
  part1Agencies?: Part1AgencyOption[];
  isPilot: boolean;
  status: string;
}

export interface SchemaConfigData {
  version: string;
  workgroups: Array<{
    id: string;
    order: number;
    title: string;
    description: string;
    learningTopics: Array<{ topicId: string; topicTitle: string }>;
  }>;
  roles: Array<{
    roleId: RoleId;
    title: string;
    description: string;
    levelDescriptions: { "1": string; "2": string; "3": string; "4": string };
  }>;
  difficulties: Array<{ id: string; title: string; isExclusive?: boolean; category?: string }>;
  urgencyLevels: Array<{ id: string; title: string }>;
  learningFormats: Array<{ id: string; title: string }>;
  positionMappings?: SurveyPositionMapping[];
}

export function useSurveyFormState(linkMeta: SurveyLinkMeta, schemaData: SchemaConfigData, preview = false) {
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const sending = useRef(false);
  const submissionId = useRef<string>(null);
  const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const pendingKey = "pending-survey:" + linkMeta.linkId;
  const [checking,setChecking] = useState(true);
  const [recovery,setRecovery] = useState("");
  useEffect(()=>{
    if(preview){setChecking(false);return;}
    const check = new AbortController();
    async function recover(){
      try {
        const stored = sessionStorage.getItem(pendingKey);
        if (!stored) return;
        const pending = JSON.parse(stored);
        if (Date.now()-pending.at > 3600000) {sessionStorage.removeItem(pendingKey);return;}
        submissionId.current = pending.id;
        const result=await fetch("/api/public/survey/receipt",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({token:linkMeta.token,submissionId:pending.id}),signal:check.signal});
        if (!result.ok) throw Error();
        const data=await result.json();
        if (check.signal.aborted)return;
        if(data.received){sessionStorage.removeItem(pendingKey);setSubmitSuccess(true);}
        else setRecovery("Chưa thấy phiếu lần trước. Có thể nhập lại để gửi cùng mã.");
      }catch{if(!check.signal.aborted)setRecovery("Chưa kiểm tra được lần gửi trước. Hãy tải lại khi có mạng.");}
      finally{if(!check.signal.aborted)setChecking(false);}
    }
    void recover();
    return ()=>check.abort();
  },[linkMeta.token,pendingKey,preview]);

  // PART 1 STATE
  const [part1, setPart1] = useState<Partial<Part1Data>>({
    provinceCode: linkMeta.provinceCode,
    provinceName: linkMeta.provinceName,
    districtName: "",
    communeCode: "",
    communeName: "",
    agencyCode: "",
    agencyName: "",
    positionCode: "",
    positionName: "",
    positionOtherText: "",
    capacities: [],
    capacityOtherText: "",
    experienceYears: undefined,
  });

  // POSITION MAPPING DATA
  const position = useMemo(() => resolveSurveyPosition(
    filterActiveSurveyAgencies(linkMeta.part1Agencies),
    schemaData.positionMappings ?? [],
    part1.agencyCode ?? "",
    part1.positionCode ?? "",
    schemaData.workgroups.map(group => group.id)
  ), [linkMeta.part1Agencies, schemaData, part1.agencyCode, part1.positionCode]);
  const suggestedWorkgroupIds = useMemo(() => position?.groupIds ?? [], [position]);
  const commonRoleId = position?.commonRoleId ?? null;
  const estimatedMinutes = position?.estimatedMinutes ?? 15;
  const hasPositionMapping = Boolean(position?.groupIds.length);

  // PART 2 STATE: 16 Workgroups
  const [workgroupStatuses, setWorkgroupStatuses] = useState<Record<string, WorkgroupStatus>>({});
  const [otherWorkText, setOtherWorkText] = useState<string>("");

  // PART 3 STATE
  const [part3Evaluations, setPart3Evaluations] = useState<
    Record<string, Partial<WorkgroupEvaluation>>
  >({});
  const [currentPart3Index, setCurrentPart3Index] = useState<number>(0);

  useEffect(() => {
    setCurrentPart3Index(0);
  }, [part1.agencyCode, part1.positionCode]);

  // PART 4 STATE
  const [part4, setPart4] = useState<Partial<Part4Data>>({
    learningFormats: [],
    generalFeedback: "",
  });

  const visibleWorkgroups = useMemo(() => {
    const suggestedSet = new Set(suggestedWorkgroupIds);
    const base = [...schemaData.workgroups].sort((a, b) => a.order - b.order);
    return base.filter((w) => suggestedSet.has(w.id));
  }, [schemaData.workgroups, suggestedWorkgroupIds]);

  const effectiveWorkgroupStatuses = useMemo(() => {
    const visibleSet = new Set(visibleWorkgroups.map((w) => w.id));
    const result: Record<string, WorkgroupStatus> = {};
    for (const id of ALL_WORKGROUP_IDS) {
      result[id] = visibleSet.has(id)
        ? workgroupStatuses[id] || "KHONG_DUOC_GIAO"
        : "KHONG_DUOC_GIAO";
    }
    return result;
  }, [visibleWorkgroups, workgroupStatuses]);

  const isOutOfScope = useMemo(() => {
    return isUserOutOfScope(effectiveWorkgroupStatuses);
  }, [effectiveWorkgroupStatuses]);

  const activeWorkgroupIds = useMemo(() => {
    return getActiveWorkgroupsForPart3(effectiveWorkgroupStatuses);
  }, [effectiveWorkgroupStatuses]);

  const sortedWorkgroups = visibleWorkgroups;

  const updateWorkgroupStatus = useCallback(
    (wgId: string, newStatus: WorkgroupStatus) => {
      const old = part3Evaluations[wgId];
      const removesGroup = newStatus === "CHI_PHOI_HOP" || newStatus === "KHONG_DUOC_GIAO";
      const removesDifficulties = newStatus === "CHUA_CO_DIP" && Boolean(old?.difficulties?.length);
      if (((old && removesGroup) || removesDifficulties) &&
          !window.confirm(removesGroup
            ? "Đổi trạng thái sẽ bỏ phần đánh giá đã nhập cho nhóm này. Tiếp tục?"
            : "Đổi trạng thái sẽ bỏ lựa chọn khó khăn của nhóm này. Tiếp tục?")) return;
      setWorkgroupStatuses((prev) => ({ ...prev, [wgId]: newStatus }));

      if (newStatus === "CHI_PHOI_HOP" || newStatus === "KHONG_DUOC_GIAO") {
        setPart3Evaluations((prev) => {
          const next = { ...prev };
          delete next[wgId];
          return next;
        });
      } else if (newStatus === "CHUA_CO_DIP") {
        setPart3Evaluations((prev) => {
          const existing = prev[wgId];
          if (!existing) return prev;
          return {
            ...prev,
            [wgId]: {
              ...existing,
              status: "CHUA_CO_DIP",
              difficulties: [],
            },
          };
        });
      }
    },
    [part3Evaluations]
  );

  const updateWorkgroupEvaluation = useCallback(
    (wgId: string, updater: (prev: Partial<WorkgroupEvaluation>) => Partial<WorkgroupEvaluation>) => {
      setPart3Evaluations((prev) => {
        const current = prev[wgId] || {
          workgroupId: wgId,
          status: workgroupStatuses[wgId] || "DANG_THUC_HIEN",
          roles: commonRoleId ? [commonRoleId] : [],
          selfEvaluations: [],
          difficulties: [],
          learningTopics: [],
          topicOtherText: "",
          urgencyLevel: undefined,
        };
        return {
          ...prev,
          [wgId]: updater(current),
        };
      });
    },
    [workgroupStatuses, commonRoleId]
  );

  const submitSurvey = async () => {
    if (sending.current) return;
    sending.current = true;
    const request = new AbortController();
    controller.current = request;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      submissionId.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)),
        byte => byte.toString(16).padStart(2, "0")).join("");
      const part3Array: WorkgroupEvaluation[] = activeWorkgroupIds.map((wgId) => {
        const e = part3Evaluations[wgId] || {};
        return {
          workgroupId: wgId,
          status: workgroupStatuses[wgId] || "DANG_THUC_HIEN",
          roles: e.roles || (commonRoleId ? [commonRoleId] : ["DIRECT"]),
          selfEvaluations: e.selfEvaluations || [],
          difficulties: e.difficulties || [],
          learningTopics: e.learningTopics || [],
          topicOtherText: e.topicOtherText || undefined,
          urgencyLevel: e.urgencyLevel,
        };
      });

      const payload = {
        token: linkMeta.token,
        submissionId: submissionId.current,
        schemaVersion: schemaData.version || "3.3",
        part1: {
          provinceCode: part1.provinceCode,
          provinceName: part1.provinceName,
          districtName: part1.districtName || "Quận/Huyện",
          communeCode: part1.communeCode,
          communeName: part1.communeName,
          agencyCode: part1.agencyCode,
          agencyName: part1.agencyName,
          positionCode: part1.positionCode,
          positionName: part1.positionName,
          positionOtherText: part1.positionOtherText || undefined,
          capacities: part1.capacities || [],
          capacityOtherText: part1.capacityOtherText || undefined,
          experienceYears: part1.experienceYears,
        },
        part2: {
          workgroupStatuses: effectiveWorkgroupStatuses,
          otherWorkText: otherWorkText || undefined,
        },
        part3: isOutOfScope ? [] : part3Array,
        part4: isOutOfScope
          ? undefined
          : {
              learningFormats: part4.learningFormats || [],
              generalFeedback: part4.generalFeedback || undefined,
            },
      };

      try {sessionStorage.setItem(pendingKey,JSON.stringify({id:submissionId.current,at:Date.now()}));} catch { /* Storage may be disabled. */ }
      const res = await submitWithRetry(JSON.stringify(payload), request.signal, setRetrySeconds);

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gửi phiếu thất bại. Vui lòng thử lại.");
      }

      try {sessionStorage.removeItem(pendingKey);} catch { /* Storage may be disabled. */ }
      setSubmitSuccess(true);
    } catch (err: any) {
      if (request.signal.aborted) return;
      setSubmitError(err.message || "Lỗi mạng hoặc máy chủ khi gửi phiếu.");
    } finally {
      sending.current = false;
      setRetrySeconds(0);
      setIsSubmitting(false);
    }
  };

  return {
    step,
    setStep,
    checking, recovery, retrySeconds,
    isSubmitting,
    submitSuccess,
    submitError,
    part1,
    setPart1,
    suggestedWorkgroupIds,
    hasPositionMapping,
    commonRoleId,
    estimatedMinutes,
    workgroupStatuses,
    updateWorkgroupStatus,
    otherWorkText,
    setOtherWorkText,
    sortedWorkgroups,
    isOutOfScope,
    activeWorkgroupIds,
    part3Evaluations,
    updateWorkgroupEvaluation,
    currentPart3Index,
    setCurrentPart3Index,
    part4,
    setPart4,
    submitSurvey,
  };
}
