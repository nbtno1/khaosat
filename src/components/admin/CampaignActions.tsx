"use client";
import { useState } from "react";
import type { CampaignOverview } from "@/lib/campaign-overview";
import type { ProvinceLinkItem } from "@/services/campaign-link.service";

const button = "rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800 disabled:opacity-50";
const primary = "rounded-lg bg-[#12457a] px-4 py-2 font-semibold text-white disabled:opacity-50";
const input = "block w-full rounded-lg border border-slate-300 p-2 mt-1 bg-white";
const endpoint = "/api/admin/campaigns/overview";

export function CampaignActions({campaign, links, versions, reload}: {
  campaign?: CampaignOverview; links: ProvinceLinkItem[]; versions: string[];
  reload: (code:string)=>Promise<void>;
}) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [picked,setPicked] = useState<string[]>([]);
  const [targets,setTargets] = useState<Record<string,number>>({});
  const [mode,setMode] = useState("active");
  const chosen = links.filter(l=>picked.includes(l.provinceCode));
  const eligible = links.filter(l=>l.status!=="EXPIRED");
  const active = eligible.filter(l=>l.availability?.status==="ACTIVE");
  const names = chosen.map(l=>l.provinceName).join(", ");
  async function execute(task:()=>Promise<void>){
    setBusy(true);
    setMessage("");
    try {await task();} catch(e){setMessage(e instanceof Error?e.message:"Chưa hoàn tất thao tác.");}
    finally {setBusy(false);}
  }
  async function save(method:string,body:object){
    const res=await fetch(endpoint,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await res.json();
    if(!res.ok) throw Error(data.error||"Không thể lưu.");
    setTargets({});
    setPicked([]);
    await reload(data.code||data.data.code);
    setMessage("Đã lưu thay đổi.");
  }
  function change(status?:"OPEN"|"CLOSED"){
    if(!campaign)return;
    if(status && !confirm(status==="OPEN"?"Chỉ mở theo lịch cho "+chosen.length+" địa bàn sau?\n"+names:"Đóng toàn bộ đợt "+campaign.code+"?"))return;
    void execute(()=>save("PATCH",{code:campaign.code,startDate:campaign.startDate,endDate:campaign.endDate,
      status,selected:status==="OPEN"?picked:undefined,targets}));
  }
  async function download(){
    if(!campaign)return;
    if(mode==="active" && chosen.some(l=>l.availability?.status!=="ACTIVE"))throw Error("Có tỉnh chưa nhận phiếu. Chọn QR chuẩn bị hoặc chỉ chọn tỉnh đang nhận.");
    const params=new URLSearchParams({campaign:campaign.code,provinces:picked.join(","),mode});
    const response=await fetch("/api/admin/campaigns/qr-zip?"+params);
    if(!response.ok)throw Error("Kiểm tra trạng thái và tải lại danh sách tỉnh.");
    const url=URL.createObjectURL(await response.blob());
    const anchor=document.createElement("a");
    anchor.href=url;
    anchor.download="QR_"+campaign.code+"_"+mode+".zip";
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  return <section className="my-4 space-y-3 rounded-xl border bg-white p-4 text-sm text-slate-800">
    <details open={!campaign}>
      <summary className="cursor-pointer font-bold text-[#12457a]">Tạo đợt khảo sát mới</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={event=>{
        event.preventDefault();
        const data=Object.fromEntries(new FormData(event.currentTarget));
        void execute(()=>save("POST",{...data,startDate:data.startDate+":00+07:00",endDate:data.endDate+":00+07:00"}));
      }}>
        <label>Mã đợt<input className={input} required name="code" maxLength={40} placeholder="Ví dụ KS-01"/></label>
        <label>Tên đợt<input className={input} required name="title" minLength={3} maxLength={200}/></label>
        <label>Bộ phiếu đã duyệt<select className={input} required name="schemaVersion">{versions.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Mở từ (giờ Việt Nam)<input className={input} required type="datetime-local" name="startDate"/></label>
        <label>Đóng lúc (giờ Việt Nam)<input className={input} required type="datetime-local" name="endDate"/></label>
        <button className={primary+" self-end"} disabled={busy||!versions.length}>Tạo bản nháp</button>
      </form>
    </details>
    {campaign && <details open={campaign.status==="DRAFT"}>
      <summary className="cursor-pointer font-bold text-[#12457a]">Phạm vi mở đợt, chỉ tiêu và tải QR · {campaign.code}</summary>
      <p className="my-2">Để trống nếu chưa giao chỉ tiêu. Khi mở đợt, chỉ các địa bàn đã chọn được nhận phiếu theo lịch.</p>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={()=>setPicked(eligible.map(l=>l.provinceCode))}>Chọn tất cả</button>
          <button className={button} onClick={()=>setPicked(active.map(l=>l.provinceCode))}>Chọn tỉnh đang nhận</button>
          <button className={button} onClick={()=>setPicked([])}>Bỏ chọn</button>
        </div>
        <div className="grid max-h-72 gap-x-6 overflow-auto rounded-lg border px-3 md:grid-cols-2">
          {links.map(l=>{
            const k=l.provinceCode;
            const count=targets[k]??l.target??0;
            return <div key={k} className="flex items-center justify-between gap-2 border-b py-2">
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={picked.includes(k)} disabled={l.status==="EXPIRED"}
                onChange={e=>setPicked(e.target.checked?[...picked,k]:picked.filter(x=>x!==k))}/>
                <span>{l.provinceName}<small className="block text-slate-600">{l.totalSubmissions} phiếu · {count?"Mục tiêu "+count+" · "+Math.round(l.totalSubmissions/count*100)+"%":"Chưa giao chỉ tiêu"}</small></span>
              </label>
              <input type="number" min={0} max={1000000} aria-label={"Chỉ tiêu "+l.provinceName} className="w-24 rounded border p-2" placeholder="Chỉ tiêu" value={count||""}
                onChange={e=>setTargets({...targets,[k]:Number(e.target.value)})}/>
            </div>;
          })}
        </div>
        <p aria-live="polite">Đã chọn {picked.length} địa bàn. {names}</p>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={()=>change()} disabled={!Object.keys(targets).length}>Lưu chỉ tiêu</button>
          {campaign.status==="OPEN"?<button className={button} onClick={()=>change("CLOSED")}>Đóng đợt</button>:
            <button className={primary} disabled={!picked.length} onClick={()=>change("OPEN")}>Mở đợt cho tỉnh đã chọn</button>}
          <select className={button} aria-label="Loại QR" value={mode} onChange={e=>setMode(e.target.value)}>
            <option value="active">QR đang nhận phiếu</option><option value="prepare">QR chuẩn bị phát hành</option>
          </select>
          <button className={button} disabled={!picked.length} onClick={()=>execute(download)}>Tải {picked.length} QR (.ZIP)</button>
        </div>
      </fieldset>
    </details>}
    {(busy||message)&&<p role="status" className="text-[#12457a]">{busy?"Đang xử lý…":message}</p>}
  </section>;
}
