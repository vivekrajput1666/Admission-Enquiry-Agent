import type { Metadata, Viewport } from "next";
import { Noto_Sans_Devanagari, Plus_Jakarta_Sans } from "next/font/google";
import { institute } from "@/lib/institute";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], preload: false });

export const metadata: Metadata = {
  title: { default: `${institute.name} | AI and Full Stack Courses`, template: `%s | ${institute.shortName}` },
  description: `${institute.intro} Ask about fees, duration, batch timings and placement support.`,
};

export const viewport: Viewport = { themeColor: "#3730a3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${jakarta.variable} ${devanagari.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
