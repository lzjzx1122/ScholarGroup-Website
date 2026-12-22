"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

interface PendingItem {
  id: string;
  title: string;
  subtitle: string;
  submitter: string;
}

export function ReviewQueue({
  publications: initialPubs,
  newsList: initialNews,
}: {
  publications: PendingItem[];
  newsList: PendingItem[];
}) {
  const router = useRouter();
  const [pubs, setPubs] = useState(initialPubs);
  const [news, setNews] = useState(initialNews);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleReview(
    type: "publications" | "news",
    id: string,
    decision: "APPROVE" | "REJECT"
  ) {
    let reviewNote = "";
    if (decision === "REJECT") {
      reviewNote = window.prompt("请输入退回修改意见（可选）：") || "";
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/${type}/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewNote }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "操作失败");
      }
      if (type === "publications") {
        setPubs((prev) => prev.filter((item) => item.id !== id));
      } else {
        setNews((prev) => prev.filter((item) => item.id !== id));
      }
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "操作失败");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="border-b border-paper-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Review Queue
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-ink">审核队列</h1>
        <p className="mt-1 text-sm text-ink-muted">
          审核研究组成员提交的论文与新闻草稿，审核通过后前台立即上线。
        </p>
      </header>

      <section className="border border-paper-border bg-white p-6">
        <h2 className="text-base font-bold text-ink">待审核论文 ({pubs.length})</h2>
        <div className="mt-4 divide-y divide-paper-border">
          {pubs.length === 0 ? (
            <p className="py-4 text-sm text-ink-subtle">当前没有待审核的论文。</p>
          ) : (
            pubs.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold text-ink">{item.title}</p>
                  <p className="mt-1 text-xs text-ink-muted">{item.subtitle}</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">提交人：{item.submitter}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleReview("publications", item.id, "APPROVE")}
                    className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    通过并发布
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleReview("publications", item.id, "REJECT")}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    退回
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="border border-paper-border bg-white p-6">
        <h2 className="text-base font-bold text-ink">待审核新闻 ({news.length})</h2>
        <div className="mt-4 divide-y divide-paper-border">
          {news.length === 0 ? (
            <p className="py-4 text-sm text-ink-subtle">当前没有待审核的新闻。</p>
          ) : (
            news.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold text-ink">{item.title}</p>
                  <p className="mt-1 text-xs text-ink-muted">{item.subtitle}</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">提交人：{item.submitter}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleReview("news", item.id, "APPROVE")}
                    className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    通过并发布
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleReview("news", item.id, "REJECT")}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    退回
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
