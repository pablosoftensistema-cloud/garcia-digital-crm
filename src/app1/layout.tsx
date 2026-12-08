import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { PwaRegister } from "@/components/pwa/pwa-register";
import "./globals.css";

const font = Figtree({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Garcia Digital · CRM",
  description: "Gestão, relacionamento e tecnologia em um só lugar.",
  applicationName: "Garcia Digital",
  appleWebApp: { capable: true, title: "Garcia Digital", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={font.variable}>
      <body className="font-sans">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
