import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { makeSlug } from "@/lib/slug";

const AcceptInviteSchema = z.object({
  token: z.string().min(10),
  name: z.string().min(1, "请输入姓名"),
  password: z.string().min(8, "密码至少需要 8 位"),
});

export async function POST(req: NextRequest) {
  const parsed = AcceptInviteSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数无效" },
      { status: 400 }
    );
  }

  const { token, name, password } = parsed.data;
  const invite = await prisma.inviteToken.findUnique({ where: { token } });

  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "邀请链接无效或已过期" }, { status: 400 });
  }

  const email = invite.email.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email } });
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
    body: { email, password, name },
  });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: created.user.id },
        data: { role: invite.role, emailVerified: true },
      });

      if (invite.memberId) {
        const exists = await tx.member.findUnique({ where: { id: invite.memberId } });
        if (exists && !exists.userId) {
          await tx.member.update({
            where: { id: invite.memberId },
            data: { userId: created.user.id },
          });
        }
      } else {
        // Batch email invite: auto-create hidden draft member locked to onboarding until required fields are saved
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

      await tx.inviteToken.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });
    });
  } catch (err) {
    await prisma.user.delete({ where: { id: created.user.id } }).catch(() => {});
    throw err;
  }

  revalidatePath("/members");
  return NextResponse.json({ ok: true, email });
}
