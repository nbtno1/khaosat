"use client";

import { useRef, useState } from "react";
import { inputClass } from "./RoleWorkspace";

type ArchiveEntry = { actor?:string; id: string; savedAt: string; scope: string; campaignTitle?: string };
const endpoint = "/api/admin/export/archives";

export function ReportArchiveControls({ query, ready }: { query: string; ready: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [page,setPage]=useState(1);
  const [more,setMore]=useState(false);
  const [filters,setFilters]=useState({campaign:"",province:"",date:""});
  async function listArchives(next=1) {
    const response = await fetch(endpoint+"?"+new URLSearchParams({...filters,page:String(next)}), { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "Chưa đọc được báo cáo đã lưu.");
    setPage(next);setMore(result.more);setEntries(result.data);
    return result.data.length as number;
  }

  async function showArchives(next=1) {
    if(!dialog.current?.open)dialog.current?.showModal();
    setBusy(true);
    setMessage("Đang tải kỳ báo cáo…");
    try {
      const count = await listArchives(next);
      setMessage(count ? "" : "Chưa có kỳ báo cáo đã lưu.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Chưa đọc được kho báo cáo.");
    } finally {
      setBusy(false);
    }
  }

  async function saveArchive() {
    setBusy(true);
    setMessage("Đang lưu kỳ báo cáo…");
    try {
      const response = await fetch(endpoint + "?" + query, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Chưa lưu được kỳ báo cáo.");
      setMessage("Đã lưu kỳ báo cáo theo bộ lọc đang chọn.");
      await listArchives();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Chưa lưu được kỳ báo cáo.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className={inputClass + " cursor-pointer font-semibold text-[#12457a]"} onClick={()=>showArchives()}>
      Kỳ báo cáo đã lưu
    </button>
    <dialog ref={dialog} aria-labelledby="report-archive-title"
      className="m-auto max-h-[82dvh] w-[min(94vw,580px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 backdrop:bg-slate-900/45">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="report-archive-title" className="text-lg font-bold">Kỳ báo cáo đã lưu</h2>
        <button type="button" className={inputClass} onClick={() => dialog.current?.close()}>Đóng</button>
      </div>
      <p className="mt-3 text-sm text-slate-700">Lưu B1–B6 nội bộ và danh sách mã phiếu dùng làm căn cứ theo bộ lọc hiện tại.</p>
      <button type="button" disabled={!ready || busy} onClick={saveArchive}
        className="mt-3 min-h-10 rounded-lg bg-[#12457a] px-3 font-semibold text-white disabled:opacity-50">Lưu kỳ hiện tại</button>
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void showArchives()}}>
        <input className={inputClass} aria-label="Tên đợt" placeholder="Tên đợt" value={filters.campaign} onChange={e=>setFilters({...filters,campaign:e.target.value})}/>
        <input className={inputClass} aria-label="Mã tỉnh" placeholder="Mã tỉnh" maxLength={2} value={filters.province} onChange={e=>setFilters({...filters,province:e.target.value})}/>
        <input className={inputClass} aria-label="Ngày lưu" type="date" value={filters.date} onChange={e=>setFilters({...filters,date:e.target.value})}/>
        <button className={inputClass} disabled={busy}>Tìm</button>
      </form>
      <div className="my-3 flex justify-between"><button disabled={busy||page===1} className="disabled:opacity-40" onClick={()=>showArchives(page-1)}>Trước</button>Trang {page}<button disabled={busy||!more} className="disabled:opacity-40" onClick={()=>showArchives(page+1)}>Sau</button></div>
      {entries.length > 0 && <ul className="mt-4 divide-y divide-slate-200">
        {entries.map(entry => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span>{entry.scope} · {entry.campaignTitle || "Các đợt"} · {new Date(entry.savedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span>
          <small className="break-all">Mã kỳ {entry.id} · Người tạo {entry.actor || "Chưa ghi nhận"}</small>
          <a className="font-semibold text-[#12457a] underline" href={endpoint + "/" + entry.id}>Tải ZIP</a>
        </li>)}
      </ul>}
    </dialog>
  </>;
}
