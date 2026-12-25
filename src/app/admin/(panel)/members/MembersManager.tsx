"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Clock,
  Copy,
  GraduationCap,
  ImageIcon,
  KeyRound,
  Link2,
  Mail,
  Pencil,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { MemberCategory, UserRole } from "@prisma/client";
import { MEMBER_CATEGORY_LABEL, MEMBER_CATEGORY_ORDER } from "@/lib/constants";
import {
  getMemberGradeYear,
  parseGradeYearFromText,
  sortMembersInCategory,
  type GradeOrderDirection,
} from "@/lib/member-sort";
import { AvatarCutoutUploader } from "@/components/AvatarCutoutUploader";

interface MemberRow {
  id: string;
  slug: string;
  name: string;
  englishName: string | null;
  category: MemberCategory;
  title: string | null;
  affiliation: string | null;
  enrollYear: number | null;
  graduationYear: number | null;
  destination: string | null;
  email: string | null;
  avatarUrl: string | null;
  avatarCutoutUrl: string | null;
  showInHero: boolean;
  isVisible: boolean;
  profileCompleted: boolean;
  sortOrder: number;
  hasAccount: boolean;
  accountUserId: string | null;
  accountEmail: string | null;
  accountRole: UserRole | null;
}

interface BatchInviteItem {
  email: string;
  name: string | null;
  status: "created" | "resent" | "cooldown" | "skipped" | "invalid";
  reason?: string;
  inviteUrl?: string;
  mailSent?: boolean;
  mailSkipped?: boolean;
  mailError?: string | null;
}

interface PendingInviteRow {
  id: string;
  email: string;
  role: UserRole;
  memberId: string | null;
  memberName: string | null;
  inviteUrl: string;
  expiresAt: string;
  lastSentAt: string;
  sentCount: number;
  createdAt: string;
}

