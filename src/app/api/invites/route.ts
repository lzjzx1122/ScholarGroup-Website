import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { sendInviteEmail } from "@/lib/mailer";

const RESEND_COOLDOWN_MS = 60 * 1000;

const InviteCreateSchema = z.object({
  email: z.string().email("请输入有效的邮箱地址"),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
  memberId: z.string().optional().nullable(),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
});

export async function GET(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可查看邀请记录" }, { status: 403 });
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const [unusedInvites, users] = await Promise.all([
    prisma.inviteToken.findMany({
      where: { usedAt: null },
      include: { member: { select: { id: true, name: true } } },
      orderBy: [{ lastSentAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.user.findMany({ select: { email: true } }),
  ]);

  const registeredEmails = new Set(users.map((u) => u.email.trim().toLowerCase()));
  const items = unusedInvites
    .filter((inv) => !registeredEmails.has(inv.email.trim().toLowerCase()))
    .map((inv) => ({
      id: inv.id,
      email: inv.email,
      role: inv.role,
      memberId: inv.memberId,
      memberName: inv.member?.name ?? null,
      inviteUrl: `${baseUrl}/invite/${inv.token}`,
      expiresAt: inv.expiresAt.toISOString(),
      lastSentAt: inv.lastSentAt.toISOString(),
      sentCount: inv.sentCount,
      createdAt: inv.createdAt.toISOString(),
    }));

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可生成邀请链接" }, { status: 403 });
  }

  const parsed = InviteCreateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数无效" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { role, memberId, expiresInDays } = parsed.data;
  const now = new Date();

  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingUser) {
    return NextResponse.json(
      { error: "该邮箱已注册登录账号，无需重复发送邀请。" },
      { status: 409 }
    );
  }

  let resolvedMemberId: string | null = memberId || null;
  let memberName: string | null = null;

  if (resolvedMemberId) {
    const member = await prisma.member.findUnique({ where: { id: resolvedMemberId } });
    if (!member) {
      return NextResponse.json({ error: "关联成员不存在" }, { status: 404 });
    }
    if (member.userId) {
      return NextResponse.json({ error: "该成员已绑定登录账号，无需重复邀请" }, { status: 409 });
    }
    memberName = member.name;
  } else {
    const unlinked = await prisma.member.findFirst({
      where: { userId: null, email: { equals: email, mode: "insensitive" } },
      select: { id: true, name: true },
    });
    if (unlinked) {
      resolvedMemberId = unlinked.id;
      memberName = unlinked.name;
    }
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000);

  // Check if there is an existing unused invite for this email or member
  const existingUnused = await prisma.inviteToken.findFirst({
    where: {
      usedAt: null,
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        ...(resolvedMemberId ? [{ memberId: resolvedMemberId }] : []),
      ],
    },
    orderBy: [{ lastSentAt: "desc" }, { createdAt: "desc" }],
  });

  if (existingUnused && existingUnused.expiresAt > now) {
    const elapsedMs = now.getTime() - existingUnused.lastSentAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const retryAfterSec = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000));
      return NextResponse.json(
        {
          error: `刚刚已向该邮箱发送过邀请，请 ${retryAfterSec} 秒后再重发（原链接依然有效）。`,
          inviteUrl: `${baseUrl}/invite/${existingUnused.token}`,
          retryAfterSec,
        },
        { status: 429 }
      );
    }

    // Reuse unexpired token & extend validity so both old and new emails remain valid
    const invite = await prisma.inviteToken.update({
      where: { id: existingUnused.id },
      data: {
        email,
        role,
        memberId: resolvedMemberId ?? existingUnused.memberId,
        expiresAt,
        lastSentAt: now,
        sentCount: { increment: 1 },
      },
    });
    await prisma.inviteToken.deleteMany({
      where: {
        usedAt: null,
        id: { not: invite.id },
        OR: [
          { email: { equals: email, mode: "insensitive" } },
          ...(resolvedMemberId ? [{ memberId: resolvedMemberId }] : []),
        ],
      },
    });

    const inviteUrl = `${baseUrl}/invite/${invite.token}`;
    const mailResult = await sendInviteEmail({
      to: email,
      inviteeName: memberName,
      inviteUrl,
      expiresDays: expiresInDays,
    });

    return NextResponse.json(
      {
        invite,
        inviteUrl,
        resent: true,
        mailSent: mailResult.sent,
        mailSkipped: Boolean(mailResult.skipped),
        mailError: mailResult.error || null,
      },
      { status: 200 }
    );
  }

  // No unexpired unused invite -> clean expired duplicates & create a fresh token
  await prisma.inviteToken.deleteMany({
    where: {
      usedAt: null,
      OR: [
        { email: { equals: email, mode: "insensitive" } },
        ...(resolvedMemberId ? [{ memberId: resolvedMemberId }] : []),
      ],
    },
  });

  const token = crypto.randomBytes(24).toString("hex");
  const invite = await prisma.inviteToken.create({
    data: {
      token,
      email,
      role,
      memberId: resolvedMemberId,
      expiresAt,
      lastSentAt: now,
      sentCount: 1,
      createdById: actor.id,
    },
  });

  const inviteUrl = `${baseUrl}/invite/${token}`;
  const mailResult = await sendInviteEmail({
    to: email,
    inviteeName: memberName,
    inviteUrl,
    expiresDays: expiresInDays,
  });

  return NextResponse.json(
    {
      invite,
      inviteUrl,
      resent: false,
      mailSent: mailResult.sent,
      mailSkipped: Boolean(mailResult.skipped),
      mailError: mailResult.error || null,
    },
    { status: 201 }
  );
}
