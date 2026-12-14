const demoUris = [
  "mongodb://127.0.0.1:27017/khaosat_admin_demo_20261123",
  "mongodb://localhost:27017/khaosat_admin_demo_20261123",
  "mongodb://127.0.0.1:27018/khaosat_admin_demo_20261123",
  "mongodb://localhost:27018/khaosat_admin_demo_20261123",
];

export function isIsolatedAdminDemo(): boolean {
  return process.env.ADMIN_DEMO_LOCAL === "true" && demoUris.includes(process.env.MONGODB_URI ?? "");
}
