"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  LayoutDashboard,
  Lock,
  LogOut,
  Newspaper,
  Settings,
  UserCircle,
  Users,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { UserRole } from "@prisma/client";

interface AdminSidebarProps {
  labName: string;
  logoUrl?: string | null;
  userName: string;
  userEmail: string;
  role: UserRole;
  pendingCount: number;
  needsOnboarding?: boolean;
}

export function AdminSidebar({
  labName,
  logoUrl,
  userName,
  userEmail,
  role,
  pendingCount,
  needsOnboarding = false,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { href: "/admin", label: "工作台概览", icon: LayoutDashboard, show: true },
    { href: "/admin/profile", label: "我的个人主页", icon: UserCircle, show: true },
    { href: "/admin/publications", label: "论文管理", icon: BookOpen, show: true },
    { href: "/admin/news", label: "新闻动态", icon: Newspaper, show: true },
    {
      href: "/admin/reviews",
      label: "审核队列",
      icon: CheckCircle2,
      show: role === "ADMIN",
      badge: pendingCount,
    },
    { href: "/admin/members", label: "成员与账号", icon: Users, show: role === "ADMIN" },
    { href: "/admin/settings", label: "研究组设置", icon: Settings, show: role === "ADMIN" },
  ];

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-brand-800 bg-brand-950 text-slate-300">
      <div className="border-b border-white/10 p-5">
        <Link href="/admin" className="flex items-center gap-2.5">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={labName}
              className="h-8 w-auto max-w-[125px] shrink-0 rounded-sm object-contain"
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded border border-gold-500/30 bg-brand-800 font-serif text-base font-semibold italic text-gold-100">
              C
            </span>
          )}
          <div>
            <p className="text-sm font-bold text-white">{labName} 后台</p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
              Editorial CMS
            </p>
          </div>
        </Link>
        <div className="mt-4 flex items-center gap-2">
          <span className="truncate text-xs font-medium text-white">{userName}</span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              role === "ADMIN"
                ? "border border-gold-500/40 bg-gold-500/15 text-gold-200"
                : "border border-white/15 bg-white/5 text-slate-300"
            }`}
          >
            {role === "ADMIN" ? "ADMIN" : "MEMBER"}
          </span>
        </div>
        <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{userEmail}</p>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {navItems
          .filter((item) => item.show)
          .map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const locked = needsOnboarding && item.href !== "/admin/profile";
            if (locked) {
              return (
                <div
                  key={item.href}
                  title="请先完善「我的个人主页」必填资料以解锁"
                  className="flex cursor-not-allowed items-center justify-between rounded px-3 py-2 text-sm font-medium text-slate-600"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  <Lock className="h-3.5 w-3.5 text-slate-600" />
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "border-l-2 border-gold-500 bg-white/10 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {needsOnboarding && item.href === "/admin/profile" && (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-950">
                    待完善
                  </span>
                )}
                {!needsOnboarding && item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded bg-gold-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-950">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3 text-sm">
        <Link
          href="/"
          className="flex items-center gap-2 rounded px-3 py-2 text-slate-300 transition hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="h-4 w-4" />
          访问门户前台
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded px-3 py-2 text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" />
          退出登录
        </button>
      </div>
    </aside>
  );
}
