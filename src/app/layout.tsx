import type { Metadata } from "next";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource/be-vietnam-pro/latin-800.css";
import "@fontsource/be-vietnam-pro/vietnamese-800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hệ thống Khảo sát Nhu cầu Đào tạo Cấp Xã/Phường",
  description: "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán — Kiểm toán nhà nước",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="h-full overflow-hidden">
      <body className="h-full max-h-screen overflow-hidden text-[#111b27] antialiased civic-ambient-bg">
        {children}
      </body>
    </html>
  );
}
