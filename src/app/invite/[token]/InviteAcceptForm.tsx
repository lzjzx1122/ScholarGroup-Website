"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function InviteAcceptForm({
  token,
  email,
  defaultName,
}: {
  token: string;
  email: string;
  defaultName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("密码至少需要 8 位");
      return;
    }
    if (password !== confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "激活失败");
      router.push("/admin/login?activated=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "激活失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md border border-paper-border bg-white p-8"
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
        Member Onboarding
      </p>
      <h1 className="mt-2 text-xl font-bold text-ink">激活研究组成员账号</h1>
      <p className="mt-1 font-mono text-xs text-ink-muted">受邀邮箱：{email}</p>

      <div className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-ink-muted">姓名</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">
            设置登录密码（至少 8 位）
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">确认登录密码</label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-ink-subtle">
        激活登录后，系统将引导你先完善个人主页必填信息（中英文姓名、身份分组、头像、头衔、年级与研究方向），保存后即在前台团队成员页面展示。
      </p>

      {error && <p className="mt-4 text-sm text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="mt-6 w-full rounded bg-brand-700 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
      >
        {loading ? "正在激活..." : "完成激活并前往登录"}
      </button>
    </form>
  );
}
