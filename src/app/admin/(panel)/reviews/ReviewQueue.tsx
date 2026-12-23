"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Newspaper,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";

export interface PendingItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  submitter: string;
  submittedAtIso: string;
}

export interface ReviewedItem {
  id: string;
  type: "publications" | "news";
  slug: string;
  title: string;
  subtitle: string;
  status: "PUBLISHED" | "REJECTED";
  submitter: string;
  reviewer: string;
  isDirectPublish: boolean;
  reviewedAtIso: string;
  reviewNote: string | null;
}

function formatDateTimeCN(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

export function ReviewQueue({
  publications: initialPubs,
  newsList: initialNews,
  reviewedItems: initialReviewed,
}: {
  publications: PendingItem[];
  newsList: PendingItem[];
  reviewedItems: ReviewedItem[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"pending" | "reviewed">("pending");
  const [pubs, setPubs] = useState(initialPubs);
  const [news, setNews] = useState(initialNews);
  const [reviewed, setReviewed] = useState(initialReviewed);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters for reviewed history tab
  const [typeFilter, setTypeFilter] = useState<"ALL" | "publications" | "news">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "REJECTED">("ALL");
  const [reviewerFilter, setReviewerFilter] = useState<string>("ALL");

  const pendingTotal = pubs.length + news.length;

  const reviewerOptions = useMemo(() => {
    const names = new Set<string>();
    for (const item of reviewed) {
      if (item.reviewer) names.add(item.reviewer);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, "zh-CN"));
  }, [reviewed]);

  const filteredReviewed = useMemo(() => {
    return reviewed.filter((item) => {
      if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (reviewerFilter !== "ALL" && item.reviewer !== reviewerFilter) return false;
      return true;
    });
  }, [reviewed, typeFilter, statusFilter, reviewerFilter]);

  async function handleReview(
    type: "publications" | "news",
    item: PendingItem,
    decision: "APPROVE" | "REJECT"
  ) {
    let reviewNote = "";
    if (decision === "REJECT") {
      const input = window.prompt("请输入退回修改意见（可选）：");
      if (input === null) return;
      reviewNote = input.trim();
    }
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/${type}/${item.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "操作失败");
      }

      if (type === "publications") {
        setPubs((prev) => prev.filter((p) => p.id !== item.id));
      } else {
        setNews((prev) => prev.filter((n) => n.id !== item.id));
      }

      const newReviewedItem: ReviewedItem = {
        id: item.id,
        type,
        slug: item.slug,
        title: item.title,
        subtitle: item.subtitle,
        status: decision === "APPROVE" ? "PUBLISHED" : "REJECTED",
        submitter: item.submitter,
        reviewer: data.reviewerName || "管理员",
        isDirectPublish: false,
        reviewedAtIso: data.reviewedAt || new Date().toISOString(),
        reviewNote: reviewNote || null,
      };
      setReviewed((prev) => [
        newReviewedItem,
        ...prev.filter((r) => !(r.id === item.id && r.type === type)),
      ]);

      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "操作失败");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="border-b border-paper-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Review Queue
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-ink">审核队列</h1>
        <p className="mt-1 text-sm text-ink-muted">
          审核研究组成员提交的论文与新闻草稿，并追溯历次已审核内容与审核人记录。
        </p>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-paper-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("pending")}
          className={`inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold transition ${
            activeTab === "pending"
              ? "bg-brand-800 text-white"
              : "border border-paper-border bg-white text-ink-muted hover:text-ink"
          }`}
        >
          <Clock className="h-4 w-4" />
          待审核
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-xs ${
              activeTab === "pending"
                ? "bg-white/20 text-white"
                : pendingTotal > 0
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-600"
            }`}
          >
            {pendingTotal}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("reviewed")}
          className={`inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold transition ${
            activeTab === "reviewed"
              ? "bg-brand-800 text-white"
              : "border border-paper-border bg-white text-ink-muted hover:text-ink"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          已审核记录
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-xs ${
              activeTab === "reviewed"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {reviewed.length}
          </span>
        </button>
      </div>

      {activeTab === "pending" ? (
        <div className="space-y-6">
          <section className="border border-paper-border bg-white p-6">
            <h2 className="text-base font-bold text-ink">待审核论文 ({pubs.length})</h2>
            <div className="mt-4 divide-y divide-paper-border">
              {pubs.length === 0 ? (
                <p className="py-4 text-sm text-ink-subtle">当前没有待审核的论文。</p>
              ) : (
                pubs.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="mt-1 text-xs text-ink-muted">{item.subtitle}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-subtle">
                        <span>提交人：{item.submitter}</span>
                        <span>提交时间：{formatDateTimeCN(item.submittedAtIso)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReview("publications", item, "APPROVE")}
                        className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        通过并发布
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReview("publications", item, "REJECT")}
                        className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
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
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="mt-1 text-xs text-ink-muted">{item.subtitle}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-subtle">
                        <span>提交人：{item.submitter}</span>
                        <span>提交时间：{formatDateTimeCN(item.submittedAtIso)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReview("news", item, "APPROVE")}
                        className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        通过并发布
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReview("news", item, "REJECT")}
                        className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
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
      ) : (
        <section className="border border-paper-border bg-white p-6">
          {/* Filter bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-border pb-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: "ALL", label: "全部类型" },
                  { key: "publications", label: "论文" },
                  { key: "news", label: "新闻" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTypeFilter(opt.key)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                    typeFilter === opt.key
                      ? "bg-brand-800 text-white"
                      : "border border-paper-border bg-paper text-ink-muted hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              ))}

              <span className="mx-1 h-4 w-px bg-paper-border" />

              {(
                [
                  { key: "ALL", label: "全部结果" },
                  { key: "PUBLISHED", label: "已通过" },
                  { key: "REJECTED", label: "已退回" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                    statusFilter === opt.key
                      ? "bg-brand-800 text-white"
                      : "border border-paper-border bg-paper text-ink-muted hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {reviewerOptions.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <span>审核人：</span>
                <select
                  value={reviewerFilter}
                  onChange={(e) => setReviewerFilter(e.target.value)}
                  className="rounded border border-paper-border bg-white px-2.5 py-1 text-xs text-ink focus:border-brand-700 focus:outline-none"
                >
                  <option value="ALL">全部审核人</option>
                  {reviewerOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Reviewed list */}
          <div className="mt-2 divide-y divide-paper-border">
            {filteredReviewed.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-subtle">
                暂无符合条件的已审核记录。
              </p>
            ) : (
              filteredReviewed.map((item) => {
                const publicHref =
                  item.status === "PUBLISHED"
                    ? item.type === "publications"
                      ? `/publications/${item.slug}`
                      : `/news/${item.slug}`
                    : null;

                return (
                  <div key={`${item.type}-${item.id}`} className="py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded border border-paper-border bg-paper px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {item.type === "publications" ? (
                          <FileText className="h-3 w-3" />
                        ) : (
                          <Newspaper className="h-3 w-3" />
                        )}
                        {item.type === "publications" ? "论文" : "新闻"}
                      </span>

                      {item.status === "PUBLISHED" ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          已通过
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                          <XCircle className="h-3 w-3" />
                          已退回
                        </span>
                      )}

                      {item.isDirectPublish && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          管理员直发
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {publicHref ? (
                          <Link
                            href={publicHref}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-brand-700"
                          >
                            <span>{item.title}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
                          </Link>
                        ) : (
                          <p className="font-semibold text-ink">{item.title}</p>
                        )}
                        <p className="mt-1 text-xs text-ink-muted">{item.subtitle}</p>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-subtle">
                      <span>提交人：{item.submitter}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        <UserCheck className="h-3.5 w-3.5 text-brand-700" />
                        审核人：{item.reviewer}
                      </span>
                      <span className="font-mono text-[11px]">
                        审核时间：{formatDateTimeCN(item.reviewedAtIso)}
                      </span>
                    </div>

                    {item.reviewNote && (
                      <p className="mt-2 rounded border border-rose-200/80 bg-rose-50/60 px-3 py-1.5 text-xs text-rose-800">
                        审核意见：{item.reviewNote}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
