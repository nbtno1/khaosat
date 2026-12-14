import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  serverExternalPackages: ["exceljs"],
  reactStrictMode: true,
  poweredByHeader: false,
  output: process.env.ADMIN_DEMO_LOCAL === "true" && process.env.ADMIN_DEMO_STANDALONE !== "true" ? undefined : "standalone",
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    cpus: process.env.ADMIN_DEMO_LOCAL === "true" ? 1 : undefined,
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async redirects() {
    return [
      {
        source: "/admin",
        destination: "/admin/dashboard",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
