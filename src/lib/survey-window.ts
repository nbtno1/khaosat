export interface WindowCampaignInput {
  status: string;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
}

export interface WindowLinkInput {
  status: string;
  openFrom?: Date | string | null;
  openUntil?: Date | string | null;
}

export type SurveyWindowResult =
  | { ok: true }
  | { ok: false; code: "LINK_UNAVAILABLE" | "CAMPAIGN_CLOSED" | "OUTSIDE_WINDOW"; message: string };

function fmtVn(date: Date): string {
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function surveyAvailability(campaign: WindowCampaignInput | null | undefined, link: WindowLinkInput, now = new Date()) {
  const toTimes = (values: Array<Date | string | null | undefined>) => values
    .map(value => value ? new Date(value).getTime() : NaN).filter(Number.isFinite);
  const start = Math.max(-Infinity, ...toTimes([campaign?.startDate, link.openFrom]));
  const end = Math.min(Infinity, ...toTimes([campaign?.endDate, link.openUntil]));
  const check = checkSurveyWindow(campaign, link, now);
  const status = check.ok ? "ACTIVE"
    : link.status === "EXPIRED" || campaign?.status === "CLOSED" || now.getTime() > end ? "EXPIRED"
    : link.status === "PAUSED" ? "PAUSED" : "NOT_OPEN";
  return {
    status,
    startsAt: Number.isFinite(start) ? new Date(start).toISOString() : null,
    endsAt: Number.isFinite(end) ? new Date(end).toISOString() : null,
  } as const;
}

export function checkSurveyWindow(
  campaign: WindowCampaignInput | null | undefined,
  link: WindowLinkInput | null | undefined,
  now: Date = new Date()
): SurveyWindowResult {
  if (!link || link.status !== "ACTIVE") {
    return {
      ok: false,
      code: "LINK_UNAVAILABLE",
      message: "Đường dẫn khảo sát không tồn tại, đã tạm dừng hoặc đã hết hạn.",
    };
  }

  if (!campaign || campaign.status !== "OPEN") {
    return {
      ok: false,
      code: "CAMPAIGN_CLOSED",
      message: "Đợt khảo sát chưa mở hoặc đã kết thúc.",
    };
  }

  const nowMs = now.getTime();

  if (campaign.startDate) {
    const start = new Date(campaign.startDate);
    if (!Number.isNaN(start.getTime()) && nowMs < start.getTime()) {
      return {
        ok: false,
        code: "OUTSIDE_WINDOW",
        message: `Đợt khảo sát chưa đến thời gian mở (mở từ ${fmtVn(start)}).`,
      };
    }
  }

  if (campaign.endDate) {
    const end = new Date(campaign.endDate);
    if (!Number.isNaN(end.getTime()) && nowMs > end.getTime()) {
      return {
        ok: false,
        code: "OUTSIDE_WINDOW",
        message: `Đợt khảo sát đã hết thời gian tiếp nhận (kết thúc lúc ${fmtVn(end)}).`,
      };
    }
  }

  if (link.openFrom) {
    const from = new Date(link.openFrom);
    if (!Number.isNaN(from.getTime()) && nowMs < from.getTime()) {
      return {
        ok: false,
        code: "OUTSIDE_WINDOW",
        message: `Liên kết khảo sát của địa bàn sẽ mở từ ${fmtVn(from)}.`,
      };
    }
  }

  if (link.openUntil) {
    const until = new Date(link.openUntil);
    if (!Number.isNaN(until.getTime()) && nowMs > until.getTime()) {
      return {
        ok: false,
        code: "OUTSIDE_WINDOW",
        message: `Liên kết khảo sát của địa bàn đã đóng lúc ${fmtVn(until)}.`,
      };
    }
  }

  return { ok: true };
}
