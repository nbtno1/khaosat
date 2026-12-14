"use client";

import React, { useState, useEffect, useCallback } from "react";
import { SmtpDialog } from "@/components/admin/SmtpDialog";
import { useAdminSession } from "@/components/admin/AdminSession";
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Shield,
  ShieldCheck,
  Building,
  Key,
  Lock,
  Edit,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Mail,
  MapPin,
  Clock,
  X,

  Settings,
} from "lucide-react";

interface UserItem {
  _id: string;
  username: string;
  email: string;
  fullName: string;
  organization: string;
  role: string;
  assignedProvinceCodes: string[];
  isActive: boolean;
  lastLoginAt: string | null;
  emailDeliveryStatus?: "NONE" | "SENT" | "PENDING_SMTP" | "FAILED";
  pendingActivation?: boolean;
  emailLastError?: string | null;
  createdAt: string;
}


interface UserStats {
  totalUsers: number;
  activeUsers: number;
  lockedUsers: number;
  technicalAdmins: number;
  systemAdmins: number;
  localCoordinators: number;
  reviewers: number;
}

const ROLE_INFO: Record<string, { label: string; color: string; badge: string }> = {
  SCHOOL_VIEWER: {
    label: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán",
    color: "bg-blue-50 text-blue-800 border-blue-200",
    badge: "bg-blue-700 text-white",
  },
  TECHNICAL_ADMIN: {
    label: "Cục Công nghệ thông tin",
    color: "bg-purple-50 text-purple-700 border-purple-200",
    badge: "bg-purple-600 text-white",
  },
  SYSTEM_ADMIN: {
    label: "Quản trị viên Hệ thống",
    color: "bg-blue-50 text-blue-700 border-blue-200",
    badge: "bg-blue-600 text-white",
  },
  CONTENT_ADMIN: {
    label: "Quản trị Nội dung",
    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
    badge: "bg-indigo-600 text-white",
  },
  REVIEWER: {
    label: "Thẩm tra viên",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    badge: "bg-amber-600 text-white",
  },
  PROGRESS_MONITOR: {
    label: "Giám sát Tiến độ",
    color: "bg-cyan-50 text-cyan-700 border-cyan-200",
    badge: "bg-cyan-600 text-white",
  },
  LOCAL_COORDINATOR: {
    label: "Đầu mối Địa phương",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badge: "bg-emerald-600 text-white",
  },
};

