import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { NEWS_CATEGORY_LABEL } from "@/lib/constants";
import { sanitizeNewsHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await prisma.news.findUnique({ where: { slug } });
  if (!item || item.status !== "PUBLISHED") {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/news"
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ink-subtle transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回新闻动态
      </Link>

      <article className="mt-6 border border-paper-border bg-white p-7 sm:p-12">
        <header className="border-b border-paper-border pb-6">
          <div className="flex items-center gap-3 font-mono text-[11px] text-ink-subtle">
            <span className="rounded border border-gold-200 bg-gold-50 px-2.5 py-0.5 font-semibold text-gold-700">
              {NEWS_CATEGORY_LABEL[item.category]}
            </span>
            <span>{(item.publishedAt ?? item.createdAt).toISOString().slice(0, 10)}</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">
            {item.title}
          </h1>
          {item.summary && (
            <p className="mt-3 text-sm leading-7 text-ink-muted">{item.summary}</p>
          )}
        </header>

        {item.coverUrl && (
          <img
            src={item.coverUrl}
            alt={item.title}
            className="mt-8 max-h-96 w-full object-cover"
          />
        )}

        <div
          className="prose prose-stone mt-8 max-w-none prose-headings:font-bold prose-headings:text-ink prose-p:leading-7 prose-p:text-ink-muted prose-a:text-brand-700 prose-strong:text-ink"
          dangerouslySetInnerHTML={{ __html: sanitizeNewsHtml(item.contentHtml) }}
        />
      </article>
    </div>
  );
}
