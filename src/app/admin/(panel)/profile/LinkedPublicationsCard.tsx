"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, ExternalLink, Unlink } from "lucide-react";
import type { ContentStatus } from "@prisma/client";
import { STATUS_META } from "@/lib/constants";

interface LinkedPub {
  id: string;
  slug: string;
  title: string;
  authorsText: string;
  venueLabel: string;
  year: number;
  status: ContentStatus;
}

export function LinkedPublicationsCard({
  initialPubs,
}: {
  initialPubs: LinkedPub[];
}) {
  const router = useRouter();
  const [pubs, setPubs] = useState(initialPubs);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleUnclaim(pub: LinkedPub) {
    if (!window.confirm(`确认将《${pub.title}》从您的个人主页移除关联？`)) return;
    setBusyId(pub.id);
    try {
      const res = await fetch(`/api/publications/${pub.id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unclaim" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "取消关联失败");
      setPubs((prev) => prev.filter((p) => p.id !== pub.id));
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "取消关联失败");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mx-auto max-w-3xl space-y-4 border border-paper-border bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-paper-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
            My Publications
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-ink">
            <BookOpen className="h-4 w-4 text-brand-700" />
            我关联的论文 ({pubs.length})
          </h2>
          <p className="mt-0.5 text-xs text-ink-subtle">
            已关联的公开论文会自动展示在您的个人主页中；无需管理员审核，可随时去论文管理页一键认领更多已有论文。
          </p>
        </div>
        <Link
          href="/admin/publications#existing-publications"
          className="inline-flex items-center gap-1 rounded border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
        >
          认领更多已有论文
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {pubs.length === 0 ? (
        <div className="border border-dashed border-paper-border bg-paper/40 p-6 text-center text-xs text-ink-muted">
          <p>当前尚未关联任何论文。</p>
          <p className="mt-1 text-ink-subtle">
            保存中英文名时系统会自动匹配已有论文，您也可以点击右上角「认领更多已有论文」手动一键绑定。
          </p>
        </div>
      ) : (
        <div className="divide-y divide-paper-border">
          {pubs.map((pub) => (
            <div key={pub.id} className="flex items-start justify-between gap-4 py-3.5 text-sm">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-brand-700">{pub.venueLabel}</span>
                  <span className="text-ink-subtle">{pub.year}</span>
                  <span className={`rounded px-1.5 py-0.5 ${STATUS_META[pub.status].className}`}>
                    {STATUS_META[pub.status].label}
                  </span>
                </div>
                <p className="mt-1 font-medium text-ink">
                  {pub.status === "PUBLISHED" ? (
                    <Link
                      href={`/publications/${pub.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 hover:text-brand-700"
                    >
                      {pub.title}
                      <ExternalLink className="h-3 w-3 shrink-0 text-ink-subtle" />
                    </Link>
                  ) : (
                    pub.title
                  )}
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">{pub.authorsText}</p>
              </div>
              <button
                type="button"
                disabled={busyId === pub.id}
                onClick={() => handleUnclaim(pub)}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
              >
                <Unlink className="h-3.5 w-3.5" />
                取消关联
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
