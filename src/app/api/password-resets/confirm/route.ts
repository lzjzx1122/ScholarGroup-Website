import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashCredentialPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const ConfirmResetSchema = z.object({
  token: z.string().min(10, "重置链接无效"),
  password: z.string().min(8, "新密码至少需要 8 位"),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`pwd-reset:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `请求过于频繁，请 ${rl.retryAfterSec} 秒后再试。` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const parsed = ConfirmResetSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数无效" },
      { status: 400 }
    );
  }

  const { token, password } = parsed.data;
  const now = new Date();

  const record = await prisma.passwordResetToken.findUnique({
    where: { token },
    include: {
      user: { select: { id: true, email: true, isActive: true } },
    },
  });

  if (!record || record.usedAt || record.expiresAt <= now || !record.user.isActive) {
    return NextResponse.json(
      { error: "重置密码链接无效、已使用或已过期，请联系研究组管理员重新生成。" },
      { status: 400 }
    );
  }

  const hashedPassword = await hashCredentialPassword(password);

  try {
    await prisma.$transaction(async (tx) => {
      // Atomic single-use claim to prevent concurrent replay
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (claimed.count === 0) {
        throw new Error("TOKEN_ALREADY_USED");
      }

      const existingAccount = await tx.account.findFirst({
        where: { userId: record.userId, providerId: "credential" },
        select: { id: true },
      });

      if (existingAccount) {
        await tx.account.update({
          where: { id: existingAccount.id },
          data: { password: hashedPassword },
        });
      } else {
        await tx.account.create({
          data: {
            id: crypto.randomUUID(),
            accountId: record.userId,
            providerId: "credential",
            userId: record.userId,
            password: hashedPassword,
          },
        });
      }

      // Immediately revoke ALL existing login sessions for this user
      await tx.session.deleteMany({
        where: { userId: record.userId },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "TOKEN_ALREADY_USED") {
      return NextResponse.json(
        { error: "该重置密码链接已被使用或已过期，请联系管理员重新生成。" },
        { status: 400 }
      );
    }
    throw err;
  }

  return NextResponse.json({ ok: true, email: record.user.email });
}
