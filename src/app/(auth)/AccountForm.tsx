"use client";
import { useState, useEffect } from "react";
import { AppLogo } from "@/components/common/AppLogo";
import { ForgotSchema, ResetPasswordSchema } from "@/lib/validations/user-admin.schema";

export function AccountForm({ setting = false }: { setting?: boolean }) {
  const [validLink, setValidLink] = useState<boolean | null>(null);
  useEffect(() => {
    if (!setting) return;
    const check = () => setValidLink(/^[a-f0-9]{64}$/.test(location.hash.slice(1)));
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [setting]);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setError("");
    if (setting && values.get("password") !== values.get("confirm")) return setError("Mật khẩu xác nhận chưa khớp.");
    const input = setting ? ResetPasswordSchema.safeParse({ token: location.hash.slice(1), newPassword: values.get("password") })
      : ForgotSchema.safeParse({ email: values.get("email") });
    if (!input.success) return setError(setting ? input.error.issues[0].message : "Địa chỉ email không hợp lệ.");
    setBusy(true);
    try {
      const res = await fetch(setting ? "/api/auth/reset-password" : "/api/auth/forgot-password", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input.data),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      history.replaceState(null, "", location.pathname);
      setDone(data.message);
    } catch { setError("Không kết nối được máy chủ. Vui lòng thử lại."); }
    finally { setBusy(false); }
  }
  const field = "mt-2 block h-12 w-full rounded-xl border bg-slate-50 px-3 text-base";
  return <main className="flex h-dvh overflow-auto p-4">
    <section className="civic-panel civic-top-accent m-auto w-full max-w-md space-y-5 rounded-2xl p-7">
      <AppLogo size="lg" className="mx-auto" />
      <h1 className="text-center text-2xl font-bold">{setting ? "Đặt mật khẩu" : "Quên mật khẩu"}</h1>
      {done ? <p role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-900">{done}</p> :
      setting && !validLink ? validLink === null ? <p role="status">Đang kiểm tra liên kết…</p> :
      <div role="alert" className="space-y-3 rounded-xl bg-amber-50 p-4 text-amber-950">
        <p>Liên kết thiếu mã hoặc không đúng định dạng. Hãy mở lại toàn bộ liên kết trong email.</p>
        <p>Nếu chưa kích hoạt tài khoản, liên hệ Cục để nhận lại thư mời.</p>
        <a href="/quen-mat-khau" className="block font-semibold underline">Yêu cầu liên kết đặt lại mật khẩu</a>
      </div> :
      <form onSubmit={save} className="space-y-4">
        {setting ? <>
          <p className="text-sm text-slate-600">Dùng ít nhất 12 ký tự, tối đa 72 byte.</p>
          <label className="block">Mật khẩu mới<input className={field} type="password" name="password" autoComplete="new-password" required /></label>
          <label className="block">Xác nhận mật khẩu<input className={field} type="password" name="confirm" autoComplete="new-password" required /></label>
        </> : <>
          <p className="text-sm text-slate-600">Nhập email đã đăng ký để nhận liên kết dùng một lần. Nếu chưa kích hoạt tài khoản, liên hệ Cục để gửi lại thư mời.</p>
          <label className="block">Địa chỉ email<input className={field} type="email" name="email" autoComplete="email" required /></label>
        </>}
        {error && <p role="alert" className="text-rose-800">{error}</p>}
        <button disabled={busy} className="civic-btn-primary h-12 w-full rounded-xl font-semibold">{busy ? "Đang xử lý…" : setting ? "Lưu mật khẩu" : "Gửi liên kết"}</button>
      </form>}
      <a href="/login" className="block text-center font-semibold text-[#12457a]">Quay lại đăng nhập</a>
    </section>
  </main>;
}
