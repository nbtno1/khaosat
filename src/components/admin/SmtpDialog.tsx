"use client";

import { useEffect, useRef, useState } from "react";
import { SmtpSchema } from "@/lib/validations/smtp";

const endpoint = "/api/admin/users/smtp-settings";
const input = "mt-1 block h-11 w-full rounded-lg border bg-white px-3 text-base font-normal disabled:bg-slate-100";

export function SmtpDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [env, setEnv] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ smtpHost: "", smtpPort: 587, smtpUser: "", smtpPass: "", testRecipient: "", fromName: "" });
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal }).then(r => r.json()).then(({ data, error }) => {
      if (!data) return setError(error || "Không đọc được cấu hình.");
      setEnv(data.source === "ENV");
      setForm(f => ({ ...f, smtpHost: data.smtpHost, smtpPort: data.smtpPort, smtpUser: data.smtpUser, fromName: data.fromName }));
      setUrl(data.appPublicUrl);
      setReady(true);
    }).catch(() => { if (!controller.signal.aborted) setError("Không đọc được cấu hình."); });
    return () => { controller.abort(); el?.close(); };
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(""); setNotice("");
    const parsed = SmtpSchema.safeParse(form);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const result = await r.json();
      if (!r.ok) setError(result.error);
      else setNotice(result.message);
    } catch { setError("Mất kết nối. Hãy kiểm tra trạng thái gửi trước khi thử lại."); }
    finally { setForm(f => ({ ...f, smtpPass: "" })); setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="mail-title" onCancel={onClose}
    className="m-auto max-h-[90dvh] w-[min(94vw,36rem)] overflow-y-auto rounded-2xl bg-white p-6 text-slate-800 shadow-xl backdrop:bg-slate-900/50">
    <form onSubmit={submit} className="space-y-4 text-sm">
      <h2 id="mail-title" className="text-xl font-bold">Cấu hình email tự động</h2>
      <p className="rounded-lg bg-sky-50 p-3 leading-relaxed">{env ? "Máy chủ đã cấp cấu hình. Liên hệ quản trị máy chủ để thay đổi." :
        "Dùng hộp thư gửi do Cục cấp. Cổng 587 dùng STARTTLS, cổng 465 dùng TLS trực tiếp. Tài khoản phải hỗ trợ SMTP AUTH LOGIN."}</p>
      <fieldset disabled={env || !ready || busy} className="space-y-3 font-medium">
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <label>Máy chủ SMTP<input required className={input} value={form.smtpHost} onChange={e => setForm({...form,smtpHost:e.target.value})}/></label>
          <label>Cổng<input type="number" min="1" max="65535" required className={input} value={form.smtpPort || ""} onChange={e => setForm({...form,smtpPort:Number(e.target.value)})}/></label>
        </div>
        <label className="block">Hộp thư gửi<input required type="email" className={input} value={form.smtpUser} onChange={e => setForm({...form,smtpUser:e.target.value})}/></label>
        <label className="block">Tên hiển thị<input required className={input} value={form.fromName} onChange={e => setForm({...form,fromName:e.target.value})}/></label>
        {!env && <label className="block">Mật khẩu SMTP hoặc mật khẩu ứng dụng<input autoComplete="new-password" type="password" className={input} placeholder="Để trống để giữ mật khẩu đã lưu" value={form.smtpPass} onChange={e => setForm({...form,smtpPass:e.target.value})}/></label>}
      </fieldset>
      <p className="break-all text-slate-600">Liên kết trong thư dùng địa chỉ <b>{url || "chưa cấu hình APP_PUBLIC_URL"}</b></p>
      <label className="block font-medium">Email nhận thư thử<input type="email" required={env} className={input} value={form.testRecipient} onChange={e => setForm({...form,testRecipient:e.target.value})}/></label>
      {error && <p role="alert" className="text-rose-800">{error}</p>}
      {notice && <p role="status" className="text-emerald-800">{notice}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" className="rounded-lg border px-4 py-2" onClick={onClose}>Đóng</button>
        <button className="civic-btn-primary rounded-lg px-4 py-2" disabled={busy || !ready}>{busy ? "Đang xử lý…" : env ? "Gửi thử" : form.testRecipient ? "Lưu và gửi thử" : "Lưu cấu hình"}</button>
      </div>
    </form>
  </dialog>;
}
