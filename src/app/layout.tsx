import type { Metadata } from "next";
import localFont from "next/font/local";
import { prisma } from "@/lib/prisma";
import "./globals.css";

export const dynamic = "force-dynamic";

const plusJakartaSans = localFont({
  src: "../../public/fonts/plus-jakarta-sans.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
});

const newsreader = localFont({
  src: [
    {
      path: "../../public/fonts/newsreader-normal.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "../../public/fonts/newsreader-italic.woff2",
      weight: "400 700",
      style: "italic",
    },
  ],
  variable: "--font-serif",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../../public/fonts/jetbrains-mono.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  try {
    const setting = await prisma.labSetting.findUnique({
      where: { id: "default" },
      select: {
        labName: true,
        labEnglishName: true,
        siteTitle: true,
        tagline: true,
      },
    });
    const labName = setting?.labName?.trim() || "司辰";
    const labEnglishName =
      setting?.labEnglishName?.trim() || "Cloud and Intelligence Computing Group";
    const title = setting?.siteTitle?.trim() || `${labName} | ${labEnglishName}`;
    const description =
      setting?.tagline?.trim() || `${labName}研究组官方网站 — 团队成员、学术论文与最新动态`;

    return {
      title,
      description,
    };
  } catch {
    return {
      title: "司辰 | Cloud and Intelligence Computing Group",
      description: "研究组官方网站 — 团队成员、学术论文与最新动态",
    };
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${plusJakartaSans.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-paper font-sans text-ink antialiased selection:bg-brand-100 selection:text-brand-900">
        {children}
      </body>
    </html>
  );
}
