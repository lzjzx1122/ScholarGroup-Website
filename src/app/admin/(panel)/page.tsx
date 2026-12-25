import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, needsProfileOnboarding } from "@/lib/permissions";
import { STATUS_META } from "@/lib/constants";
import { getDisplayVenue } from "@/lib/venue";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/admin/login");
  }
  if (needsProfileOnboarding(actor)) {
    redirect("/admin/profile");
  }

  const [memberCount, pubCount, newsCount, pendingPubs, pendingNews, myPubs] =
    await Promise.all([
      prisma.member.count(),
      prisma.publication.count({ where: { status: "PUBLISHED" } }),
      prisma.news.count({ where: { status: "PUBLISHED" } }),
      prisma.publication.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.news.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.publication.findMany({
        where: actor.role === "ADMIN" ? {} : { submittedById: actor.id },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
    ]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="border-b border-paper-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Workspace Overview
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-ink">欢迎回来，{actor.name}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {actor.role === "ADMIN"
            ? "您当前为管理员角色，可直接发布内容、管理成员账号并审核组内草稿。"
            : "您当前为研究组成员角色，可维护个人主页，并提交论文或新闻草稿等待管理员审核发布。"}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-paper-border bg-white p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
            团队成员总数
          </p>
          <p className="mt-2 font-serif text-4xl font-medium text-ink">{memberCount}</p>
        </div>
        <div className="border border-paper-border bg-white p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
            已发布论文
          </p>
          <p className="mt-2 font-serif text-4xl font-medium text-ink">{pubCount}</p>
        </div>
        <div className="border border-paper-border bg-white p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
            已发布新闻
          </p>
          <p className="mt-2 font-serif text-4xl font-medium text-ink">{newsCount}</p>
        </div>
        <div className="border border-gold-200 bg-gold-50 p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-gold-700">
            待审核投稿
          </p>
          <p className="mt-2 font-serif text-4xl font-medium text-gold-700">
            {pendingPubs + pendingNews}
          </p>
          {actor.role === "ADMIN" && pendingPubs + pendingNews > 0 && (
            <Link
              href="/admin/reviews"
              className="mt-1 inline-block text-xs font-semibold text-gold-700 underline underline-offset-4"
            >
              立即前往审核 →
            </Link>
          )}
        </div>
      </div>

      <section className="border border-paper-border bg-white p-6">
        <div className="flex items-center justify-between border-b border-paper-border pb-3">
          <h2 className="text-base font-bold text-ink">
            {actor.role === "ADMIN" ? "近期论文动态" : "我提交的论文"}
          </h2>
          <Link
            href="/admin/publications"
            className="font-mono text-xs font-medium text-brand-700 hover:underline"
          >
            管理全部论文 →
          </Link>
        </div>
        <div className="divide-y divide-paper-border">
          {myPubs.length === 0 ? (
            <p className="py-6 text-sm text-ink-subtle">暂无记录。</p>
          ) : (
            myPubs.map((pub) => (
              <div key={pub.id} className="flex items-center justify-between gap-4 py-3.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{pub.title}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {getDisplayVenue(pub)} · {pub.year}
                    {pub.reviewNote ? ` · 审核备注：${pub.reviewNote}` : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded px-2.5 py-0.5 font-mono text-[11px] font-medium ${STATUS_META[pub.status].className}`}
                >
                  {STATUS_META[pub.status].label}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
