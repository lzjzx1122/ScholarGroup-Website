import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { makeSlug } from "@/lib/slug";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const AcceptInviteSchema = z.object({
  token: z.string().min(10),
  name: z.string().min(1, "请输入姓名"),
  password: z.string().min(8, "密码至少需要 8 位"),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`invite-accept:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `请求过于频繁，请 ${rl.retryAfterSec} 秒后再试。` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const parsed = AcceptInviteSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数无效" },
      { status: 400 }
    );
  }

  const { token, name, password } = parsed.data;
  const now = new Date();
  const invite = await prisma.inviteToken.findUnique({ where: { token } });

  if (!invite || invite.usedAt || invite.expiresAt <= now) {
    return NextResponse.json({ error: "邀请链接无效或已过期" }, { status: 400 });
  }

  const email = invite.email.trim().toLowerCase();
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingUser) {
    return NextResponse.json({ error: "该邮箱已被注册" }, { status: 409 });
  }

  if (invite.memberId) {
    const member = await prisma.member.findUnique({ where: { id: invite.memberId } });
    if (member?.userId) {
      return NextResponse.json({ error: "该成员档案已绑定账号" }, { status: 409 });
    }
  }

  const created = await auth.api.signUpEmail({
    body: { email, password, name: name.trim() },
  });

  try {
    await prisma.$transaction(async (tx) => {
      // Atomic single-use claim to prevent concurrent replay
      const claimed = await tx.inviteToken.updateMany({
        where: {
          id: invite.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (claimed.count === 0) {
        throw new Error("INVITE_ALREADY_USED");
      }

      await tx.user.update({
        where: { id: created.user.id },
        data: { role: invite.role, emailVerified: true },
      });

      let linkedMemberId = invite.memberId;
      if (linkedMemberId) {
        const exists = await tx.member.findUnique({ where: { id: linkedMemberId } });
        if (exists && !exists.userId) {
          await tx.member.update({
            where: { id: linkedMemberId },
            data: { userId: created.user.id },
          });
        } else {
          linkedMemberId = null;
        }
      }

      if (!linkedMemberId) {
        // Also check if an unlinked member with the same email already exists
        const unlinkedByEmail = await tx.member.findFirst({
          where: {
            userId: null,
            email: { equals: email, mode: "insensitive" },
          },
          select: { id: true },
        });
        if (unlinkedByEmail) {
          await tx.member.update({
            where: { id: unlinkedByEmail.id },
            data: { userId: created.user.id },
          });
        } else {
          // Auto-create hidden draft member locked to onboarding until required fields are saved
          await tx.member.create({
            data: {
              slug: makeSlug(name || email.split("@")[0] || "member", "member"),
              name: name.trim(),
              email,
              category: "MASTER",
              isVisible: false,
              profileCompleted: false,
              showInHero: true,
              sortOrder: 100,
              userId: created.user.id,
            },
          });
        }
      }
    });
  } catch (err) {
    await prisma.user.delete({ where: { id: created.user.id } }).catch(() => {});
    if (err instanceof Error && err.message === "INVITE_ALREADY_USED") {
      return NextResponse.json({ error: "该邀请链接已被使用或已过期" }, { status: 400 });
    }
    throw err;
  }

  revalidatePath("/members");
  revalidatePath("/admin/members");
  return NextResponse.json({ ok: true, email });
}
