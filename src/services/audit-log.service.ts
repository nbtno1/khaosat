import { incident } from "@/lib/operations";
import { connectToDatabase } from "@/lib/db";
import { AuditLog, IAuditLog, AuditLogStatus } from "@/models/AuditLog";

export interface RecordLogDto {
  userId?: string;
  username: string;
  userFullName?: string;
  userRole?: string;
  organization?: string;
  action: string;
  module: string;
  description: string;
  targetResource?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  status?: AuditLogStatus;
}

export interface QueryAuditLogsDto {
  page?: number;
  limit?: number;
  search?: string;
  module?: string;
  action?: string;
  status?: string;
  username?: string;
  startDate?: string;
  endDate?: string;
}

export interface AuditLogStats {
  totalLogs: number;
  totalLoginsToday: number;
  totalMutations: number;
  failedActions: number;
  successRate: number;
}

export class AuditLogService {
  /**
   * Ghi log an toàn vào MongoDB (không bao giờ throw error làm hỏng luồng chính)
   */
  static async recordLog(dto: RecordLogDto): Promise<void> {
    try {
      await connectToDatabase();
      await AuditLog.create({
        userId: dto.userId || undefined,
        username: dto.username || "anonymous",
        userFullName: dto.userFullName || "",
        userRole: dto.userRole || "",
        organization: dto.organization || "",
        action: dto.action,
        module: dto.module,
        description: dto.description,
        targetResource: dto.targetResource || undefined,
        targetId: dto.targetId || undefined,
        details: dto.details || {},
        ipAddress: dto.ipAddress || "127.0.0.1",
        userAgent: dto.userAgent || "",
        status: dto.status || "SUCCESS",
        createdAt: new Date(),
      });
    } catch (err) {
      incident("audit.failed");
    }
  }

  /**
   * Truy vấn danh sách log có phân trang, bộ lọc và thống kê
   */
  static async queryLogs(query: QueryAuditLogsDto): Promise<{
    logs: IAuditLog[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    stats: AuditLogStats;
  }> {
    await connectToDatabase();

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 25));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};

    if (query.module && query.module !== "ALL") {
      filter.module = query.module;
    }

    if (query.action && query.action !== "ALL") {
      filter.action = query.action;
    }

    if (query.status && query.status !== "ALL") {
      filter.status = query.status;
    }

    if (query.username) {
      filter.username = { $regex: query.username, $options: "i" };
    }

    if (query.search) {
      const s = query.search.trim();
      filter.$or = [
        { description: { $regex: s, $options: "i" } },
        { username: { $regex: s, $options: "i" } },
        { userFullName: { $regex: s, $options: "i" } },
        { ipAddress: { $regex: s, $options: "i" } },
        { targetResource: { $regex: s, $options: "i" } },
      ];
    }

    if (query.startDate || query.endDate) {
      filter.createdAt = {};
      if (query.startDate) {
        filter.createdAt.$gte = new Date(/^\d{4}-\d{2}-\d{2}$/.test(query.startDate)
          ? query.startDate + "T00:00:00+07:00" : query.startDate);
      }
      if (query.endDate) {
        filter.createdAt.$lte = new Date(/^\d{4}-\d{2}-\d{2}$/.test(query.endDate)
          ? query.endDate + "T23:59:59.999+07:00" : query.endDate);
      }
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    // Thống kê tổng hợp
    const totalAllLogs = await AuditLog.countDocuments({});
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [loginsToday, totalFailed, totalMutations] = await Promise.all([
      AuditLog.countDocuments({
        action: { $in: ["LOGIN_SUCCESS", "USER_LOGIN"] },
        createdAt: { $gte: startOfToday },
      }),
      AuditLog.countDocuments({ status: "FAILED" }),
      AuditLog.countDocuments({
        action: {
          $in: [
            "UPDATE_QUESTION",
            "CLONE_SCHEMA",
            "CREATE_WORKGROUP",
            "UPDATE_WORKGROUP",
            "SYNC_ADMIN_UNITS",
            "TOGGLE_PROVINCE_STATUS",
            "RESOLVE_DUPLICATE",
            "EXPORT_EXCEL",
          ],
        },
      }),
    ]);

    const successRate =
      totalAllLogs > 0
        ? Math.round(((totalAllLogs - totalFailed) / totalAllLogs) * 100)
        : 100;

    return {
      logs: logs as unknown as IAuditLog[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      stats: {
        totalLogs: totalAllLogs,
        totalLoginsToday: loginsToday,
        totalMutations,
        failedActions: totalFailed,
        successRate,
      },
    };
  }

}
