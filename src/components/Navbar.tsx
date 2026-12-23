"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";

const NAV_LINKS = [
  { href: "/", label: "首页" },
  { href: "/members", label: "团队成员" },
  { href: "/publications", label: "发表论文" },
  { href: "/news", label: "新闻动态" },
];

export function Navbar({
  labName = "司辰",
  labEnglishName = "Cloud and Intelligence Computing Group",
  logoUrl,
}: {
  labName?: string;
  labEnglishName?: string;
  logoUrl?: string | null;
}) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-paper-border bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={labName}
              className="h-8 w-auto max-w-[150px] shrink-0 rounded-sm object-contain transition group-hover:opacity-90 sm:h-9 sm:max-w-[170px]"
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded border border-brand-700/20 bg-brand-800 font-serif text-lg font-semibold italic text-gold-100 transition group-hover:bg-brand-700">
              C
            </span>
          )}
          <div className="flex items-baseline gap-2.5">
            <span className="text-[16px] font-bold tracking-tight text-ink">
              {labName}
            </span>
            <span className="hidden border-l border-paper-border pl-2.5 font-mono text-[11px] uppercase tracking-widest text-ink-subtle md:inline">
              {labEnglishName}
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "text-brand-700"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-[13px] h-[2px] bg-brand-700" />
                )}
              </Link>
            );
          })}

          <Link
            href="/admin"
            className="ml-2 inline-flex items-center gap-1.5 rounded border border-paper-border bg-white px-3 py-1.5 text-xs font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-gold-600" />
            <span className="hidden sm:inline">管理后台</span>
            <span className="sm:hidden">后台</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
