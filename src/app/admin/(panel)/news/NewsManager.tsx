"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Send, Trash2 } from "lucide-react";
import type { ContentStatus, NewsCategory } from "@prisma/client";
import { NEWS_CATEGORY_LABEL, STATUS_META } from "@/lib/constants";
import { RichTextEditor } from "@/components/RichTextEditor";

interface NewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  category: NewsCategory;
  isPinned: boolean;
  status: ContentStatus;
  reviewNote: string | null;
  submittedById: string | null;
  submitterName: string;
  publishedAt: string | null;
  createdAt: string;
}

export function NewsManager({
  isAdmin,
  currentUserId,
  initialItems,
}: {
  isAdmin: boolean;
  currentUserId: string;
  initialItems: NewsItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [category, setCategory] = useState<NewsCategory>("NEWS");
  const [customDate, setCustomDate] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [contentHtml, setContentHtml] = useState("");
  const [contentJson, setContentJson] = useState<unknown>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [editDateValue, setEditDateValue] = useState("");
  const [savingDate, setSavingDate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function refreshList() {
    const listRes = await fetch("/api/news?scope=admin");
    const listData = await listRes.json();
    if (listRes.ok && listData.items) {
      setItems(
        listData.items.map(
          (
            n: Omit<NewsItem, "publishedAt" | "submitterName"> & {
              publishedAt?: string | null;
              submittedBy?: { name?: string };
            }
          ) => ({
            ...n,
            publishedAt: n.publishedAt ? n.publishedAt.slice(0, 10) : null,
            submitterName: n.submittedBy?.name ?? "系统",
          })
        )
      );
    }
  }

  async function handleCreate(targetStatus: ContentStatus) {
    setErr("");
    setMsg("");
    setSaving(true);
    try {
      const res = await fetch("/api/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary: summary || null,
          category,
          publishedAt: customDate.trim() || null,
          isPinned,
          contentHtml,
          contentJson,
          status: targetStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");

      setTitle("");
      setSummary("");
      setCustomDate("");
      setContentHtml("");
      setContentJson(null);
      setEditorKey((k) => k + 1);
      setMsg(
        targetStatus === "PUBLISHED"
          ? "新闻已发布！"
          : targetStatus === "PENDING_REVIEW"
            ? "已提交管理员审核！"
            : "草稿已保存。"
      );
      router.refresh();
      await refreshList();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleResubmit(id: string) {
    const res = await fetch(`/api/news/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PENDING_REVIEW" }),
    });
    if (res.ok) {
      await refreshList();
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "提交审核失败");
    }
  }

  async function handleSaveDate(id: string) {
    setSavingDate(true);
    try {
      const res = await fetch(`/api/news/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publishedAt: editDateValue.trim() || null }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "更新日期失败");
      }
      setEditingDateId(null);
      await refreshList();
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "更新日期失败");
    } finally {
      setSavingDate(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("确认删除这条新闻？")) return;
    const res = await fetch(`/api/news/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "删除失败");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="border-b border-paper-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Newsroom CMS
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-ink">新闻动态</h1>
        <p className="mt-1 text-sm text-ink-muted">
          使用富文本编辑器撰写新闻公告并支持插图；成员提交后将进入管理员审核队列。
        </p>
      </header>

      <section className="space-y-4 border border-paper-border bg-white p-6">
        <h2 className="text-base font-bold text-ink">撰写新闻</h2>

        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="block text-xs font-medium text-ink-muted">标题 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-ink-muted">分类</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NewsCategory)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            >
              {Object.entries(NEWS_CATEGORY_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-ink-muted">
              显示日期（可选，默认发布当天）
            </label>
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 font-mono text-xs focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
        <p className="-mt-2 text-[11px] text-ink-subtle">
          提示：可自定义为历史日期（如 2 天前）；设置后即使延后几天发布或审核通过，前台仍按所选日期展示与排序。
        </p>

        <div>
          <label className="block text-xs font-medium text-ink-muted">摘要（展示在首页卡片）</label>
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">正文内容</label>
          <RichTextEditor
            key={editorKey}
            onChange={({ html, json }) => {
              setContentHtml(html);
              setContentJson(json);
            }}
          />
        </div>

        {isAdmin && (
          <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
            />
            置顶显示为头条
          </label>
        )}

        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        {err && <p className="text-sm text-rose-700">{err}</p>}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleCreate("DRAFT")}
            className="rounded border border-paper-border bg-white px-4 py-2 text-sm font-medium text-ink-muted hover:bg-paper-subtle"
          >
            存为草稿
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleCreate("PENDING_REVIEW")}
            className="rounded bg-gold-500 px-4 py-2 text-sm font-semibold text-brand-950 hover:bg-gold-200"
          >
            提交管理员审核
          </button>
          {isAdmin && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleCreate("PUBLISHED")}
              className="rounded bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600"
            >
              直接发布上线
            </button>
          )}
        </div>
      </section>

      <section className="border border-paper-border bg-white p-6">
        <h2 className="text-base font-bold text-ink">已有动态 ({items.length})</h2>
        <div className="mt-4 divide-y divide-paper-border">
          {items.map((item) => {
            const canModify =
              isAdmin || (item.submittedById === currentUserId && item.status !== "PUBLISHED");
            const canResubmit =
              canModify && (item.status === "DRAFT" || item.status === "REJECTED");
            const displayDate = item.publishedAt || item.createdAt.slice(0, 10);
            return (
              <div key={item.id} className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span
                        className={`rounded px-2 py-0.5 font-medium ${STATUS_META[item.status].className}`}
                      >
                        {STATUS_META[item.status].label}
                      </span>
                      <span className="text-brand-700">{NEWS_CATEGORY_LABEL[item.category]}</span>
                      <span className="text-ink-muted">{displayDate}</span>
                      <span className="text-ink-subtle">提交人：{item.submitterName}</span>
                    </div>
                    <p className="mt-1 font-semibold text-ink">{item.title}</p>
                    {item.reviewNote && (
                      <p className="mt-1 text-xs text-rose-700">审核意见：{item.reviewNote}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => {
                          if (editingDateId === item.id) {
                            setEditingDateId(null);
                          } else {
                            setEditingDateId(item.id);
                            setEditDateValue(displayDate);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
                      >
                        <Calendar className="h-3.5 w-3.5 text-brand-700" />
                        {editingDateId === item.id ? "收起" : "改日期"}
                      </button>
                    )}
                    {canResubmit && (
                      <button
                        type="button"
                        onClick={() => handleResubmit(item.id)}
                        className="inline-flex items-center gap-1 rounded border border-gold-200 bg-gold-50 px-2.5 py-1 text-xs font-medium text-gold-700 hover:bg-gold-100"
                      >
                        <Send className="h-3 w-3" />
                        提交审核
                      </button>
                    )}
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded p-1.5 text-ink-subtle hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {editingDateId === item.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border border-paper-border bg-paper/60 p-3">
                    <label className="text-xs font-medium text-ink-muted">自定义展示日期：</label>
                    <input
                      type="date"
                      value={editDateValue}
                      onChange={(e) => setEditDateValue(e.target.value)}
                      className="rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingDate}
                      onClick={() => handleSaveDate(item.id)}
                      className="rounded bg-brand-700 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                    >
                      {savingDate ? "保存中..." : "保存日期"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDateId(null)}
                      className="rounded border border-paper-border bg-white px-2.5 py-1 text-xs text-ink-muted hover:bg-paper-subtle"
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
