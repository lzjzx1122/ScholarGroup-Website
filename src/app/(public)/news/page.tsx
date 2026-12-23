import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { NEWS_CATEGORY_LABEL } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function NewsListPage() {
  const items = await prisma.news.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
  });

  const [leadItem, ...restItems] = items;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
      <header className="border-b border-paper-border pb-8">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-gold-600">
          News &amp; Announcements
        </p>
        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            新闻动态
          </h1>
          <p className="text-sm text-ink-muted">
            科研进展、论文录用喜报、学术交流活动与招生公告
          </p>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="mt-10 border border-paper-border bg-white p-14 text-center text-sm text-ink-subtle">
          暂无公开新闻动态。
        </div>
      ) : (
        <div className="mt-10 space-y-10">
          {/* Featured Lead Story */}
          {leadItem && (
            <Link
              href={`/news/${leadItem.slug}`}
              className="group block border border-paper-border bg-white p-7 transition hover:border-brand-600/50 sm:p-9"
            >
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
                <span className="rounded border border-gold-200 bg-gold-50 px-2.5 py-0.5 font-semibold text-gold-700">
                  {leadItem.isPinned ? "置顶头条" : NEWS_CATEGORY_LABEL[leadItem.category]}
                </span>
                {leadItem.isPinned && (
                  <span className="rounded border border-paper-border bg-paper px-2 py-0.5 text-ink-muted">
                    {NEWS_CATEGORY_LABEL[leadItem.category]}
                  </span>
                )}
                <span className="text-ink-subtle">
                  {(leadItem.publishedAt ?? leadItem.createdAt).toISOString().slice(0, 10)}
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-bold leading-snug text-ink transition group-hover:text-brand-700 sm:text-3xl">
                {leadItem.title}
              </h2>
              {leadItem.summary && (
                <p className="mt-3 max-w-3xl text-sm leading-7 text-ink-muted sm:text-base">
                  {leadItem.summary}
                </p>
              )}

              <div className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                阅读全文
                <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          )}

          {/* Chronological Hairline List */}
          {restItems.length > 0 && (
            <div className="divide-y divide-paper-border border-y border-paper-border bg-white px-6">
              {restItems.map((item) => (
                <Link
                  key={item.id}
                  href={`/news/${item.slug}`}
                  className="group grid gap-3 py-6 transition hover:bg-paper/40 sm:grid-cols-[120px_1fr_auto] sm:items-baseline"
                >
                  <span className="font-mono text-xs text-ink-subtle">
                    {(item.publishedAt ?? item.createdAt).toISOString().slice(0, 10)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                          item.category === "AWARD"
                            ? "border border-gold-200 bg-gold-50 text-gold-700"
                            : "border border-paper-border bg-paper text-ink-muted"
                        }`}
                      >
                        {NEWS_CATEGORY_LABEL[item.category]}
                      </span>
                      <h3 className="text-base font-bold text-ink transition group-hover:text-brand-700">
                        {item.title}
                      </h3>
                    </div>
                    {item.summary && (
                      <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{item.summary}</p>
                    )}
                  </div>
                  <ArrowUpRight className="hidden h-4 w-4 text-ink-subtle transition group-hover:text-brand-700 sm:block" />
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
