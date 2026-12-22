"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Send, Sparkles, Trash2, Upload } from "lucide-react";

interface SettingsData {
  labName: string;
  labEnglishName: string;
  siteTitle: string;
  logoUrl: string;
  tagline: string;
  aboutText: string;
  researchTopicsText: string;
  recruitmentText: string;
  contactEmail: string;
  address: string;
  smtpHost: string;
  smtpPort: string;
  smtpSecure: boolean;
  smtpUser: string;
  smtpFrom: string;
  hasSmtpPass: boolean;
  aliyunAidgeEndpoint: string;
  hasAliyunAidgeApiKey: boolean;
  aliyunAccessKeyId: string;
  hasAliyunSecret: boolean;
}

export function SettingsForm({ initial }: { initial: SettingsData }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [smtpPass, setSmtpPass] = useState("");
  const [hasSmtpPass, setHasSmtpPass] = useState(initial.hasSmtpPass);
  const [testEmailTo, setTestEmailTo] = useState(initial.contactEmail || "");
  const [testingMail, setTestingMail] = useState(false);
  const [testMailMsg, setTestMailMsg] = useState("");
  const [testMailErr, setTestMailErr] = useState("");
  const [aidgeApiKey, setAidgeApiKey] = useState("");
  const [hasAidgeApiKey, setHasAidgeApiKey] = useState(initial.hasAliyunAidgeApiKey);
  const [aliyunSecret, setAliyunSecret] = useState("");
  const [hasAliyunSecret, setHasAliyunSecret] = useState(initial.hasAliyunSecret);
  const [testingAliyun, setTestingAliyun] = useState(false);
  const [aliyunMsg, setAliyunMsg] = useState("");
  const [aliyunErr, setAliyunErr] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleLogoUpload(file: File) {
    setUploadingLogo(true);
    setErr("");
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "brand");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "图标上传失败");
      setForm((prev) => ({ ...prev, logoUrl: data.publicUrl }));
      setMsg("研究组图标已上传，点击底部「保存设置」后立即生效。");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "图标上传失败");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const researchTopics = form.researchTopicsText
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labName: form.labName,
          labEnglishName: form.labEnglishName,
          siteTitle: form.siteTitle.trim() || null,
          logoUrl: form.logoUrl || null,
          tagline: form.tagline,
          aboutText: form.aboutText,
          researchTopics,
          recruitmentText: form.recruitmentText,
          contactEmail: form.contactEmail || null,
          address: form.address || null,
          smtpHost: form.smtpHost.trim() || null,
          smtpPort: form.smtpPort.trim() ? Number.parseInt(form.smtpPort.trim(), 10) : null,
          smtpSecure: form.smtpSecure,
          smtpUser: form.smtpUser.trim() || null,
          smtpFrom: form.smtpFrom.trim() || null,
          ...(smtpPass.trim() ? { smtpPass: smtpPass.trim() } : {}),
          aliyunAidgeEndpoint: form.aliyunAidgeEndpoint.trim() || "aidge.cn-beijing.aliyuncs.com",
          ...(aidgeApiKey.trim() ? { aliyunAidgeApiKey: aidgeApiKey.trim() } : {}),
          aliyunAccessKeyId: form.aliyunAccessKeyId.trim() || null,
          ...(aliyunSecret.trim() ? { aliyunAccessKeySecret: aliyunSecret.trim() } : {}),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "保存失败");
      }
      if (smtpPass.trim()) {
        setHasSmtpPass(true);
        setSmtpPass("");
      }
      if (aidgeApiKey.trim()) {
        setHasAidgeApiKey(true);
        setAidgeApiKey("");
      }
      if (aliyunSecret.trim()) {
        setHasAliyunSecret(true);
        setAliyunSecret("");
      }
      setMsg("研究组基础信息、标签标题、图标与接口设置已保存！");
      router.refresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestAliyun() {
    setTestingAliyun(true);
    setAliyunMsg("");
    setAliyunErr("");
    try {
      const res = await fetch("/api/settings/test-aliyun", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aliyunAidgeEndpoint: form.aliyunAidgeEndpoint.trim() || "aidge.cn-beijing.aliyuncs.com",
          aliyunAidgeApiKey: aidgeApiKey.trim() || null,
          aliyunAccessKeyId: form.aliyunAccessKeyId.trim() || null,
          aliyunAccessKeySecret: aliyunSecret.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "连通性测试失败");
      setAliyunMsg(data.message || "阿里云 Aidge 智能抠图连通成功！");
    } catch (e) {
      setAliyunErr(e instanceof Error ? e.message : "连通性测试失败");
    } finally {
      setTestingAliyun(false);
    }
  }

  async function handleTestEmail() {
    if (!testEmailTo.trim()) {
      setTestMailErr("请填写用于接收测试邮件的邮箱地址");
      return;
    }
    setTestingMail(true);
    setTestMailMsg("");
    setTestMailErr("");
    try {
      const res = await fetch("/api/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: testEmailTo.trim(),
          smtpHost: form.smtpHost.trim() || null,
          smtpPort: form.smtpPort.trim() ? Number.parseInt(form.smtpPort.trim(), 10) : 465,
          smtpSecure: form.smtpSecure,
          smtpUser: form.smtpUser.trim() || null,
          smtpPass: smtpPass.trim() || null,
          smtpFrom: form.smtpFrom.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "测试发送失败");
      setTestMailMsg(`测试邮件已成功发送至 ${testEmailTo.trim()}，请查收！`);
    } catch (e) {
      setTestMailErr(e instanceof Error ? e.message : "测试发送失败");
    } finally {
      setTestingMail(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl space-y-6 border border-paper-border bg-white p-6 sm:p-8"
    >
      <div className="border-b border-paper-border pb-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Site Configuration
        </p>
        <h1 className="mt-1 text-xl font-bold text-ink">研究组门户设置</h1>
      </div>

      {/* Group Logo Uploader */}
      <div className="border border-paper-border bg-paper/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-ink">研究组 Logo 图标</p>
            <p className="mt-0.5 text-[11px] text-ink-subtle">
              展示在导航栏左上角及首页标题旁，推荐上传透明底 PNG 或 SVG（最大 5MB）。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-600 ${
                uploadingLogo ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {uploadingLogo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploadingLogo ? "上传中..." : "上传研究组图标"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                disabled={uploadingLogo}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLogoUpload(f);
                  e.target.value = "";
                }}
              />
            </label>
            {form.logoUrl && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, logoUrl: "" }))}
                className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                恢复默认
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded border border-paper-border bg-paper px-4 py-3">
            {form.logoUrl ? (
              <img
                src={form.logoUrl}
                alt="浅底预览"
                className="h-9 w-auto max-w-[160px] shrink-0 rounded-sm object-contain"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded bg-brand-800 font-serif text-base italic text-gold-100">
                C
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{form.labName}</p>
              <p className="text-[10px] text-ink-subtle">导航栏浅底预览</p>
            </div>
          </div>

          <div className="hero-navy-surface flex items-center gap-3 rounded border border-brand-800 px-4 py-3 text-white">
            {form.logoUrl ? (
              <img
                src={form.logoUrl}
                alt="藏青底预览"
                className="h-9 w-auto max-w-[160px] shrink-0 rounded-sm object-contain"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded border border-gold-500/30 bg-brand-800 font-serif text-base italic text-gold-100">
                C
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{form.labName}</p>
              <p className="text-[10px] text-slate-400">首页藏青底预览</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-ink-muted">研究组中文名称</label>
          <input
            type="text"
            required
            value={form.labName}
            onChange={(e) => setForm({ ...form, labName: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">研究组英文名称</label>
          <input
            type="text"
            required
            value={form.labEnglishName}
            onChange={(e) => setForm({ ...form, labEnglishName: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-ink-muted">
          网页标签标题（浏览器 Tab 显示名称）
        </label>
        <input
          type="text"
          value={form.siteTitle}
          onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
          placeholder={`${form.labName || "司辰"} | ${form.labEnglishName || "Cloud and Intelligence Computing Group"}`}
          className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
        />
        <p className="mt-1 text-[11px] text-ink-subtle">
          留空时自动使用「研究组中文名称 | 研究组英文名称」作为浏览器标签页标题。
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium text-ink-muted">首页一句话定位</label>
        <input
          type="text"
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
          className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-ink-muted">研究组简介（含名称释义）</label>
        <textarea
          rows={4}
          value={form.aboutText}
          onChange={(e) => setForm({ ...form, aboutText: e.target.value })}
          className="mt-1 w-full rounded border border-paper-border bg-paper/30 p-3 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-ink-muted">
          主要研究方向（用逗号分隔，留空则首页暂不显示研究方向板块）
        </label>
        <input
          type="text"
          value={form.researchTopicsText}
          onChange={(e) => setForm({ ...form, researchTopicsText: e.target.value })}
          className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-ink-muted">招生说明</label>
        <textarea
          rows={3}
          value={form.recruitmentText}
          onChange={(e) => setForm({ ...form, recruitmentText: e.target.value })}
          className="mt-1 w-full rounded border border-paper-border bg-paper/30 p-3 text-sm"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-ink-muted">联系邮箱</label>
          <input
            type="email"
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">研究组地址</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* SMTP Email Configuration */}
      <div className="space-y-4 border border-paper-border bg-paper/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border pb-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Mail className="h-4 w-4 text-brand-700" />
              邮件发信配置（SMTP）
            </p>
            <p className="mt-0.5 text-[11px] text-ink-subtle">
              配置后，批量成员邀请与管理员重置密码链接将自动发送至成员邮箱（支持 465 SSL / 587 STARTTLS，建议使用邮箱授权码）。
            </p>
          </div>
          <span
            className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
              form.smtpHost && form.smtpUser && hasSmtpPass
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {form.smtpHost && form.smtpUser && hasSmtpPass ? "已配置 SMTP" : "未完成配置"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">SMTP 服务器地址</label>
            <input
              type="text"
              value={form.smtpHost}
              onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
              placeholder="例如：smtp.qq.com / smtp.exmail.qq.com / mail.sjtu.edu.cn"
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">端口（465 或 587）</label>
            <input
              type="number"
              min={1}
              max={65535}
              value={form.smtpPort}
              onChange={(e) => {
                const p = e.target.value;
                setForm({
                  ...form,
                  smtpPort: p,
                  smtpSecure: p === "465" ? true : p === "587" ? false : form.smtpSecure,
                });
              }}
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">发信邮箱账号</label>
            <input
              type="text"
              value={form.smtpUser}
              onChange={(e) => setForm({ ...form, smtpUser: e.target.value })}
              placeholder="例如：notice@example.com"
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              SMTP 授权码 / 密码{hasSmtpPass ? "（已保存，留空不修改）" : ""}
            </label>
            <input
              type="password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              placeholder={hasSmtpPass ? "••••••••（留空保持现有密码）" : "输入邮箱授权码"}
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              发件人邮箱（可选，默认同账号）
            </label>
            <input
              type="text"
              value={form.smtpFrom}
              onChange={(e) => setForm({ ...form, smtpFrom: e.target.value })}
              placeholder="留空则默认使用发信邮箱账号"
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
          <input
            type="checkbox"
            checked={form.smtpSecure}
            onChange={(e) => setForm({ ...form, smtpSecure: e.target.checked })}
          />
          启用 SSL/TLS 直连（465 端口勾选，587 STARTTLS 取消勾选）
        </label>

        <div className="flex flex-wrap items-center gap-2 border-t border-paper-border pt-3">
          <input
            type="email"
            value={testEmailTo}
            onChange={(e) => setTestEmailTo(e.target.value)}
            placeholder="输入测试收件邮箱..."
            className="flex-1 min-w-[200px] rounded border border-paper-border bg-white px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={testingMail}
            onClick={handleTestEmail}
            className="inline-flex items-center gap-1.5 rounded border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
          >
            {testingMail ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {testingMail ? "发送中..." : "发送测试邮件"}
          </button>
        </div>
        {testMailMsg && <p className="text-xs text-emerald-700">{testMailMsg}</p>}
        {testMailErr && <p className="text-xs text-rose-700">{testMailErr}</p>}
      </div>

      {/* Aliyun Aidge Intelligent Image Matting Configuration */}
      <div className="space-y-4 border border-paper-border bg-paper/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-border pb-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <Sparkles className="h-4 w-4 text-gold-600" />
              人像自动抠图通道（阿里云 Aidge · 智能抠图 ImageMatting）
            </p>
            <p className="mt-0.5 text-[11px] text-ink-subtle">
              配置后，上传成员头像将优先调用阿里云电商经营助手 Aidge 的智能抠图接口生成透明底人像（推荐填 Aidge API Key，也可填 RAM AccessKey）；未配置或调用失败自动降级本地模型兜底。
            </p>
          </div>
          <span
            className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
              hasAidgeApiKey || (form.aliyunAccessKeyId && hasAliyunSecret)
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {hasAidgeApiKey || (form.aliyunAccessKeyId && hasAliyunSecret)
              ? "已启用阿里云 Aidge 抠图"
              : "未配置（使用本地兜底）"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              Aidge API Key（推荐，Bearer Token）{hasAidgeApiKey ? "（已保存，留空不修改）" : ""}
            </label>
            <input
              type="password"
              value={aidgeApiKey}
              onChange={(e) => setAidgeApiKey(e.target.value)}
              placeholder={hasAidgeApiKey ? "••••••••（留空保持现有 API Key）" : "粘贴在 Aidge 控制台创建的 API Key"}
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">服务接入点（站点）</label>
            <select
              value={form.aliyunAidgeEndpoint}
              onChange={(e) => setForm({ ...form, aliyunAidgeEndpoint: e.target.value })}
              className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 text-xs"
            >
              <option value="aidge.cn-beijing.aliyuncs.com">中国站（北京）</option>
              <option value="aidge.ap-southeast-1.aliyuncs.com">国际站（新加坡）</option>
            </select>
          </div>
        </div>

        <details className="border-t border-paper-border pt-3">
          <summary className="cursor-pointer text-xs font-medium text-ink-muted hover:text-brand-700">
            备选鉴权：使用阿里云 RAM AccessKey（仅当未填上方 API Key 时生效）
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                阿里云 AccessKey ID
              </label>
              <input
                type="text"
                value={form.aliyunAccessKeyId}
                onChange={(e) => setForm({ ...form, aliyunAccessKeyId: e.target.value })}
                placeholder="LTAI5t..."
                className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                阿里云 AccessKey Secret{hasAliyunSecret ? "（已保存，留空不修改）" : ""}
              </label>
              <input
                type="password"
                value={aliyunSecret}
                onChange={(e) => setAliyunSecret(e.target.value)}
                placeholder={hasAliyunSecret ? "••••••••（留空保持现有密钥）" : "输入 AccessKey Secret"}
                className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>
        </details>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-3">
          <p className="text-[11px] text-ink-subtle">
            RAM 子账号需具备 <code className="font-mono">aidge:ImageMatting</code>（Bearer 方式还需 <code className="font-mono">aidge:CallWithBearerToken</code>）权限。
          </p>
          <button
            type="button"
            disabled={testingAliyun}
            onClick={handleTestAliyun}
            className="inline-flex items-center gap-1.5 rounded border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
          >
            {testingAliyun ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {testingAliyun ? "测试中..." : "测试 Aidge 智能抠图连通性"}
          </button>
        </div>
        {aliyunMsg && <p className="text-xs text-emerald-700">{aliyunMsg}</p>}
        {aliyunErr && <p className="text-xs text-rose-700">{aliyunErr}</p>}
      </div>

      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {err && <p className="text-sm text-rose-700">{err}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded bg-brand-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
      >
        {saving ? "保存中..." : "保存设置"}
      </button>
    </form>
  );
}
