import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CORPORATE LIFE — The Finance RPG",
  description:
    "Build a career in Meridian District. Master WACC, DCF and boardroom politics in an open-world corporate RPG that teaches finance by living it.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#05070c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="h-full overflow-hidden bg-[#05070c] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