export default function UsersAdminPage() {
  const currentUser = useAdminSession();
  const isSchool = currentUser.role === "SCHOOL_VIEWER";
  const schoolHasScope = currentUser.assignedProvinceCodes.length > 0;

  const [PROVINCE_OPTIONS, setProvinceOptions] = useState<Array<{ code: string; name: string }>>([]);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/admin/catalog", { signal: c.signal })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setProvinceOptions(isSchool
          ? j.data.filter((province: { code: string }) => currentUser.assignedProvinceCodes.includes(province.code))
          : j.data);
      })
      .catch(() => { });
    return () => c.abort();
  }, [isSchool, currentUser.assignedProvinceCodes]);

  const [users, setUsers] = useState<UserItem[]>([]);
  const [stats, setStats] = useState<UserStats>({
    totalUsers: 0,
    activeUsers: 0,
    lockedUsers: 0,
    technicalAdmins: 0,
    systemAdmins: 0,
    localCoordinators: 0,
    reviewers: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [resettingUser, setResettingUser] = useState<UserItem | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserItem | null>(null);
  const [isSmtpModalOpen, setIsSmtpModalOpen] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    fullName: "",
    organization: "",
    role: "LOCAL_COORDINATOR",
    assignedProvinceCodes: [] as string[],
    isActive: true,
  });
  const [formError, setFormError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const fetchSmtpConfig = async () => {
    try {
      const res = await fetch("/api/admin/users/smtp-settings");
      const json = await res.json();
      if (json.success && json.data) {
        setSmtpConfigured(Boolean(json.data.configured));
      }
    } catch {
      // Ignored
    }
  };

  const fetchUsers = useCallback(async () => {
    if (isSchool) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchQuery) params.set("query", searchQuery);
      if (selectedRole !== "ALL") params.set("role", selectedRole);
      if (selectedStatus === "ACTIVE") params.set("isActive", "true");
      if (selectedStatus === "LOCKED") params.set("isActive", "false");

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setUsers(data.data || []);
        if (data.stats) setStats(data.stats);
      }
    } catch {
      // Ignored
    } finally {
      setLoading(false);
    }
  }, [isSchool, searchQuery, selectedRole, selectedStatus]);

  useEffect(() => {
    if (!isSchool) void fetchSmtpConfig();
  }, [isSchool]);
  useEffect(() => {
    const timer = setTimeout(() => void fetchUsers(), 200);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const effectiveRole = isSchool ? "LOCAL_COORDINATOR" : formData.role;
    if (effectiveRole === "LOCAL_COORDINATOR" && formData.assignedProvinceCodes.length === 0) {
      setFormError("Vui lòng chọn ít nhất 1 tỉnh/thành phố phụ trách cho tài khoản Đầu mối Địa phương.");
      return;
    }
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          role: effectiveRole,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.error || "Có lỗi xảy ra khi tạo tài khoản.");
        return;
      }
      setIsAddModalOpen(false);
      setActionSuccess(data.message || `Tạo tài khoản "${formData.username}" thành công.`);
      fetchUsers();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ.");
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setFormError("");
    const effectiveRole = isSchool ? "LOCAL_COORDINATOR" : formData.role;
    if (effectiveRole === "LOCAL_COORDINATOR" && formData.assignedProvinceCodes.length === 0) {
      setFormError("Tài khoản Đầu mối Địa phương phải được gán ít nhất 1 tỉnh/thành phố.");
      return;
    }
    try {
      const res = await fetch(`/api/admin/users/${editingUser._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName,
          organization: formData.organization,
          email: formData.email,
          role: effectiveRole,
          assignedProvinceCodes: formData.assignedProvinceCodes,
          isActive: formData.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.error || "Có lỗi xảy ra khi cập nhật.");
        return;
      }
      setEditingUser(null);
      setActionSuccess(`Cập nhật tài khoản "${editingUser.username}" thành công.`);
      fetchUsers();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ.");
    }
  };

  const handleToggleStatus = async (user: UserItem) => {
    try {
      const res = await fetch(`/api/admin/users/${user._id}/status`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Không thể đổi trạng thái tài khoản.");
        return;
      }
      fetchUsers();
    } catch {
      alert("Lỗi kết nối máy chủ.");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser) return;
    setFormError("");
    try {
      const res = await fetch(`/api/admin/users/${resettingUser._id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormError(data.error || "Không thể đặt lại mật khẩu.");
        return;
      }
      setResettingUser(null);
      setActionSuccess(data.message);
      fetchUsers();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ.");
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    try {
      const res = await fetch(`/api/admin/users/${deletingUser._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Không thể xóa tài khoản.");
        return;
      }
      setDeletingUser(null);
      setActionSuccess(`Đã xóa tài khoản "${deletingUser.username}".`);
      fetchUsers();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch {
      alert("Lỗi kết nối máy chủ.");
    }
  };

  const openEditModal = (user: UserItem) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      organization: user.organization,
      role: isSchool ? "LOCAL_COORDINATOR" : user.role,
      assignedProvinceCodes: user.assignedProvinceCodes || [],
      isActive: user.isActive,
    });
    setFormError("");
  };

  const openAddModal = () => {
    setFormData({
      username: "",
      email: "",
      fullName: "",
      organization: "",
      role: "LOCAL_COORDINATOR",
      assignedProvinceCodes: [],
      isActive: true,
    });
    setFormError("");
    setIsAddModalOpen(true);
  };

  const toggleProvinceSelection = (code: string) => {
    setFormData((prev) => {
      const current = prev.assignedProvinceCodes || [];
      if (current.includes(code)) {
        return { ...prev, assignedProvinceCodes: current.filter((c) => c !== code) };
      } else {
        return { ...prev, assignedProvinceCodes: [...current, code] };
      }
    });
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-slate-50">
      {/* 1. HEADER (FIXED, NO SCROLL) */}
      <div className="shrink-0 bg-white border-b border-slate-200/80 px-6 py-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              {isSchool ? "Tạo tài khoản Đơn vị" : "Quản trị Tài khoản & Phân quyền Người dùng"}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {!isSchool && <><button
              type="button"
              onClick={() => {
                setFormError("");
                setIsSmtpModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3 py-2 text-[14.5px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <span
                className={`w-2 h-2 rounded-full ${smtpConfigured ? "bg-emerald-500" : "bg-amber-500"
                  }`}
              />
              <Settings className="w-4 h-4 text-slate-500" />
              <span>{smtpConfigured ? "Email đã cấu hình" : "Cấu hình email"}</span>
            </button>

            <button
              onClick={() => fetchUsers()}
              className="inline-flex items-center gap-2 px-3 py-2 text-[15px] font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
              Làm mới
            </button></>}

            <button
              onClick={openAddModal}
              disabled={isSchool && !schoolHasScope}
              className="inline-flex items-center gap-2 px-4 py-2 text-[15px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {isSchool ? "Thêm tài khoản Đơn vị" : "Thêm tài khoản"}
            </button>
          </div>
        </div>

        {/* Success Alert Banner */}
        {actionSuccess && (
          <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-[15px] text-emerald-800 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {isSchool && <p className="mt-3 text-sm text-slate-700">{schoolHasScope
          ? "Địa bàn được giao: " + (PROVINCE_OPTIONS.map(province => province.name).join(", ") || currentUser.assignedProvinceCodes.join(", "))
          : "Tài khoản Trường chưa được giao địa bàn. Liên hệ Cục CNTT để được phân công."}</p>}
        {!isSchool && <>
        {/* 2. STATS CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div className="bg-slate-50/80 border border-slate-200/80 rounded-lg p-3">
            <div className="text-[15px] text-slate-500 font-medium">Tổng số tài khoản</div>
            <div className="text-xl font-bold text-slate-800 mt-1">{stats.totalUsers}</div>
          </div>
          <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-lg p-3">
            <div className="text-[15px] text-emerald-700 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Đang hoạt động
            </div>
            <div className="text-xl font-bold text-emerald-800 mt-1">{stats.activeUsers}</div>
          </div>
          <div className="bg-rose-50/60 border border-rose-200/80 rounded-lg p-3">
            <div className="text-[15px] text-rose-700 font-medium flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-rose-600" />
              Đã tạm khóa
            </div>
            <div className="text-xl font-bold text-rose-800 mt-1">{stats.lockedUsers}</div>
          </div>
          <div className="bg-blue-50/60 border border-blue-200/80 rounded-lg p-3">
            <div className="text-[15px] text-blue-700 font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              Đầu mối địa phương
            </div>
            <div className="text-xl font-bold text-blue-800 mt-1">{stats.localCoordinators}</div>
          </div>
        </div>

        {/* 3. TOOLBAR & FILTERS */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mt-4">
          <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo tên đăng nhập, họ tên, email, cơ quan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-[15px] bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </form>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-[15px] text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              <span>Vai trò:</span>
            </div>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="text-[15px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
            >
              <option value="ALL">Tất cả vai trò</option>
              <option value="LOCAL_COORDINATOR">Đầu mối Địa phương</option>
              <option value="SCHOOL_VIEWER">Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán</option>
              <option value="TECHNICAL_ADMIN">Cục CNTT</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-[15px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </div>
        </div>
        </>}
      </div>

      {!isSchool && <>{/* 4. MAIN DATA TABLE (SCROLLS INTERNALLY) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5">
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead className="bg-slate-50/90 border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="py-3 px-3 font-semibold text-slate-600">Tài khoản &amp; Người dùng</th>
                <th className="py-3 px-2.5 font-semibold text-slate-600 whitespace-nowrap">Vai trò RBAC</th>
                <th className="py-3 px-2.5 font-semibold text-slate-600">Cơ quan / Đơn vị</th>
                <th className="py-3 px-2.5 font-semibold text-slate-600 whitespace-nowrap">Địa bàn</th>
                <th className="py-3 px-2.5 font-semibold text-slate-600 text-center whitespace-nowrap">Trạng thái</th>
                <th className="py-3 px-2.5 font-semibold text-slate-600 whitespace-nowrap hidden 2xl:table-cell">Đăng nhập cuối</th>
                <th className="py-3 px-3 font-semibold text-slate-600 text-right whitespace-nowrap">Tác vụ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                    Đang nạp danh sách tài khoản...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Không tìm thấy tài khoản nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const roleMeta = ROLE_INFO[u.role] || {
                    label: u.role,
                    color: "bg-slate-100 text-slate-700 border-slate-200",
                    badge: "bg-slate-600 text-white",
                  };
                  const isSelf = u._id === currentUser.id;
                  const canEditRow = isSchool
                    ? u.role === "LOCAL_COORDINATOR" && !isSelf
                    : true;
                  const canLockRow = isSchool
                    ? u.role === "LOCAL_COORDINATOR" && !isSelf
                    : u.username !== "cntt_admin" && !isSelf;
                  const canDeleteRow = isSchool
                    ? u.role === "LOCAL_COORDINATOR" && !isSelf
                    : u.username !== "cntt_admin" && u.username !== "admin" && !isSelf;

                  const initials = (() => {
                    const parts = String(u.fullName || "")
                      .replace(/·/g, " ")
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean);
                    if (parts.length >= 2) {
                      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
                    }
                    if (parts.length === 1 && parts[0].length >= 2) {
                      return parts[0].slice(0, 2).toUpperCase();
                    }
                    return u.username.substring(0, 2).toUpperCase();
                  })();

                  return (
                    <tr key={u._id} className="hover:bg-slate-50/70 transition-colors align-middle">
                      <td className="py-3 px-3 min-w-[260px]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[13px] text-slate-700 shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap leading-snug">
                              <span>{u.fullName}</span>
                              {u.username === "cntt_admin" && (
                                <span title="Cục CNTT KTNN">
                                  <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                                </span>
                              )}
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                                  Tài khoản của bạn
                                </span>
                              )}
                              {u.pendingActivation && <span className="text-xs text-amber-900">Chờ kích hoạt</span>}
                              {u.emailDeliveryStatus === "SENT" && (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                  Đã gửi mail
                                </span>
                              )}
                              {u.emailDeliveryStatus === "PENDING_SMTP" && (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                                  {u.emailLastError || "Đang chờ gửi"}
                                </span>
                              )}
                              {u.emailDeliveryStatus === "FAILED" && (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                                  {u.emailLastError || "Lỗi gửi thư"}
                                </span>
                              )}
                            </div>
                            <div className="text-[12.5px] text-slate-500 font-mono flex items-center gap-1.5 mt-0.5">
                              <span className="shrink-0">@{u.username}</span>
                              <span>•</span>
                              <span className="flex items-center gap-1 truncate max-w-[220px]" title={u.email}>
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{u.email}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12.5px] font-semibold border leading-snug max-w-[220px] ${roleMeta.color}`}
                        >
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span>{roleMeta.label}</span>
                        </span>
                      </td>

                      <td className="py-3 px-2.5 text-slate-700 min-w-[200px] max-w-[280px]">
                        <div className="flex items-start gap-1.5">
                          <Building className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="leading-snug text-[13.5px]">{u.organization}</span>
                        </div>
                      </td>

                      <td className="py-3 px-2.5 whitespace-nowrap">
                        {u.assignedProvinceCodes && u.assignedProvinceCodes.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-[170px]">
                            {u.assignedProvinceCodes.slice(0, 2).map((code) => {
                              const p = PROVINCE_OPTIONS.find((opt) => opt.code === code);
                              return (
                                <span
                                  key={code}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[13px] bg-slate-100 text-slate-700 border border-slate-200"
                                >
                                  {p ? p.name : code}
                                </span>
                              );
                            })}
                            {u.assignedProvinceCodes.length > 2 && (
                              <span className="text-[13px] text-slate-500">
                                +{u.assignedProvinceCodes.length - 2} tỉnh
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[13.5px] italic">Toàn quốc</span>
                        )}
                      </td>

                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => canLockRow && handleToggleStatus(u)}
                          disabled={!canLockRow}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[13px] font-medium transition-colors ${u.isActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                            } ${canLockRow
                              ? "cursor-pointer hover:opacity-90"
                              : "opacity-70 cursor-not-allowed"
                            }`}
                          title={
                            !canLockRow
                              ? "Không được phép khóa/mở khóa tài khoản này"
                              : u.isActive
                                ? "Bấm để khóa tài khoản"
                                : "Bấm để mở khóa tài khoản"
                          }
                        >
                          {u.isActive ? (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Hoạt động
                            </>
                          ) : (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Đã khóa
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3 px-2.5 text-slate-500 text-[13px] whitespace-nowrap hidden 2xl:table-cell">
                        {u.lastLoginAt ? (
                          <div className="flex items-center gap-1 text-slate-600">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            {new Date(u.lastLoginAt).toLocaleString("vi-VN")}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Chưa đăng nhập</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {!canEditRow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[13px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                            <Lock className="w-3 h-3 text-slate-400" />
                            {isSelf ? "Không tự sửa" : "Chỉ xem"}
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEditModal(u)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                              title="Chỉnh sửa thông tin"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                setResettingUser(u);
                                setFormError("");
                              }}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                              title={u.pendingActivation ? "Gửi lại thư kích hoạt" : "Gửi liên kết đặt lại mật khẩu"}
                            >
                              <Key className="w-3.5 h-3.5" />
                            </button>

                            {canDeleteRow && (
                              <button
                                onClick={() => setDeletingUser(u)}
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Xóa tài khoản"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      </>}
      {/* MODAL 1: THÊM TÀI KHOẢN MỚI */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 text-[16px] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-blue-600" />
                {isSchool ? "Thêm Tài khoản Đơn vị Địa phương Mới" : "Thêm Tài khoản Người dùng Mới"}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5 text-[15px]">
              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Tên đăng nhập <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ví dụ: hanoi_coord"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
                  />
                </div>

                <p className="self-center text-sm text-slate-600">Người nhận tự đặt mật khẩu qua liên kết kích hoạt.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nguyễn Văn A"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Địa chỉ Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="example@sav.gov.vn"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Cơ quan / Đơn vị <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Sở Tài chính Hà Nội"
                    value={formData.organization}
                    onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Vai trò phân quyền <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={isSchool ? "LOCAL_COORDINATOR" : formData.role}
                    disabled={isSchool}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed"
                  >
                    <option value="LOCAL_COORDINATOR">Đầu mối Địa phương</option>
                    {!isSchool && (
                      <>
                        <option value="SCHOOL_VIEWER">Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán</option>
                        <option value="TECHNICAL_ADMIN">Cục Công nghệ thông tin</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Địa bàn phụ trách ({formData.assignedProvinceCodes.length} tỉnh được chọn){" "}
                  {(isSchool || formData.role === "LOCAL_COORDINATOR" || formData.role === "SCHOOL_VIEWER") && (
                    <span className="text-rose-500">*</span>
                  )}
                </label>
                <div className="max-h-28 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-2 gap-1 text-[14px]">
                  {PROVINCE_OPTIONS.map((p) => {
                    const isChecked = formData.assignedProvinceCodes.includes(p.code);
                    return (
                      <label
                        key={p.code}
                        className="flex items-center gap-1.5 p-1 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleProvinceSelection(p.code)}
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span>
                          {p.code} - {p.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <p className="rounded-lg bg-blue-50 p-3 text-sm">Thư kích hoạt được gửi tự động khi tài khoản mở. Liên kết dùng một lần, hiệu lực 24 giờ. Nếu chưa nhận thư, liên hệ Cục để gửi lại.</p>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700 font-medium">Kích hoạt tài khoản ngay</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                  >
                    Tạo tài khoản
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CHỈNH SỬA TÀI KHOẢN */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 text-[16px] flex items-center gap-2">
                <Edit className="w-4 h-4 text-blue-600" />
                Chỉnh sửa Tài khoản: @{editingUser.username}
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-5 space-y-3.5 text-[15px]">
              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Họ và tên</label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Địa chỉ Email</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Cơ quan / Đơn vị</label>
                  <input
                    type="text"
                    required
                    value={formData.organization}
                    onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Vai trò phân quyền</label>
                  <select
                    value={isSchool ? "LOCAL_COORDINATOR" : formData.role}
                    disabled={isSchool || editingUser.username === "cntt_admin" || editingUser._id === currentUser.id}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed"
                  >
                    <option value="LOCAL_COORDINATOR">Đầu mối Địa phương</option>
                    {!isSchool && (
                      <>
                        <option value="SCHOOL_VIEWER">Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán</option>
                        <option value="TECHNICAL_ADMIN">Cục Công nghệ thông tin</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Địa bàn phụ trách ({formData.assignedProvinceCodes.length} tỉnh được chọn){" "}
                  {(isSchool || formData.role === "LOCAL_COORDINATOR" || formData.role === "SCHOOL_VIEWER") && (
                    <span className="text-rose-500">*</span>
                  )}
                </label>
                <div className="max-h-28 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-2 gap-1 text-[14px]">
                  {PROVINCE_OPTIONS.map((p) => {
                    const isChecked = formData.assignedProvinceCodes.includes(p.code);
                    return (
                      <label
                        key={p.code}
                        className="flex items-center gap-1.5 p-1 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleProvinceSelection(p.code)}
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span>
                          {p.code} - {p.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>


              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    disabled={editingUser.username === "cntt_admin" || editingUser._id === currentUser.id}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700 font-medium">Trạng thái Hoạt động</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                  >
                    Lưu thay đổi
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ĐẶT LẠI MẬT KHẨU */}
      {resettingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 text-[16px] flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-600" />
                {resettingUser.pendingActivation ? "Gửi lại thư kích hoạt" : "Gửi liên kết đặt lại mật khẩu"}
              </h3>
              <button
                onClick={() => setResettingUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="p-5 space-y-3.5 text-[15px]">
              <p className="text-slate-600">
                Tài khoản{" "}
                <strong className="text-slate-900">@{resettingUser.username}</strong> (
                {resettingUser.fullName}):
              </p>

              {formError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700">
                  {formError}
                </div>
              )}

              <p className="rounded-lg bg-amber-50 p-3">Liên kết mới gửi tới <strong>{resettingUser.email}</strong> có hiệu lực {resettingUser.pendingActivation ? "24 giờ" : "15 phút"}. Liên kết cũ sẽ bị thu hồi.</p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setResettingUser(null)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-2xs cursor-pointer"
                >
                  Gửi liên kết
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!isSchool && isSmtpModalOpen && <SmtpDialog onClose={() => {
        setIsSmtpModalOpen(false);
        void fetchSmtpConfig();
      }} />}

      {/* MODAL 4: XÁC NHẬN XÓA TÀI KHOẢN */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden border border-slate-200">
            <div className="p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-800 text-[16px]">Xác nhận xóa tài khoản</h3>
              <p className="text-[15px] text-slate-600">
                Bạn có chắc chắn muốn xóa tài khoản{" "}
                <strong className="text-slate-900">@{deletingUser.username}</strong> (
                {deletingUser.fullName})? Hành động này không thể hoàn tác.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingUser(null)}
                  className="px-3.5 py-1.5 text-[15px] text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleDeleteUser}
                  className="px-4 py-1.5 text-[15px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs cursor-pointer"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
