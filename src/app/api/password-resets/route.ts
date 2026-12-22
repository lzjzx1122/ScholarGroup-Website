import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { sendPasswordResetEmail } from "@/lib/mailer";

const CreateResetSchema = z.object({
  memberId: z.string().optional(),
  userId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可生成重置密码链接" }, { status: 403 });
  }

  const parsed = CreateResetSchema.safeParse(await req.json());
  if (!parsed.success || (!parsed.data.memberId && !parsed.data.userId)) {
    return NextResponse.json({ error: "请指定要重置密码的成员账号" }, { status: 400 });
  }

  let targetUserId = parsed.data.userId || null;
  if (!targetUserId && parsed.data.memberId) {
    const member = await prisma.member.findUnique({
      where: { id: parsed.data.memberId },
      select: { id: true, userId: true },
    });
    if (!member) {
      return NextResponse.json({ error: "成员不存在" }, { status: 404 });
    }
    if (!member.userId) {
      return NextResponse.json({ error: "该成员尚未开通登录账号，请先发送邀请链接" }, { status: 400 });
    }
    targetUserId = member.userId;
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId! },
    select: { id: true, name: true, email: true, isActive: true },
  });
  if (!targetUser) {
    return NextResponse.json({ error: "目标账号不存在" }, { status: 404 });
  }

  if (targetUser.id === actor.id) {
    return NextResponse.json(
      { error: "不能为当前登录账号生成重置链接，请直接前往「我的个人主页」修改登录密码" },
      { status: 400 }
    );
  }

  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    // Invalidate all previous unused reset links for this user
    await tx.passwordResetToken.deleteMany({
      where: { userId: targetUser.id, usedAt: null },
    });
    await tx.passwordResetToken.create({
      data: {
        token,
        userId: targetUser.id,
        createdById: actor.id,
        expiresAt,
      },
    });
  });

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const resetUrl = `${baseUrl}/reset-password/${token}`;

  const mailResult = await sendPasswordResetEmail({
    to: targetUser.email,
    userName: targetUser.name,
    resetUrl,
  });

  return NextResponse.json(
    {
      resetUrl,
      expiresAt: expiresAt.toISOString(),
      email: targetUser.email,
      userName: targetUser.name,
      mailSent: mailResult.sent,
      mailSkipped: Boolean(mailResult.skipped),
      mailError: mailResult.error || null,
    },
    { status: 201 }
  );
}
