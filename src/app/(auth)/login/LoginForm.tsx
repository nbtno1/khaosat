"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, User, AlertCircle, Eye, EyeOff } from "lucide-react";
import { AppLogo } from "@/components/common/AppLogo";

export default function LoginForm({ presets, expired }: {
  presets?: { username: string; password: string; label: string }[];
  expired: boolean;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const errorNotice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errorMessage) errorNotice.current?.focus();
  }, [errorMessage]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage("Vui lòng điền đầy đủ tên đăng nhập và mật khẩu.");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(res.status === 403
          ? `${data.error || "Tài khoản chưa được phép đăng nhập."} Liên hệ quản trị viên để kiểm tra tài khoản.`
          : data.error || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
        return;
      }

      router.push("/admin/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("Không thể kết nối đến máy chủ xác thực.");
    } finally {
      setIsLoading(false);
    }
  };

  const setPresetUser = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setErrorMessage("");
  };

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full overflow-y-auto civic-ambient-bg flex flex-col justify-between items-center py-8 px-4">
      <div className="hidden sm:block" />

      <div className="w-full max-w-[440px] shrink-0 civic-panel civic-top-accent rounded-2xl p-8 sm:p-10 flex flex-col my-auto overflow-hidden">
        <div className="flex flex-col items-center text-center mb-7">
          <AppLogo size="lg" className="mb-3.5" />
          <span className="text-[13.5px] font-bold uppercase tracking-[0.06em] text-[#12457a]">
            Kiểm toán nhà nước
          </span>
          <h1 className="text-[24px] font-bold text-[#0e1c2e] tracking-[-0.025em] mt-1">
            Hệ thống Quản lý Khảo sát
          </h1>
          <p className="text-[15px] text-slate-500 mt-1.5">
            Đánh giá năng lực tài chính, tài sản công cấp xã
          </p>
        </div>

        {expired && !errorMessage && (
          <p role="status" className="mb-5 rounded-xl bg-sky-50 p-3 text-sm text-slate-800">Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.</p>
        )}
        {errorMessage && (
          <div role="alert" tabIndex={-1} ref={errorNotice} className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-[14.5px]">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <span className="leading-snug font-medium">{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label htmlFor="login-username" className="block text-[15px] font-semibold text-slate-700 mb-2">
              Tên đăng nhập
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-5 h-5" />
              </div>
              <input
                type="text"
                id="login-username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập"
                className="w-full h-[48px] pl-11 pr-4 rounded-[11px] border-[1.5px] border-slate-300 bg-[#f8fafc] hover:bg-white focus:bg-white focus:outline-none focus:border-[#12457a] focus:ring-4 focus:ring-[#12457a]/12 text-[16px] text-[#0e1c2e] transition-all"
                required
                autoFocus
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-[15px] font-semibold text-slate-700 mb-2">
              Mật khẩu
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-5 h-5" />
              </div>
              <input
                id="login-password"
                autoComplete="current-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full h-[48px] pl-11 pr-12 rounded-[11px] border-[1.5px] border-slate-300 bg-[#f8fafc] hover:bg-white focus:bg-white focus:outline-none focus:border-[#12457a] focus:ring-4 focus:ring-[#12457a]/12 text-[16px] text-[#0e1c2e] transition-all"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-[#12457a] transition-colors cursor-pointer"
                title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-[50px] mt-2 px-5 rounded-[11px] civic-btn-primary font-semibold text-[16.5px] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? (
              <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>Đăng nhập hệ thống</span>
            )}
          </button>
        </form>

        <a className="mt-4 text-center font-semibold text-[#12457a] hover:underline" href="/quen-mat-khau">Quên mật khẩu?</a>

        {presets && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-3 text-sm text-amber-900">Bản trình diễn · Dữ liệu minh họa, tài khoản tạm</p>
            <div className="flex flex-wrap gap-2">
              {presets.map(({ username, password, label }) => (
                <button type="button" key={username} onClick={() => setPresetUser(username, password)}
                  className="min-h-10 rounded-lg border px-3 py-2 font-semibold text-[#12457a] hover:bg-slate-50">
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-500">Chọn nhóm để điền thông tin, sau đó bấm Đăng nhập.</p>
          </div>
        )}
      </div>

      <div className="text-center text-[14px] text-slate-500 py-2">
        © 2026 Trường Đào tạo & Bồi dưỡng nghiệp vụ kiểm toán — Kiểm toán nhà nước
      </div>
    </div>
  );
}
