"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import type { MemberCategory } from "@prisma/client";
import { MEMBER_CATEGORY_LABEL } from "@/lib/constants";
import { parseGradeYearFromText } from "@/lib/member-sort";
import { AvatarCutoutUploader } from "@/components/AvatarCutoutUploader";

interface EditableMember {
  id: string;
  slug: string;
  name: string;
  englishName: string;
  category: MemberCategory;
  title: string;
  affiliation: string;
  enrollYear: string;
  graduationYear: string;
  destination: string;
  email: string;
  homepage: string;
  googleScholar: string;
  github: string;
  orcid: string;
  avatarUrl: string;
  avatarCutoutUrl: string;
  showInHero: boolean;
  bio: string;
  researchAreasText: string;
  profileCompleted: boolean;
  isVisible: boolean;
}

export function ProfileEditor({
  member,
  isAdmin,
}: {
  member: EditableMember;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState(member);
  const [completed, setCompleted] = useState(member.profileCompleted);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");

    const researchAreas = form.researchAreasText
      .split(/[,，、;；]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!form.name.trim()) {
      setErr("请填写中文姓名");
      return;
    }
    if (!form.englishName.trim()) {
      setErr("请填写英文名 / 拼音");
      return;
    }
    if (!form.avatarUrl.trim()) {
      setErr("请先上传个人头像");
      return;
    }
    if (!form.title.trim()) {
      setErr("请填写头衔 / 职称");
      return;
    }
    if (form.category !== "FACULTY" && !form.enrollYear.trim()) {
      setErr("非指导教师身份必须填写年级（如 2026）");
      return;
    }
    if (researchAreas.length === 0) {
      setErr("请至少填写一项研究方向");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          englishName: form.englishName.trim(),
          category: form.category,
          title: form.title.trim(),
          affiliation: form.affiliation.trim() || null,
          enrollYear:
            form.category === "FACULTY"
              ? null
              : form.enrollYear.trim()
                ? Number.parseInt(form.enrollYear.trim(), 10)
                : null,
          graduationYear: form.graduationYear.trim()
            ? Number.parseInt(form.graduationYear.trim(), 10)
            : null,
          destination: form.destination.trim() || null,
          email: form.email.trim() || null,
          homepage: form.homepage.trim() || null,
          googleScholar: form.googleScholar.trim() || null,
          github: form.github.trim() || null,
          orcid: form.orcid.trim() || null,
          avatarUrl: form.avatarUrl.trim(),
          avatarCutoutUrl: form.avatarCutoutUrl.trim() || null,
          showInHero: form.showInHero,
          bio: form.bio.trim() || null,
          researchAreas,
          completeProfile: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      const wasIncomplete = !completed;
      const autoLinked: number = Number(data.autoLinkedCount || 0);
      setCompleted(true);
      const linkedNote =
        autoLinked > 0 ? ` 系统已自动为您匹配并关联了 ${autoLinked} 篇已有论文！` : "";
      setMsg(
        wasIncomplete
          ? `个人主页资料已完善并公开上线！后台全部功能现已解锁。${linkedNote}`
          : `个人主页资料与人像设置已更新！${linkedNote}`
      );
      router.refresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl space-y-6 border border-paper-border bg-white p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-paper-border pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
            Personal Profile
          </p>
          <h1 className="mt-1 text-xl font-bold text-ink">编辑个人主页：{form.name || member.name}</h1>
          <p className="mt-0.5 text-xs text-ink-subtle">
            标有 * 的为必填项；英文名/拼音用于论文 BibTeX 自动匹配，上传头像后自动生成首页透明人像。
          </p>
        </div>
        {completed && (
          <Link
            href={`/members/${member.slug}`}
            target="_blank"
            className="font-mono text-xs font-semibold text-brand-700 hover:underline"
          >
            预览公开主页 →
          </Link>
        )}
      </div>

      {!completed && (
        <div className="flex items-start gap-2.5 border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">首次登录请先完善必填个人主页信息</p>
            <p className="mt-0.5">
              请完整填写中文姓名、英文名、身份分组、头像、头衔、研究方向（非指导教师还需填写年级）。保存通过后，您的个人主页将自动在前台「团队成员」公开上线，同时解锁论文与新闻投稿功能。
            </p>
          </div>
        </div>
      )}

      <div>
        <p className="mb-1.5 text-xs font-medium text-ink-muted">
          个人头像 <span className="text-rose-600">*</span>
        </p>
        <AvatarCutoutUploader
          name={form.name || member.name}
          value={{
            avatarUrl: form.avatarUrl,
            avatarCutoutUrl: form.avatarCutoutUrl,
            showInHero: form.showInHero,
          }}
          onChange={(next) =>
            setForm((prev) => ({
              ...prev,
              avatarUrl: next.avatarUrl,
              avatarCutoutUrl: next.avatarCutoutUrl,
              showInHero: next.showInHero,
            }))
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-ink-muted">
            中文姓名 <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="例如：张三"
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">
            英文名 / 拼音 <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={form.englishName}
            onChange={(e) => setForm({ ...form, englishName: e.target.value })}
            placeholder="例如：San Zhang"
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-muted">
            身份分组 <span className="text-rose-600">*</span>
          </label>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as MemberCategory })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          >
            {Object.entries(MEMBER_CATEGORY_LABEL)
              .filter(([k]) => isAdmin || member.category === "FACULTY" || k !== "FACULTY")
              .map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-muted">
            {form.category === "FACULTY" ? "职称 / 头衔" : "头衔 / 年级描述"}{" "}
            <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => {
              const nextTitle = e.target.value;
              const autoYear =
                form.category !== "FACULTY" && !form.enrollYear
                  ? parseGradeYearFromText(nextTitle)
                  : null;
              setForm({
                ...form,
                title: nextTitle,
                ...(autoYear ? { enrollYear: String(autoYear) } : {}),
              });
            }}
            placeholder={
              form.category === "FACULTY"
                ? "例如：教授 / 助理研究员 / 博士后"
                : "例如：2026级博士生 / 2025级硕士生"
            }
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>

        {form.category !== "FACULTY" ? (
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              年级（xxxx级，用于排序） <span className="text-rose-600">*</span>
            </label>
            <input
              type="number"
              required
              min={1980}
              max={2050}
              value={form.enrollYear}
              onChange={(e) => setForm({ ...form, enrollYear: e.target.value })}
              placeholder="例如：2026"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              所属单位 / 机构（展示在指导教师卡片及个人主页）
            </label>
            <input
              type="text"
              value={form.affiliation}
              onChange={(e) => setForm({ ...form, affiliation: e.target.value })}
              placeholder="例如：上海交通大学计算机学院"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-ink-muted">公开联系邮箱</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>

        {form.category !== "FACULTY" && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              所属单位 / 学院（可选）
            </label>
            <input
              type="text"
              value={form.affiliation}
              onChange={(e) => setForm({ ...form, affiliation: e.target.value })}
              placeholder="例如：上海交通大学计算机学院"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {form.category === "ALUMNI" && (
          <>
            <div>
              <label className="block text-xs font-medium text-ink-muted">毕业年份（xxxx届）</label>
              <input
                type="number"
                min={1980}
                max={2050}
                value={form.graduationYear}
                onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                placeholder="例如：2026"
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">毕业去向</label>
              <input
                type="text"
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                placeholder="例如：某某大学博士后 / 某企业研发"
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
              />
            </div>
          </>
        )}

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-ink-muted">
            研究方向（用逗号分隔，至少填写 1 项） <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={form.researchAreasText}
            onChange={(e) => setForm({ ...form, researchAreasText: e.target.value })}
            placeholder="例如：异构计算系统, 资源隔离与调度, Serverless, 智能体系统"
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-muted">个人主页 URL</label>
          <input
            type="url"
            value={form.homepage}
            onChange={(e) => setForm({ ...form, homepage: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">Google Scholar</label>
          <input
            type="url"
            value={form.googleScholar}
            onChange={(e) => setForm({ ...form, googleScholar: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">GitHub</label>
          <input
            type="url"
            value={form.github}
            onChange={(e) => setForm({ ...form, github: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">ORCID</label>
          <input
            type="text"
            value={form.orcid}
            onChange={(e) => setForm({ ...form, orcid: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-ink-muted">个人简介</label>
          <textarea
            rows={4}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 p-3 text-sm"
          />
        </div>
      </div>

      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {err && <p className="text-sm text-rose-700">{err}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded bg-brand-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
      >
        {saving ? "保存中..." : completed ? "保存修改" : "保存资料并上线个人主页"}
      </button>
    </form>
  );
}
