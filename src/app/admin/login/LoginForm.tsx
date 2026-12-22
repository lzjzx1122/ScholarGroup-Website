"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface LoginFormProps {
  labName: string;
  logoUrl?: string | null;
}

function LoginFormInner({ labName, logoUrl }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activated = searchParams.get("activated") === "1";
  const resetDone = searchParams.get("reset") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await authClient.signIn.email({ email, password });
      if (res.error) {
        setError(res.error.message || "邮箱或密码错误");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("登录请求失败，请检查网络连接");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md border border-paper-border bg-white p-8 sm:p-10">
      <div className="flex items-center gap-3">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={labName}
            className="h-10 w-auto max-w-[160px] shrink-0 rounded-sm object-contain"
          />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded border border-gold-500/30 bg-brand-800 font-serif text-xl font-semibold italic text-gold-100">
            C
          </span>
        )}
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-600">
            Admin Console
          </p>
          <h1 className="text-xl font-bold text-ink">{labName} 后台工作台</h1>
        </div>
      </div>

      <p className="mt-3 text-xs text-ink-subtle">
        仅限研究组已授权成员登录 · 关闭外部公开注册
      </p>

      {activated && (
        <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          账号激活成功，请使用刚设置的密码登录并按提示完善个人主页资料。
        </div>
      )}

      {resetDone && (
        <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          密码重置成功，请使用新密码重新登录。
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-ink-muted">邮箱</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@cicg.lab"
            className="mt-1 w-full rounded border border-paper-border bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-muted">密码</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded border border-paper-border bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>

        {error && <p className="text-sm text-rose-700">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-brand-700 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
        >
          {loading ? "登录中..." : "登录工作台"}
        </button>
      </form>

      <div className="mt-6 border-t border-paper-border pt-4 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1 font-mono text-xs text-ink-subtle transition hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回研究组门户首页
        </Link>
      </div>
    </div>
  );
}

export function LoginForm({ labName, logoUrl }: LoginFormProps) {
  return (
    <Suspense fallback={<div className="text-center text-sm text-slate-300">加载中...</div>}>
      <LoginFormInner labName={labName} logoUrl={logoUrl} />
    </Suspense>
  );
}
