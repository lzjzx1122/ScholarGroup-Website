"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResetPasswordForm({
  token,
  userName,
  email,
}: {
  token: string;
  userName: string;
  email: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("新密码至少需要 8 位");
      return;
    }
    if (password !== confirmPassword) {
      setError("两次输入的新密码不一致");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/password-resets/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "重置失败");
      router.push("/admin/login?reset=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "重置失败");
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
        Password Reset
      </p>
      <h1 className="mt-2 text-xl font-bold text-ink">重设登录密码</h1>
      <p className="mt-1 text-xs text-ink-muted">
        账号：{userName}（<span className="font-mono">{email}</span>）
      </p>

      <div className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-ink-muted">
            新密码（至少 8 位）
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
          <label className="block text-xs font-medium text-ink-muted">确认新密码</label>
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

      {error && <p className="mt-4 text-sm text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="mt-6 w-full rounded bg-brand-700 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
      >
        {loading ? "正在提交..." : "确认重置并前往登录"}
      </button>

      <p className="mt-3 text-center text-[11px] text-ink-subtle">
        重设成功后，此前在其他设备的登录会话将立即失效。
      </p>
    </form>
  );
}
