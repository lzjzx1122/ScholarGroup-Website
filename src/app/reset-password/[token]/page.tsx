import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const record = await prisma.passwordResetToken.findUnique({
    where: { token },
    include: {
      user: { select: { name: true, email: true, isActive: true } },
    },
  });

  if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.isActive) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-4">
        <div className="max-w-md border border-paper-border bg-white p-8 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-gold-600">
            Password Reset
          </p>
          <h1 className="mt-2 text-xl font-bold text-ink">重置密码链接无效或已过期</h1>
          <p className="mt-2 text-sm text-ink-muted">
            该链接仅 24 小时内单次有效，请联系研究组管理员重新生成重置链接。
          </p>
          <Link
            href="/admin/login"
            className="mt-5 inline-block rounded bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600"
          >
            返回登录页
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <ResetPasswordForm
        token={token}
        userName={record.user.name}
        email={record.user.email}
      />
    </div>
  );
}
