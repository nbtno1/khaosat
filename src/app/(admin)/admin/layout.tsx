import {cookies} from "next/headers";
import {NextRequest} from "next/server";
import {redirect} from "next/navigation";
import {validateSession} from "@/lib/admin-access";
export default async function ProtectedAdminPages({children}:{children:React.ReactNode}){
 const jar=await cookies();const access=await validateSession(new NextRequest("http://localhost/admin",{headers:{cookie:jar.toString()}}));
 if(!access.ok){if(access.response.status===401)redirect("/login");return <div role="alert" className="p-8 text-lg">Chưa kết nối được dữ liệu tài khoản. Vui lòng tải lại trang.</div>;}
 return children;
}
