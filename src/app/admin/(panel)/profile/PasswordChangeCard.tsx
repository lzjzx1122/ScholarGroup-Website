"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function PasswordChangeCard({ userEmail }: { userEmail: string }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");

    if (!currentPassword) {
      setErr("请输入当前登录密码");
      return;
    }
    if (newPassword.length < 8) {
      setErr("新密码至少需要 8 位");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr("两次输入的新密码不一致");
      return;
    }
    if (newPassword === currentPassword) {
      setErr("新密码不能与当前密码相同");
      return;
    }

    setSaving(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (res.error) {
        const rawMsg = res.error.message || "";
        if (/invalid\s*password/i.test(rawMsg) || res.error.code === "INVALID_PASSWORD") {
          setErr("当前密码不正确，请重新输入");
        } else {
          setErr(rawMsg || "密码修改失败");
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMsg("登录密码修改成功！当前浏览器保持登录，其他设备的登录会话已自动退出。");
    } catch {
      setErr("密码修改请求失败，请检查网络连接");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl space-y-5 border border-paper-border bg-white p-6 sm:p-8"
    >
      <div className="border-b border-paper-border pb-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Account Security
        </p>
        <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-ink">
          <KeyRound className="h-4 w-4 text-brand-700" />
          修改登录密码
        </h2>
        <p className="mt-0.5 text-xs text-ink-subtle">
          当前登录账号：<span className="font-mono text-ink-muted">{userEmail}</span> · 改密成功后自动退出其他已登录设备。
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-ink-muted">当前密码 *</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">新密码（至少 8 位）*</label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">确认新密码 *</label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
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
        {saving ? "保存中..." : "更新登录密码"}
      </button>
    </form>
  );
}
