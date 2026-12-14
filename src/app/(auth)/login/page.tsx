import { isIsolatedAdminDemo } from "@/lib/admin-demo-env";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const presets = isIsolatedAdminDemo() ? [
    { username: "demo_cuc", label: "Cục CNTT" },
    { username: "demo_truong", label: "Trường" },
    { username: "demo_bacninh", label: "Bắc Ninh" },
  ].map(entry => ({ ...entry, password: "Demo@2026" })) : undefined;
  return <LoginForm presets={presets} expired={reason === "session"} />;
}
