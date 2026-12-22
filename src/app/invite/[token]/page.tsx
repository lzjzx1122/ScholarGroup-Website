import { prisma } from "@/lib/prisma";
import { InviteAcceptForm } from "./InviteAcceptForm";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await prisma.inviteToken.findUnique({
    where: { token },
    include: { member: { select: { name: true } } },
  });

  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-4">
        <div className="max-w-md border border-paper-border bg-white p-8 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-gold-600">Invitation</p>
          <h1 className="mt-2 text-xl font-bold text-ink">邀请链接无效或已过期</h1>
          <p className="mt-2 text-sm text-ink-muted">
            请联系研究组管理员重新生成邀请链接。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <InviteAcceptForm
        token={token}
        email={invite.email}
        defaultName={invite.member?.name || ""}
      />
    </div>
  );
}
