import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { sendInviteEmail } from "@/lib/mailer";

const InviteCreateSchema = z.object({
  email: z.string().email("请输入有效的邮箱地址"),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
  memberId: z.string().optional().nullable(),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
});

export async function GET() {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可查看邀请记录" }, { status: 403 });
  }

  const items = await prisma.inviteToken.findMany({
    include: { member: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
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

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return NextResponse.json({ error: "该邮箱已存在账号" }, { status: 409 });
  }

  if (memberId) {
    const member = await prisma.member.findUnique({ where: { id: memberId } });
    if (!member) {
      return NextResponse.json({ error: "关联成员不存在" }, { status: 404 });
    }
    if (member.userId) {
      return NextResponse.json({ error: "该成员已绑定登录账号，无需重复邀请" }, { status: 409 });
    }
  }

  // Clean up previous unused invites for the same email or member
  await prisma.inviteToken.deleteMany({
    where: {
      usedAt: null,
      OR: [{ email }, ...(memberId ? [{ memberId }] : [])],
    },
  });

  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

  const invite = await prisma.inviteToken.create({
    data: {
      token,
      email,
      role,
      memberId: memberId || null,
      expiresAt,
      createdById: actor.id,
    },
  });

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const inviteUrl = `${baseUrl}/invite/${token}`;

  const memberRow = memberId
    ? await prisma.member.findUnique({ where: { id: memberId }, select: { name: true } })
    : null;
  const mailResult = await sendInviteEmail({
    to: email,
    inviteeName: memberRow?.name || null,
    inviteUrl,
    expiresDays: expiresInDays,
  });

  return NextResponse.json(
    {
      invite,
      inviteUrl,
      mailSent: mailResult.sent,
      mailSkipped: Boolean(mailResult.skipped),
      mailError: mailResult.error || null,
    },
    { status: 201 }
  );
}
