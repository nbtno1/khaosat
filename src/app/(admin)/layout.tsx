"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  QrCode,
  Layers,
  FileCheck2,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  BookOpen,
  MapPin,
  HelpCircle,
  Users,
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { AppLogo } from "@/components/common/AppLogo";
import { AdminSessionContext, type AdminUser } from "@/components/admin/AdminSession";
import { canAccessAdmin, resourceForAdminPage } from "@/lib/admin-policy";

const sidebarPreferenceKey = "khaosat-admin-sidebar-collapsed";

interface CurrentUser {
  id: string;
  username: string;
  fullName: string;
  role: AdminUser["role"];
  roleLabel: string;
  organization: string;
  assignedProvinceCodes: string[];
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const mobileMenu = useRef<HTMLDialogElement>(null);
  const [sessionError, setSessionError] = useState("");

  // Self-service change password modal state
  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false);
  const passwordTrigger = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isPwdModalOpen) passwordTrigger.current?.focus();
  }, [isPwdModalOpen]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");
  const [isChangingPwd, setIsChangingPwd] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          let expired = false;
          try {
            expired = sessionStorage.getItem("khaosat-signed-in") === "true";
            sessionStorage.removeItem("khaosat-signed-in");
          } catch { /* storage may be disabled */ }
          router.replace(expired ? "/login?reason=session" : "/login");
          return null;
        }
        const data = await res.json();
        if (!res.ok || !data.success) throw Error(data.error || "Không tải được phiên làm việc.");
        return data;
      })
      .then((data) => {
        if (data?.user) {
          setCurrentUser(data.user);
          try { sessionStorage.setItem("khaosat-signed-in", "true"); } catch { /* storage may be disabled */ }
        }
      })
      .catch((error) => {
        if (error.name !== "AbortError") setSessionError(error.message);
      });
    return () => controller.abort();
  }, [router]);

  useEffect(() => {
    try {
      setSidebarCollapsed(window.localStorage.getItem(sidebarPreferenceKey) === "true");
    } catch {
      // Storage unavailable
    }
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) mobileMenu.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function toggleSidebar() {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      window.localStorage.setItem(sidebarPreferenceKey, String(next));
    } catch {
      // Ignored
    }
  }

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignored
    } finally {
      try { sessionStorage.removeItem("khaosat-signed-in"); } catch { /* storage may be disabled */ }
      router.push("/login");
      router.refresh();
    }
  };

  const openChangePassword = () => {
    passwordTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwdError("");
    setPwdSuccess("");
    setIsPwdModalOpen(true);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError("");
    setPwdSuccess("");
    if (newPassword !== confirmPassword) {
      setPwdError("Mật khẩu xác nhận không khớp với mật khẩu mới.");
      return;
    }
    setIsChangingPwd(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPwdError(data.error || "Không thể đổi mật khẩu.");
        return;
      }
      setPwdSuccess("Đã cập nhật mật khẩu cá nhân thành công!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        setIsPwdModalOpen(false);
        setPwdSuccess("");
      }, 1500);
    } catch {
      setPwdError("Lỗi kết nối máy chủ.");
    } finally {
      setIsChangingPwd(false);
    }
  };

  const navItems = [
    {
      label: "Tổng quan & Tiến độ",
      href: "/admin/dashboard",
      icon: LayoutDashboard,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER", "LOCAL_COORDINATOR"],
    },
    {
      label: "Đợt khảo sát & Mã QR",
      href: "/admin/campaigns",
      icon: QrCode,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER"],
    },
    {
      label: "Rà soát nghi trùng",
      href: "/admin/reviews/duplicates",
      icon: FileCheck2,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER"],
    },
    {
      label: "Phân tích 6 Bảng",
      href: "/admin/analytics",
      icon: Layers,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER", "LOCAL_COORDINATOR"],
    },
    {
      label: "Đề xuất đào tạo",
      href: "/admin/training-proposals",
      icon: GraduationCap,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER", "LOCAL_COORDINATOR"],
    },
    {
      label: "Danh mục Tỉnh, Xã",
      href: "/admin/administrative-units",
      icon: MapPin,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER"],
    },
    {
      label: "Quản trị Bộ câu hỏi",
      href: "/admin/questions",
      icon: HelpCircle,
      roles: ["TECHNICAL_ADMIN"],
    },
    {
      label: "Tài khoản người dùng",
      href: "/admin/users",
      icon: Users,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER"],
    },
    {
      label: "Hướng dẫn sử dụng",
      href: "/admin/guide",
      icon: BookOpen,
      roles: ["TECHNICAL_ADMIN", "SCHOOL_VIEWER", "LOCAL_COORDINATOR"],
    },
    {
      label: "Nhật ký hệ thống",
      href: "/admin/audit-logs",
      icon: ShieldCheck,
      roles: ["TECHNICAL_ADMIN"],
    },
  ];

  const visibleNavItems = navItems.filter((item) => {
    const resource = resourceForAdminPage(item.href);
    return currentUser && resource && canAccessAdmin(currentUser.role, resource);
  });
  const resource = resourceForAdminPage(pathname);
  const allowed =
    pathname === "/admin" ||
    Boolean(currentUser && resource && canAccessAdmin(currentUser.role, resource));
  if (!currentUser) {
    return (
      <div className="h-screen flex items-center justify-center p-6">
        <div role={sessionError ? "alert" : "status"}>
          <p>{sessionError || "Đang kiểm tra phiên làm việc…"}</p>
          {sessionError && (
            <button className="mt-4 underline" onClick={() => window.location.reload()}>
              Thử tải lại
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen max-h-screen w-screen overflow-hidden civic-ambient-bg flex flex-col lg:flex-row">
      {/* 1. DESKTOP VERTICAL SIDEBAR */}
      <aside
        id="admin-sidebar"
        className={`hidden h-full shrink-0 flex-col border-r border-slate-200/80 bg-white shadow-[4px_0_24px_-12px_rgba(15,38,68,0.08)] motion-safe:transition-[width] motion-safe:duration-200 lg:flex print:hidden ${sidebarCollapsed ? "w-[72px]" : "w-[268px]"
          }`}
      >
        <AdminSidebar
          pathname={pathname}
          visibleNavItems={visibleNavItems}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenChangePassword={openChangePassword}
          collapsed={sidebarCollapsed}
          onToggle={toggleSidebar}
        />
      </aside>

      {/* 2. MOBILE TOPBAR & DRAWER */}
      <div className="lg:hidden shrink-0 bg-white/95 backdrop-blur-md border-b border-slate-200/90 z-40 civic-top-accent print:hidden">
        <div className="px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                mobileMenu.current?.showModal();
                setIsMobileMenuOpen(true);
              }}
              className="p-2.5 rounded-xl text-slate-700 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              aria-label="Mở menu điều hướng"
              aria-controls="admin-mobile-menu"
              aria-expanded={isMobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href="/admin/dashboard" className="flex items-center gap-2.5">
              <AppLogo size="sm" />
              <div title={`${currentUser.roleLabel} · ${currentUser.organization}`}>
                <div className="text-[12px] font-bold text-[#12457a] leading-tight">
                  Kiểm toán nhà nước
                </div>
                <div className="text-[15px] font-bold text-[#0e1c2e] truncate max-w-[190px] leading-tight">
                  Khảo sát cấp xã
                </div>
              </div>
            </Link>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="p-2.5 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Đăng xuất"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      <dialog
        id="admin-mobile-menu"
        ref={mobileMenu}
        aria-label="Menu điều hướng"
        onClose={() => setIsMobileMenuOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) mobileMenu.current?.close();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[280px] max-w-[85vw] border-0 p-0 backdrop:bg-slate-900/45 lg:hidden"
      >
        <AdminSidebar
          pathname={pathname}
          visibleNavItems={visibleNavItems}
          currentUser={currentUser}
          onLogout={() => {
            mobileMenu.current?.close();
            void handleLogout();
          }}
          onOpenChangePassword={() => {
            mobileMenu.current?.close();
            openChangePassword();
          }}
          onCloseMobile={() => mobileMenu.current?.close()}
        />
      </dialog>

      {/* 3. MAIN CONTENT WORKSPACE - FULL HEIGHT, ZERO-PAGE-SCROLL */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <main className="flex-1 min-h-0 h-full w-full overflow-hidden flex flex-col">
          <AdminSessionContext.Provider value={currentUser}>
            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
              <div className="shrink-0 px-4 py-2 text-sm bg-amber-50 border-b border-amber-200 text-amber-950 print:hidden">
                <strong>Dữ liệu minh họa</strong> ·{" "}
                {currentUser.role === "LOCAL_COORDINATOR"
                  ? `Đơn vị (${currentUser.organization})`
                  : currentUser.role === "SCHOOL_VIEWER"
                    ? "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán"
                    : currentUser.roleLabel}
              </div>
            )}
            {allowed ? (
              children
            ) : (
              <div role="alert" className="p-6 sm:p-10">
                <h1 className="text-2xl font-semibold">Nội dung ngoài quyền truy cập</h1>
                <p className="mt-3 text-lg text-slate-600">
                  Tài khoản này không được cấp quyền vào chức năng đang chọn.
                </p>
                <Link className="inline-block mt-5 text-[#12457a] underline" href="/admin/dashboard">
                  Về tổng quan của tôi
                </Link>
              </div>
            )}
          </AdminSessionContext.Provider>
        </main>
      </div>

      {/* MODAL TỰ ĐỔI MẬT KHẨU CÁ NHÂN */}
      {isPwdModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-[16px] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#12457a]" />
                Đổi mật khẩu cá nhân
              </h3>
              <button
                type="button"
                onClick={() => setIsPwdModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="p-5 space-y-3.5 text-[14.5px]">
              <div className="text-slate-600">
                Tài khoản đang đăng nhập:{" "}
                <strong className="text-slate-900 font-mono">@{currentUser.username}</strong>
              </div>

              {pwdError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{pwdError}</span>
                </div>
              )}

              {pwdSuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{pwdSuccess}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mật khẩu hiện tại <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  autoFocus
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Nhập mật khẩu đang dùng..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mật khẩu mới (ít nhất 12 ký tự, tối đa 72 byte) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsPwdModalOpen(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isChangingPwd}
                  className="px-4 py-1.5 font-semibold text-white bg-[#12457a] hover:bg-[#0e3560] disabled:opacity-60 rounded-lg shadow-2xs cursor-pointer"
                >
                  {isChangingPwd ? "Đang lưu..." : "Lưu mật khẩu mới"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminSidebarProps {
  pathname: string;
  visibleNavItems: Array<{
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: string[];
  }>;
  currentUser: CurrentUser | null;
  onLogout: () => void;
  onOpenChangePassword: () => void;
  onCloseMobile?: () => void;
  collapsed?: boolean;
  onToggle?: () => void;
}

function AdminSidebar({
  pathname,
  visibleNavItems,
  currentUser,
  onLogout,
  onOpenChangePassword,
  onCloseMobile,
  collapsed = false,
  onToggle,
}: AdminSidebarProps) {
  const toggleLabel = collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng";
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <div className="flex flex-col h-full bg-white/95 overflow-hidden civic-top-accent">
      {/* Brand & Logo Header */}
      <div
        className={`flex shrink-0 items-center gap-1.5 border-b border-slate-100 ${collapsed ? "flex-col px-2 py-3" : "justify-between px-3 py-4"
          }`}
      >
        <Link
          href="/admin/dashboard"
          onClick={onCloseMobile}
          className="flex min-w-0 items-center gap-2.5"
          aria-label="Về tổng quan quản trị"
          title={collapsed ? "Về tổng quan quản trị" : undefined}
        >
          <span className="shrink-0">
            <AppLogo size="sm" />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-[15px] font-bold leading-snug tracking-tight text-[#0f2e54]">
                Kiểm toán nhà nước
              </div>
              <div className="text-[13.5px] font-medium text-slate-500 mt-0.5">Khảo sát cấp xã</div>
            </div>
          )}
        </Link>

        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-controls="admin-sidebar"
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            title={toggleLabel}
            className="grid min-h-10 min-w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-[#12457a] transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-[#12457a]"
          >
            <ToggleIcon className="size-5" aria-hidden="true" />
          </button>
        )}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu điều hướng"
            className="grid size-11 place-items-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Section */}
      <div className={`flex-1 min-h-0 overflow-y-auto py-4 ${collapsed ? "px-2" : "px-3"}`}>
        <nav className="space-y-1" aria-label="Điều hướng quản trị">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={`relative flex h-11 items-center rounded-[10px] text-[15.5px] motion-safe:transition-colors ${collapsed ? "justify-center px-2" : "gap-3 px-3.5"
                  } ${isActive
                    ? "bg-gradient-to-r from-[#eaf2fc] to-[#f3f8ff] text-[#0f3d6e] font-semibold shadow-[inset_0_0_0_1px_rgba(18,69,122,0.14)]"
                    : "text-slate-700 font-medium hover:text-[#0f3d6e] hover:bg-slate-100/75"
                  }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r-full bg-[#12457a]" />
                )}
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 transition-colors ${isActive ? "text-[#12457a]" : "text-slate-400"
                    }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer User Info + Đổi mật khẩu + Đăng xuất */}
      <div
        className={`flex shrink-0 border-t border-slate-100 bg-slate-50/50 py-3 ${collapsed ? "flex-col items-center justify-center gap-1.5 px-2" : "flex-col gap-2 px-4"
          }`}
      >
        {!collapsed && (
          <div className="min-w-0">
            <div
              className="text-[14px] font-semibold leading-snug text-[#111b27] truncate"
              title={currentUser?.fullName || "Quản trị viên"}
            >
              {currentUser?.fullName || "Quản trị viên"}
            </div>
            <div
              className="text-[12.5px] leading-snug text-slate-500 line-clamp-2"
              title={currentUser?.roleLabel || "Quản trị"}
            >
              {currentUser?.roleLabel || "Quản trị"}
            </div>
          </div>
        )}

        <div className={`flex items-center gap-1.5 ${collapsed ? "flex-col" : "w-full"}`}>
          <button
            type="button"
            onClick={onOpenChangePassword}
            aria-label="Đổi mật khẩu cá nhân"
            title="Đổi mật khẩu cá nhân"
            className={`inline-flex items-center justify-center gap-1 rounded-lg text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-200/70 cursor-pointer ${collapsed
              ? "p-2 border border-slate-200 bg-white"
              : "flex-1 border border-slate-200/90 bg-white px-2.5 py-1.5"
              }`}
          >
            <KeyRound className="size-3.5 shrink-0 text-[#12457a]" aria-hidden="true" />
            {!collapsed && <span>Đổi MK</span>}
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className={`inline-flex items-center justify-center gap-1 rounded-lg text-[13px] font-semibold text-rose-700 transition-colors hover:bg-rose-50 hover:text-rose-800 cursor-pointer ${collapsed
              ? "p-2 border border-rose-200/80 bg-white"
              : "flex-1 border border-rose-200/80 bg-white px-2.5 py-1.5"
              }`}
          >
            <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