function formatDateTimeCN(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

export function MembersManager({
  currentUserId,
  smtpConfigured,
  initialGradeOrder,
  initialPendingInvites,
  initialMembers,
}: {
  currentUserId: string;
  smtpConfigured: boolean;
  initialGradeOrder: GradeOrderDirection;
  initialPendingInvites: PendingInviteRow[];
  initialMembers: MemberRow[];
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [pendingInvites, setPendingInvites] = useState<PendingInviteRow[]>(initialPendingInvites);
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(null);
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null);
  const [inviteListNotice, setInviteListNotice] = useState("");
  const [gradeOrder, setGradeOrder] = useState<GradeOrderDirection>(initialGradeOrder);
  const [reordering, setReordering] = useState(false);

  // Add Member form state
  const [name, setName] = useState("");
  const [englishName, setEnglishName] = useState("");
  const [category, setCategory] = useState<MemberCategory>("MASTER");
  const [title, setTitle] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [enrollYear, setEnrollYear] = useState("");
  const [destination, setDestination] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarCutoutUrl, setAvatarCutoutUrl] = useState("");
  const [showInHero, setShowInHero] = useState(true);
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState("");
  const [accountRole, setAccountRole] = useState<UserRole>("MEMBER");

  // Inline Avatar Editor state
  const [editingAvatarId, setEditingAvatarId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    avatarUrl: "",
    avatarCutoutUrl: "",
    showInHero: true,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Inline Info / Grade Editor state
  const [editingInfoId, setEditingInfoId] = useState<string | null>(null);
  const [infoDraft, setInfoDraft] = useState({
    name: "",
    englishName: "",
    category: "MASTER" as MemberCategory,
    title: "",
    affiliation: "",
    enrollYear: "",
    graduationYear: "",
    destination: "",
    email: "",
  });
  const [savingInfo, setSavingInfo] = useState(false);

  const [inviteLink, setInviteLink] = useState("");
  const [inviteMailNotice, setInviteMailNotice] = useState("");
  const [resetBanner, setResetBanner] = useState<{
    name: string;
    email: string;
    url: string;
    mailNote: string;
  } | null>(null);
  const [copiedText, setCopiedText] = useState("");

  // Batch Email Invite state
  const [batchInput, setBatchInput] = useState("");
  const [batchRole, setBatchRole] = useState<UserRole>("MEMBER");
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchErr, setBatchErr] = useState("");
  const [batchResults, setBatchResults] = useState<BatchInviteItem[]>([]);
  const [batchSummary, setBatchSummary] = useState<{
    total: number;
    created: number;
    resent?: number;
    cooldown?: number;
    mailSent: number;
    skipped: number;
    invalid: number;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function refreshPendingInvites() {
    const res = await fetch("/api/invites");
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.items)) {
      setPendingInvites(data.items);
    }
  }

  async function refreshMembers() {
    const res = await fetch("/api/members");
    const data = await res.json();
    if (res.ok && data.items) {
      setMembers(
        data.items.map(
          (m: MemberRow & { user?: { id: string; email: string; role: UserRole } | null }) => ({
            ...m,
            hasAccount: Boolean(m.user),
            accountUserId: m.user?.id ?? null,
            accountEmail: m.user?.email ?? null,
            accountRole: m.user?.role ?? null,
          })
        )
      );
    }
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const parsedEnroll =
        enrollYear.trim() !== ""
          ? Number.parseInt(enrollYear.trim(), 10)
          : category !== "FACULTY"
            ? parseGradeYearFromText(title)
            : null;

      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          englishName: englishName || null,
          category,
          title: title || null,
          affiliation: affiliation.trim() || null,
          enrollYear: parsedEnroll,
          destination: category === "ALUMNI" ? destination || null : null,
          email: email || null,
          avatarUrl: avatarUrl || null,
          avatarCutoutUrl: avatarCutoutUrl || null,
          showInHero,
          createAccount,
          accountPassword: createAccount ? accountPassword : undefined,
          accountRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "添加成员失败");

      setName("");
      setEnglishName("");
      setTitle("");
      setAffiliation("");
      setEnrollYear("");
      setDestination("");
      setEmail("");
      setAvatarUrl("");
      setAvatarCutoutUrl("");
      setShowInHero(true);
      setAccountPassword("");
      setCreateAccount(false);
      setMsg("成员已添加！");
      await refreshMembers();
      router.refresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "添加失败");
    } finally {
      setSaving(false);
    }
  }

  function openAvatarEditor(m: MemberRow) {
    setEditingInfoId(null);
    if (editingAvatarId === m.id) {
      setEditingAvatarId(null);
      return;
    }
    setEditingAvatarId(m.id);
    setEditDraft({
      avatarUrl: m.avatarUrl || "",
      avatarCutoutUrl: m.avatarCutoutUrl || "",
      showInHero: m.showInHero,
    });
  }

  async function saveAvatarEditor(memberId: string) {
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          avatarUrl: editDraft.avatarUrl || null,
          avatarCutoutUrl: editDraft.avatarCutoutUrl || null,
          showInHero: editDraft.showInHero,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "保存失败");
      }
      setEditingAvatarId(null);
      await refreshMembers();
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSavingEdit(false);
    }
  }

  function openInfoEditor(m: MemberRow) {
    setEditingAvatarId(null);
    if (editingInfoId === m.id) {
      setEditingInfoId(null);
      return;
    }
    const inferredYear = m.enrollYear ?? (m.category !== "FACULTY" ? parseGradeYearFromText(m.title) : null);
    setEditingInfoId(m.id);
    setInfoDraft({
      name: m.name,
      englishName: m.englishName || "",
      category: m.category,
      title: m.title || "",
      affiliation: m.affiliation || "",
      enrollYear: inferredYear ? String(inferredYear) : "",
      graduationYear: m.graduationYear ? String(m.graduationYear) : "",
      destination: m.destination || "",
      email: m.email || "",
    });
  }

  async function saveInfoEditor(memberId: string) {
    setSavingInfo(true);
    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: infoDraft.name.trim(),
          englishName: infoDraft.englishName.trim() || null,
          category: infoDraft.category,
          title: infoDraft.title.trim() || null,
          affiliation: infoDraft.affiliation.trim() || null,
          enrollYear: infoDraft.enrollYear.trim() ? Number.parseInt(infoDraft.enrollYear.trim(), 10) : null,
          graduationYear: infoDraft.graduationYear.trim()
            ? Number.parseInt(infoDraft.graduationYear.trim(), 10)
            : null,
          destination: infoDraft.destination.trim() || null,
          email: infoDraft.email.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "保存资料失败");
      }
      setEditingInfoId(null);
      await refreshMembers();
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "保存资料失败");
    } finally {
      setSavingInfo(false);
    }
  }

  async function handleMoveInGroup(
    cat: MemberCategory,
    sortedGroup: MemberRow[],
    index: number,
    delta: -1 | 1
  ) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sortedGroup.length) return;

    // For non-faculty categories, only allow swapping within the same grade year (xxxx级)
    if (cat !== "FACULTY") {
      const yCur = getMemberGradeYear(sortedGroup[index]);
      const yTarget = getMemberGradeYear(sortedGroup[targetIdx]);
      if (yCur !== yTarget) return;
    }

    const nextGroup = [...sortedGroup];
    [nextGroup[index], nextGroup[targetIdx]] = [nextGroup[targetIdx], nextGroup[index]];
    const orderedIds = nextGroup.map((m) => m.id);
    const rankMap = new Map(orderedIds.map((id, idx) => [id, (idx + 1) * 10]));

    // Optimistic update
    setMembers((prev) =>
      prev.map((m) => (rankMap.has(m.id) ? { ...m, sortOrder: rankMap.get(m.id)! } : m))
    );
    setReordering(true);
    try {
      const res = await fetch("/api/members/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "排序保存失败");
      }
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "排序保存失败");
      await refreshMembers();
    } finally {
      setReordering(false);
    }
  }

  async function handleToggleGradeOrder() {
    const nextOrder: GradeOrderDirection = gradeOrder === "ASC" ? "DESC" : "ASC";
    setGradeOrder(nextOrder);
    setReordering(true);
    try {
      const res = await fetch("/api/members/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberGradeOrder: nextOrder }),
      });
      if (!res.ok) {
        throw new Error("切换年级排序失败");
      }
      router.refresh();
    } catch (e) {
      setGradeOrder(gradeOrder);
      alert(e instanceof Error ? e.message : "切换失败");
    } finally {
      setReordering(false);
    }
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(label);
      setTimeout(() => setCopiedText(""), 2500);
    } catch {
      window.prompt("当前浏览器限制自动复制，请手动复制：", text);
    }
  }

  async function handleBatchInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!batchInput.trim()) return;
    setBatchBusy(true);
    setBatchErr("");
    setBatchResults([]);
    setBatchSummary(null);
    try {
      const res = await fetch("/api/invites/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawInput: batchInput,
          role: batchRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "批量邀请失败");
      setBatchResults(data.items || []);
      setBatchSummary(data.summary || null);
      if ((data.summary?.created || 0) + (data.summary?.resent || 0) > 0) {
        setBatchInput("");
      }
      await refreshPendingInvites();
    } catch (e2) {
      setBatchErr(e2 instanceof Error ? e2.message : "批量邀请失败");
    } finally {
      setBatchBusy(false);
    }
  }

  async function handleResendPendingInvite(inv: PendingInviteRow) {
    setResendingInviteId(inv.id);
    setInviteListNotice("");
    try {
      const res = await fetch(`/api/invites/${inv.id}/resend`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) {
          await Promise.all([refreshPendingInvites(), refreshMembers()]);
        }
        throw new Error(data.error || "重发失败");
      }
      await refreshPendingInvites();
      setInviteListNotice(
        data.mailSent
          ? `已向 ${inv.email} 重发激活邮件（${data.reusedToken ? "已复用原有效链接并续期 7 天" : "已生成新链接"}）`
          : data.mailSkipped
            ? `已续期 ${inv.email} 的邀请链接（未配置 SMTP，请点右侧「复制链接」发给对方）`
            : `链接已续期，但邮件发送失败（${data.mailError}），可点右侧「复制链接」手动发送`
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "重发失败");
    } finally {
      setResendingInviteId(null);
    }
  }

  async function handleRevokePendingInvite(inv: PendingInviteRow) {
    if (!window.confirm(`确认撤销发给 ${inv.email} 的未激活邀请？撤销后原邀请链接将立即失效。`)) {
      return;
    }
    setRevokingInviteId(inv.id);
    setInviteListNotice("");
    try {
      const res = await fetch(`/api/invites/${inv.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "撤销失败");
      setPendingInvites((prev) => prev.filter((item) => item.id !== inv.id));
      setInviteListNotice(`已撤销 ${inv.email} 的待激活邀请。`);
    } catch (e) {
      alert(e instanceof Error ? e.message : "撤销失败");
    } finally {
      setRevokingInviteId(null);
    }
  }

  async function handleGenerateResetLink(member: MemberRow) {
    if (
      !window.confirm(
        `确认为 ${member.name} 生成 24 小时一次性重置密码链接？（若此前生成过未使用的旧链接将自动作废）`
      )
    ) {
      return;
    }
    const res = await fetch("/api/password-resets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: member.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "生成重置链接失败");
      return;
    }
    const mailNote = data.mailSent
      ? `已自动发送至 ${data.email}`
      : data.mailSkipped
        ? "未配置 SMTP，请复制下方链接手动发送给成员"
        : `邮件发送失败（${data.mailError}），请复制下方链接手动发送`;
    setResetBanner({
      name: member.name,
      email: data.email,
      url: data.resetUrl,
      mailNote,
    });
    try {
      await navigator.clipboard.writeText(data.resetUrl);
    } catch {
      // ignore clipboard denial on http
    }
  }

  async function handleGenerateInvite(member: MemberRow) {
    const targetEmail =
      member.email || window.prompt(`请输入 ${member.name} 的受邀邮箱地址：`) || "";
    if (!targetEmail.trim()) return;

    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: targetEmail.trim(),
        memberId: member.id,
        role: "MEMBER",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "生成邀请链接失败");
      return;
    }
    await refreshPendingInvites();
    setInviteLink(data.inviteUrl);
    setInviteMailNotice(
      data.mailSent
        ? `已自动${data.resent ? "重发" : "发送"}邀请邮件至 ${targetEmail.trim()}${
            data.resent ? "（复用原有效链接并续期 7 天）" : ""
          }`
        : data.mailSkipped
          ? "（未配置 SMTP，请复制下方链接发给对方）"
          : `（邮件发送失败：${data.mailError}，请复制下方链接发给对方）`
    );
    try {
      await navigator.clipboard.writeText(data.inviteUrl);
    } catch {
      // ignore clipboard denial on http
    }
  }

  async function handleMarkAlumni(member: MemberRow) {
    const destinationInput = window.prompt(
      `将 ${member.name} 转为毕业校友，请输入毕业去向（如：某某大学读博 / 某公司研发）：`,
      member.destination || ""
    );
    if (destinationInput === null) return;
    const graduationYear = new Date().getFullYear();

    const res = await fetch(`/api/members/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "ALUMNI",
        graduationYear,
        destination: destinationInput,
      }),
    });
    if (res.ok) {
      await refreshMembers();
      router.refresh();
    }
  }

  async function handleToggleAdminRole(member: MemberRow) {
    const nextRole: UserRole = member.accountRole === "ADMIN" ? "MEMBER" : "ADMIN";
    const confirmMsg =
      nextRole === "ADMIN"
        ? `确认将 ${member.name} 设为管理员？（将拥有成员管理、审核发布和研究组设置权限）`
        : `确认取消 ${member.name} 的管理员权限，降为普通成员？`;
    if (!window.confirm(confirmMsg)) return;

    const res = await fetch(`/api/members/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountRole: nextRole }),
    });
    if (res.ok) {
      await refreshMembers();
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "修改权限失败");
    }
  }

  async function handleDelete(member: MemberRow) {
    const confirmMsg = member.hasAccount
      ? `确认删除成员 ${member.name}？其关联的后台登录账号也将同步注销删除。`
      : `确认删除成员 ${member.name}？`;
    if (!window.confirm(confirmMsg)) return;
    const res = await fetch(`/api/members/${member.id}`, { method: "DELETE" });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "删除成员失败");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="border-b border-paper-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          People &amp; Accounts
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-ink">成员与账号管理</h1>
        <p className="mt-1 text-sm text-ink-muted">
          指导教师支持手动上移/下移调整先后顺序（不按创建时间）；博士生、硕士生、本科生与校友按 xxxx级 自动排序，同级内也可手动微调。
        </p>
      </header>

      {inviteLink && (
        <div className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              已生成成员激活链接（7 天内单次有效）{inviteMailNotice}：
            </p>
            <button
              type="button"
              onClick={() => copyToClipboard(inviteLink, "已复制邀请链接")}
              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <Copy className="h-3.5 w-3.5" />
              复制链接
            </button>
          </div>
          <p className="mt-1 break-all font-mono text-xs">{inviteLink}</p>
        </div>
      )}

      {resetBanner && (
        <div className="border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              已为 {resetBanner.name}（{resetBanner.email}）生成 24 小时一次性重置密码链接
            </p>
            <button
              type="button"
              onClick={() => copyToClipboard(resetBanner.url, "已复制重置密码链接")}
              className="inline-flex items-center gap-1 rounded border border-brand-300 bg-white px-2.5 py-1 text-xs font-medium text-brand-800 hover:bg-brand-100"
            >
              <Copy className="h-3.5 w-3.5" />
              复制重置链接
            </button>
          </div>
          <p className="mt-1 text-xs text-brand-700">{resetBanner.mailNote}</p>
          <p className="mt-1.5 break-all font-mono text-xs text-ink">{resetBanner.url}</p>
        </div>
      )}

      {copiedText && (
        <div className="border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {copiedText}
        </div>
      )}

      {/* Batch Email Invite Card */}
      <form
        onSubmit={handleBatchInvite}
        className="space-y-4 border border-brand-200 bg-brand-50/40 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Mail className="h-4 w-4 text-brand-700" />
              批量邮箱邀请成员（自助注册 + 首次登录完善个人主页）
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              粘贴成员邮箱即可批量生成注册链接并发送邮件；受邀成员激活登录后将强制完善中文/英文名、分组、头像、头衔、年级与研究方向，保存后自动上线前台。
            </p>
          </div>
          <Link
            href="/admin/settings"
            className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium transition ${
              smtpConfigured
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            {smtpConfigured ? "SMTP 已就绪 · 自动发信" : "未配 SMTP · 点击前往设置"}
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-9">
            <label className="block text-xs font-medium text-ink-muted">
              成员邮箱列表（每行一个，也支持逗号/分号分隔或「邮箱, 姓名」格式）
            </label>
            <textarea
              rows={4}
              value={batchInput}
              onChange={(e) => setBatchInput(e.target.value)}
              placeholder={"alice@sjtu.edu.cn\nbob@sjtu.edu.cn, 李四\n王五 <wangwu@sjtu.edu.cn>"}
              className="mt-1 w-full rounded border border-paper-border bg-white p-3 font-mono text-xs focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div className="flex flex-col justify-between gap-3 sm:col-span-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted">默认后台角色</label>
              <select
                value={batchRole}
                onChange={(e) => setBatchRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-xs"
              >
                <option value="MEMBER">普通成员（推荐）</option>
                <option value="ADMIN">管理员</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={batchBusy || !batchInput.trim()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {batchBusy ? "处理中..." : smtpConfigured ? "批量生成并发送邮件" : "批量生成邀请链接"}
            </button>
          </div>
        </div>

        {batchErr && <p className="text-xs text-rose-700">{batchErr}</p>}

        {batchSummary && (
          <div className="space-y-2 border border-paper-border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="font-semibold text-ink">
                处理完成：共 {batchSummary.total} 条
                {batchSummary.created > 0 ? ` · 首次邀请 ${batchSummary.created} 条` : ""}
                {(batchSummary.resent || 0) > 0
                  ? ` · 重发提醒 ${batchSummary.resent} 条`
                  : ""}
                {batchSummary.mailSent > 0 ? `（共发信 ${batchSummary.mailSent} 封）` : ""}
                {(batchSummary.cooldown || 0) > 0
                  ? ` · 冷却跳过 ${batchSummary.cooldown} 条`
                  : ""}
                {batchSummary.skipped > 0 ? ` · 已注册跳过 ${batchSummary.skipped} 条` : ""}
                {batchSummary.invalid > 0 ? ` · 格式无效 ${batchSummary.invalid} 条` : ""}
              </p>
              {batchResults.some((r) => r.inviteUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    const text = batchResults
                      .filter((r) => r.inviteUrl)
                      .map((r) => `${r.name ? `${r.name} ` : ""}${r.email}: ${r.inviteUrl}`)
                      .join("\n");
                    copyToClipboard(text, "已复制全部邀请链接清单");
                  }}
                  className="inline-flex items-center gap-1 rounded border border-brand-200 bg-brand-50 px-2.5 py-1 font-medium text-brand-700 hover:bg-brand-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  一键复制全部链接
                </button>
              )}
            </div>

            <div className="max-h-60 divide-y divide-paper-border overflow-y-auto text-xs">
              {batchResults.map((r, idx) => (
                <div
                  key={`${r.email}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-medium text-ink">{r.email}</span>
                    {r.name && <span className="ml-1.5 text-ink-muted">({r.name})</span>}
                    {r.status === "created" || r.status === "resent" ? (
                      <>
                        {r.status === "resent" && (
                          <span className="ml-2 rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-700">
                            未注册重发（原链接有效）
                          </span>
                        )}
                        {r.mailSent ? (
                          <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                            {r.status === "resent" ? "提醒邮件已重发" : "邮件已发送"}
                          </span>
                        ) : r.mailSkipped ? (
                          <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">
                            已生成链接（未配SMTP）
                          </span>
                        ) : (
                          <span className="ml-2 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] text-rose-700">
                            发信失败：{r.mailError}
                          </span>
                        )}
                      </>
                    ) : r.status === "cooldown" ? (
                      <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">
                        {r.reason}
                      </span>
                    ) : (
                      <span className="ml-2 rounded bg-paper-subtle px-1.5 py-0.5 text-[11px] text-ink-subtle">
                        {r.reason}
                      </span>
                    )}
                  </div>
                  {r.inviteUrl && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(r.inviteUrl!, `已复制 ${r.email} 的邀请链接`)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-paper-border px-2 py-0.5 text-[11px] text-brand-700 hover:bg-brand-50"
                    >
                      <Copy className="h-3 w-3" />
                      复制链接
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Pending Unactivated Invites Panel */}
      <section className="space-y-3 border border-paper-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Clock className="h-4 w-4 text-gold-600" />
              待激活邀请列表（未注册 · {pendingInvites.length} 人）
            </h2>
            <p className="mt-0.5 text-xs text-ink-subtle">
              仅列出尚未完成注册的邀请记录（已注册成员自动移出）。重发未过期邀请会复用原链接并续期 7 天，避免同学点开旧邮件失效（60 秒内防误触冷却）。
            </p>
          </div>
          <button
            type="button"
            onClick={refreshPendingInvites}
            className="inline-flex items-center gap-1 rounded border border-paper-border bg-paper/40 px-2.5 py-1 text-xs text-ink-muted hover:bg-white hover:text-brand-700"
          >
            <RefreshCw className="h-3 w-3" />
            刷新状态
          </button>
        </div>

        {inviteListNotice && (
          <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {inviteListNotice}
          </p>
        )}

        {pendingInvites.length === 0 ? (
          <p className="rounded border border-dashed border-paper-border bg-paper/30 px-4 py-4 text-xs text-ink-subtle">
            当前没有待激活的邀请记录，所有受邀成员均已完成注册或暂无发出邀请。
          </p>
        ) : (
          <div className="divide-y divide-paper-border border border-paper-border">
            {pendingInvites.map((inv) => {
              const expired = new Date(inv.expiresAt).getTime() <= Date.now();
              return (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-ink">{inv.email}</span>
                      {inv.memberName && (
                        <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-ink-muted">
                          关联档案：{inv.memberName}
                        </span>
                      )}
                      {inv.role === "ADMIN" && (
                        <span className="rounded border border-gold-200 bg-gold-50 px-1.5 py-0.5 text-[11px] font-medium text-gold-700">
                          管理员邀请
                        </span>
                      )}
                      {expired ? (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                          已过期（重发将生成新链接）
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                          待激活
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-ink-subtle">
                      已发 {inv.sentCount} 次 · 最近发送：{formatDateTimeCN(inv.lastSentAt)} · 截止：
                      {formatDateTimeCN(inv.expiresAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={resendingInviteId === inv.id}
                      onClick={() => handleResendPendingInvite(inv)}
                      className="inline-flex items-center gap-1 rounded border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" />
                      {resendingInviteId === inv.id ? "发送中..." : "重发邮件"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(inv.inviteUrl, `已复制 ${inv.email} 的激活链接`)}
                      className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-[11px] text-ink-muted hover:text-brand-700"
                    >
                      <Copy className="h-3 w-3" />
                      复制链接
                    </button>
                    <button
                      type="button"
                      disabled={revokingInviteId === inv.id}
                      onClick={() => handleRevokePendingInvite(inv)}
                      className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      title="撤销邀请"
                    >
                      <Trash2 className="h-3 w-3" />
                      撤销
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Member Form */}
      <form
        onSubmit={handleCreateMember}
        className="space-y-4 border border-paper-border bg-white p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <UserPlus className="h-4 w-4 text-brand-700" />
          添加研究组成员
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-ink-muted">中文姓名 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">英文名 / 拼音</label>
            <input
              type="text"
              value={englishName}
              onChange={(e) => setEnglishName(e.target.value)}
              placeholder="San Zhang"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">身份分组</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MemberCategory)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            >
              {Object.entries(MEMBER_CATEGORY_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              {category === "FACULTY" ? "职称 / 头衔" : "头衔 / 备注"}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                if (category !== "FACULTY" && !enrollYear) {
                  const y = parseGradeYearFromText(nextTitle);
                  if (y) setEnrollYear(String(y));
                }
              }}
              placeholder={category === "FACULTY" ? "教授 / 助理研究员 / 博士后" : "2026级博士生 / 2025级硕士生"}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            />
          </div>
          {category === "FACULTY" ? (
            <div>
              <label className="block text-xs font-medium text-ink-muted">所属单位 / 机构</label>
              <input
                type="text"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="例如：上海交通大学计算机学院"
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                年级（xxxx级，用于排序）
              </label>
              <input
                type="number"
                min={1980}
                max={2050}
                value={enrollYear}
                onChange={(e) => setEnrollYear(e.target.value)}
                placeholder="例如：2026"
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-ink-muted">邮箱</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            />
          </div>
          {category === "ALUMNI" && (
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-ink-muted">毕业去向</label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="例如：某某大学博士后 / 某企业研发"
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <AvatarCutoutUploader
          name={name}
          value={{ avatarUrl, avatarCutoutUrl, showInHero }}
          onChange={(next) => {
            setAvatarUrl(next.avatarUrl);
            setAvatarCutoutUrl(next.avatarCutoutUrl);
            setShowInHero(next.showInHero);
          }}
        />

        <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={createAccount}
            onChange={(e) => setCreateAccount(e.target.checked)}
          />
          同时为其开通后台登录账号（也可稍后发邀请链接由本人设置密码）
        </label>

        {createAccount && (
          <div className="grid gap-4 border border-paper-border bg-paper/60 p-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                初始密码（至少 8 位）
              </label>
              <input
                type="text"
                required
                minLength={8}
                value={accountPassword}
                onChange={(e) => setAccountPassword(e.target.value)}
                className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">后台角色</label>
              <select
                value={accountRole}
                onChange={(e) => setAccountRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-sm"
              >
                <option value="MEMBER">普通成员（改自己主页 + 交草稿审核）</option>
                <option value="ADMIN">管理员（全站管理 + 审核发布）</option>
              </select>
            </div>
          </div>
        )}

        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        {err && <p className="text-sm text-rose-700">{err}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded bg-brand-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
        >
          {saving ? "保存中..." : "添加成员"}
        </button>
      </form>

      {/* Grouped Member Directory & Ordering Controls */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border border-paper-border bg-white px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-ink">
              成员列表与展示排序（共 {members.length} 人）
            </h2>
            <p className="mt-0.5 text-xs text-ink-subtle">
              指导教师按手动顺序展示；学生与校友优先按「xxxx级」分组排序，同级内支持上下微调。
            </p>
          </div>
          <button
            type="button"
            disabled={reordering}
            onClick={handleToggleGradeOrder}
            className="inline-flex items-center gap-1.5 rounded border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 transition hover:bg-brand-100 disabled:opacity-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {gradeOrder === "ASC"
              ? "当前：高年级在前（2022级→2026级）· 点击切换"
              : "当前：新年级在前（2026级→2022级）· 点击切换"}
          </button>
        </div>

        {MEMBER_CATEGORY_ORDER.map((cat) => {
          const group = sortMembersInCategory(
            members.filter((m) => m.category === cat),
            cat,
            gradeOrder
          );
          if (group.length === 0) return null;

          return (
            <div key={cat} className="border border-paper-border bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-paper-border pb-3">
                <div className="flex items-baseline gap-2.5">
                  <h3 className="text-base font-bold text-ink">{MEMBER_CATEGORY_LABEL[cat]}</h3>
                  <span className="font-mono text-xs text-ink-subtle">({group.length})</span>
                </div>
                <span className="text-xs text-ink-subtle">
                  {cat === "FACULTY"
                    ? "手动排序（点击 ↑ / ↓ 立即调整前台先后顺序）"
                    : "按 xxxx级 排序（同级成员可点击 ↑ / ↓ 微调顺序）"}
                </span>
              </div>

              <div className="mt-2 divide-y divide-paper-border">
                {group.map((m, idx) => {
                  const gradeYear = getMemberGradeYear(m);
                  const canMoveUp =
                    idx > 0 &&
                    (cat === "FACULTY" || gradeYear === getMemberGradeYear(group[idx - 1]));
                  const canMoveDown =
                    idx < group.length - 1 &&
                    (cat === "FACULTY" || gradeYear === getMemberGradeYear(group[idx + 1]));

                  return (
                    <div key={m.id} className="py-3.5 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {/* Up/Down Order Controls */}
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={!canMoveUp || reordering}
                              onClick={() => handleMoveInGroup(cat, group, idx, -1)}
                              title="上移一位"
                              className="rounded border border-paper-border bg-paper p-0.5 text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-25"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveDown || reordering}
                              onClick={() => handleMoveInGroup(cat, group, idx, 1)}
                              title="下移一位"
                              className="rounded border border-paper-border bg-paper p-0.5 text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-25"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {cat === "FACULTY" && (
                            <span className="w-6 text-center font-mono text-xs font-semibold text-ink-subtle">
                              #{idx + 1}
                            </span>
                          )}

                          {m.avatarUrl ? (
                            <img
                              src={m.avatarUrl}
                              alt={m.name}
                              className="h-10 w-10 rounded border border-paper-border object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded bg-brand-800 font-serif text-sm italic text-gold-100">
                              {m.name.slice(0, 1)}
                            </div>
                          )}

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-ink">{m.name}</span>
                              {m.englishName && (
                                <span className="font-serif text-xs italic text-ink-subtle">
                                  {m.englishName}
                                </span>
                              )}
                              {cat !== "FACULTY" &&
                                (gradeYear ? (
                                  <span className="rounded border border-gold-200 bg-gold-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold-700">
                                    {gradeYear}级
                                  </span>
                                ) : (
                                  <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
                                    未设年级
                                  </span>
                                ))}
                              {m.avatarCutoutUrl && m.category !== "ALUMNI" && (
                                <span className="rounded border border-brand-200 bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
                                  首页人像墙
                                </span>
                              )}
                              {!m.profileCompleted && (
                                <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                  待完善资料（暂未公开）
                                </span>
                              )}
                              {m.hasAccount ? (
                                <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-800">
                                  {m.accountRole}
                                </span>
                              ) : (
                                <span className="rounded border border-paper-border bg-paper px-2 py-0.5 text-xs text-ink-subtle">
                                  未绑定账号
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-ink-subtle">
                              {m.title || "未填头衔"}
                              {m.affiliation ? ` · ${m.affiliation}` : ""}
                              {m.email ? ` · ${m.email}` : ""}
                              {m.destination ? ` · 去向：${m.destination}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openInfoEditor(m)}
                            className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
                          >
                            <Pencil className="h-3.5 w-3.5 text-brand-700" />
                            {editingInfoId === m.id ? "收起资料" : "编辑资料"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openAvatarEditor(m)}
                            className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
                          >
                            <ImageIcon className="h-3.5 w-3.5 text-brand-700" />
                            {editingAvatarId === m.id ? "收起头像" : "头像 / 抠图"}
                          </button>
                          {m.hasAccount && m.accountUserId !== currentUserId && (
                            <button
                              type="button"
                              onClick={() => handleGenerateResetLink(m)}
                              className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
                            >
                              <KeyRound className="h-3.5 w-3.5 text-gold-600" />
                              重置密码
                            </button>
                          )}
                          {m.hasAccount && m.accountUserId !== currentUserId && (
                            <button
                              type="button"
                              onClick={() => handleToggleAdminRole(m)}
                              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition ${
                                m.accountRole === "ADMIN"
                                  ? "border-gold-200 bg-gold-50 text-gold-700 hover:bg-gold-100"
                                  : "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
                              }`}
                            >
                              <Shield className="h-3.5 w-3.5" />
                              {m.accountRole === "ADMIN" ? "取消管理员" : "设为管理员"}
                            </button>
                          )}
                          {!m.hasAccount && (
                            <button
                              type="button"
                              onClick={() => handleGenerateInvite(m)}
                              className="inline-flex items-center gap-1 rounded border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              生成邀请链接
                            </button>
                          )}
                          {m.category !== "ALUMNI" && (
                            <button
                              type="button"
                              onClick={() => handleMarkAlumni(m)}
                              className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted hover:bg-paper-subtle"
                            >
                              <GraduationCap className="h-3.5 w-3.5" />
                              转为校友
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="rounded p-1.5 text-ink-subtle hover:bg-rose-50 hover:text-rose-700"
                            title="删除成员"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Inline Info & Grade Editor */}
                      {editingInfoId === m.id && (
                        <div className="mt-3 space-y-3 border border-paper-border bg-paper/60 p-4">
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div>
                              <label className="block text-xs font-medium text-ink-muted">
                                中文姓名 *
                              </label>
                              <input
                                type="text"
                                value={infoDraft.name}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-ink-muted">
                                英文名 / 拼音
                              </label>
                              <input
                                type="text"
                                value={infoDraft.englishName}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({ ...d, englishName: e.target.value }))
                                }
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-ink-muted">
                                身份分组
                              </label>
                              <select
                                value={infoDraft.category}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({
                                    ...d,
                                    category: e.target.value as MemberCategory,
                                  }))
                                }
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              >
                                {Object.entries(MEMBER_CATEGORY_LABEL).map(([k, label]) => (
                                  <option key={k} value={k}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-ink-muted">
                                头衔 / 职称
                              </label>
                              <input
                                type="text"
                                value={infoDraft.title}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-medium text-ink-muted">
                                所属单位 / 机构
                              </label>
                              <input
                                type="text"
                                value={infoDraft.affiliation}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({ ...d, affiliation: e.target.value }))
                                }
                                placeholder="例如：上海交通大学计算机学院"
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-ink-muted">
                                年级（xxxx级，如 2026）
                              </label>
                              <input
                                type="number"
                                min={1980}
                                max={2050}
                                value={infoDraft.enrollYear}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({ ...d, enrollYear: e.target.value }))
                                }
                                placeholder="留空不按年级"
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-ink-muted">
                                邮箱
                              </label>
                              <input
                                type="email"
                                value={infoDraft.email}
                                onChange={(e) =>
                                  setInfoDraft((d) => ({ ...d, email: e.target.value }))
                                }
                                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            {infoDraft.category === "ALUMNI" && (
                              <>
                                <div>
                                  <label className="block text-xs font-medium text-ink-muted">
                                    毕业年份（xxxx届）
                                  </label>
                                  <input
                                    type="number"
                                    min={1980}
                                    max={2050}
                                    value={infoDraft.graduationYear}
                                    onChange={(e) =>
                                      setInfoDraft((d) => ({
                                        ...d,
                                        graduationYear: e.target.value,
                                      }))
                                    }
                                    className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-xs font-medium text-ink-muted">
                                    毕业去向
                                  </label>
                                  <input
                                    type="text"
                                    value={infoDraft.destination}
                                    onChange={(e) =>
                                      setInfoDraft((d) => ({ ...d, destination: e.target.value }))
                                    }
                                    className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                              </>
                            )}
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingInfoId(null)}
                              className="rounded border border-paper-border bg-white px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-paper-subtle"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              disabled={savingInfo}
                              onClick={() => saveInfoEditor(m.id)}
                              className="rounded bg-brand-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                            >
                              {savingInfo ? "保存中..." : "保存成员资料"}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Avatar Editor */}
                      {editingAvatarId === m.id && (
                        <div className="mt-3 space-y-3">
                          <AvatarCutoutUploader
                            name={m.name}
                            value={editDraft}
                            onChange={setEditDraft}
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingAvatarId(null)}
                              className="rounded border border-paper-border px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-paper-subtle"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => saveAvatarEditor(m.id)}
                              className="rounded bg-brand-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                            >
                              {savingEdit ? "保存中..." : "保存该成员头像设置"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
