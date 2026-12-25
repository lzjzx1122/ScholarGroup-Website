import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { sendInviteEmail } from "@/lib/mailer";

const RESEND_COOLDOWN_MS = 60 * 1000;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可重发邀请邮件" }, { status: 403 });
  }

  const { id } = await context.params;
  const invite = await prisma.inviteToken.findUnique({
    where: { id },
    include: { member: { select: { name: true, userId: true } } },
  });
  if (!invite) {
    return NextResponse.json({ error: "邀请记录不存在" }, { status: 404 });
  }
  if (invite.usedAt) {
    return NextResponse.json({ error: "该邀请已被激活使用，无需重发" }, { status: 409 });
  }

  const email = invite.email.trim().toLowerCase();
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingUser || invite.member?.userId) {
    await prisma.inviteToken.delete({ where: { id: invite.id } }).catch(() => {});
    return NextResponse.json(
      { error: "该成员已完成注册，无需重发邀请（已自动清理旧邀请记录）" },
      { status: 409 }
    );
  }

  const now = new Date();
  const elapsedMs = now.getTime() - invite.lastSentAt.getTime();
  if (invite.expiresAt > now && elapsedMs < RESEND_COOLDOWN_MS) {
    const retryAfterSec = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000));
    return NextResponse.json(
      {
        error: `刚刚已发送过，请 ${retryAfterSec} 秒后再重发（原链接依然有效）。`,
        retryAfterSec,
      },
      { status: 429 }
    );
  }

  const expiresDays = 7;
  const nextExpiresAt = new Date(now.getTime() + expiresDays * 24 * 60 * 60 * 1000);
  const nextToken =
    invite.expiresAt > now ? invite.token : crypto.randomBytes(24).toString("hex");

  const updated = await prisma.inviteToken.update({
    where: { id: invite.id },
    data: {
      token: nextToken,
      expiresAt: nextExpiresAt,
      lastSentAt: now,
      sentCount: { increment: 1 },
    },
    include: { member: { select: { name: true } } },
  });

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const inviteUrl = `${baseUrl}/invite/${updated.token}`;

  const mailResult = await sendInviteEmail({
    to: email,
    inviteeName: updated.member?.name || null,
    inviteUrl,
    expiresDays,
  });

  return NextResponse.json({
    item: {
      id: updated.id,
      email: updated.email,
      role: updated.role,
      memberId: updated.memberId,
      memberName: updated.member?.name ?? null,
      inviteUrl,
      expiresAt: updated.expiresAt.toISOString(),
      lastSentAt: updated.lastSentAt.toISOString(),
      sentCount: updated.sentCount,
      createdAt: updated.createdAt.toISOString(),
    },
    reusedToken: invite.expiresAt > now,
    mailSent: mailResult.sent,
    mailSkipped: Boolean(mailResult.skipped),
    mailError: mailResult.error || null,
  });
}
