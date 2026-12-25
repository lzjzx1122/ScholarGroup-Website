import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { deleteUploadedFileIfExists } from "@/lib/uploads";
import { parseGradeYearFromText } from "@/lib/member-sort";
import { matchLabMembers } from "@/lib/bibtex";
import {
  isSafeExternalUrlOrEmpty,
  isSafeLocalUploadPathOrEmpty,
} from "@/lib/url-safety";

const SafeExternalUrlSchema = z
  .string()
  .refine((v) => isSafeExternalUrlOrEmpty(v), "链接必须以 http:// 或 https:// 开头")
  .optional()
  .nullable();

const SafeAvatarPathSchema = z
  .string()
  .refine(
    (v) => isSafeLocalUploadPathOrEmpty(v, ["avatars"]),
    "头像路径无效，请通过本站上传功能上传图片"
  )
  .optional()
  .nullable();

const OptionalYearSchema = z
  .preprocess((v) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : v;
  }, z.number().int().min(1950).max(2100).nullable())
  .optional();

const AdminMemberUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  englishName: z.string().optional().nullable(),
  category: z.enum(["FACULTY", "PHD", "MASTER", "UNDERGRAD", "ALUMNI", "VISITING"]).optional(),
  title: z.string().optional().nullable(),
  affiliation: z.string().optional().nullable(),
  enrollYear: OptionalYearSchema,
  graduationYear: OptionalYearSchema,
  destination: z.string().optional().nullable(),
  researchAreas: z.array(z.string()).optional(),
  email: z.string().optional().nullable(),
  homepage: SafeExternalUrlSchema,
  googleScholar: SafeExternalUrlSchema,
  github: SafeExternalUrlSchema,
  orcid: z.string().optional().nullable(),
  avatarUrl: SafeAvatarPathSchema,
  avatarCutoutUrl: SafeAvatarPathSchema,
  showInHero: z.boolean().optional(),
  bio: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().optional(),
  isVisible: z.boolean().optional(),
  profileCompleted: z.boolean().optional(),
  completeProfile: z.boolean().optional(),
  accountRole: z.enum(["ADMIN", "MEMBER"]).optional(),
});

const SelfProfileUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  englishName: z.string().optional().nullable(),
  category: z.enum(["FACULTY", "PHD", "MASTER", "UNDERGRAD", "ALUMNI", "VISITING"]).optional(),
  title: z.string().optional().nullable(),
  affiliation: z.string().optional().nullable(),
  enrollYear: OptionalYearSchema,
  graduationYear: OptionalYearSchema,
  destination: z.string().optional().nullable(),
  researchAreas: z.array(z.string()).optional(),
  email: z.string().optional().nullable(),
  homepage: SafeExternalUrlSchema,
  googleScholar: SafeExternalUrlSchema,
  github: SafeExternalUrlSchema,
  orcid: z.string().optional().nullable(),
  avatarUrl: SafeAvatarPathSchema,
  avatarCutoutUrl: SafeAvatarPathSchema,
  showInHero: z.boolean().optional(),
  bio: z.string().optional().nullable(),
  completeProfile: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.member.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "成员不存在" }, { status: 404 });
  }

  const admin = actor.role === "ADMIN";
  if (!admin && existing.userId !== actor.id) {
    return NextResponse.json({ error: "您只能修改自己的个人主页资料" }, { status: 403 });
  }

  const body = await req.json();
  let accountRole: "ADMIN" | "MEMBER" | undefined;
  let completeProfile = false;
  let memberUpdateData: Record<string, unknown>;

  if (admin) {
    const parsed = AdminMemberUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "参数校验失败" },
        { status: 400 }
      );
    }
    const { accountRole: nextRole, completeProfile: cp, ...rest } = parsed.data;
    accountRole = nextRole;
    completeProfile = Boolean(cp);
    memberUpdateData = rest;
  } else {
    const parsed = SelfProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "参数校验失败" },
        { status: 400 }
      );
    }
    const { completeProfile: cp, ...rest } = parsed.data;
    if (rest.category === "FACULTY" && existing.category !== "FACULTY") {
      return NextResponse.json(
        { error: "仅管理员可将成员身份分组设为「指导教师」" },
        { status: 403 }
      );
    }
    completeProfile = Boolean(cp) || !existing.profileCompleted;
    memberUpdateData = rest;
  }

  // Enforce mandatory profile fields when saving via personal profile page / onboarding
  if (completeProfile) {
    const nextName = String(memberUpdateData.name ?? existing.name ?? "").trim();
    const nextEnglishName = String(
      memberUpdateData.englishName !== undefined
        ? memberUpdateData.englishName ?? ""
        : existing.englishName ?? ""
    ).trim();
    const nextCategory = (memberUpdateData.category ?? existing.category) as typeof existing.category;
    const nextTitle = String(
      memberUpdateData.title !== undefined ? memberUpdateData.title ?? "" : existing.title ?? ""
    ).trim();
    const nextAvatarUrl = String(
      memberUpdateData.avatarUrl !== undefined
        ? memberUpdateData.avatarUrl ?? ""
        : existing.avatarUrl ?? ""
    ).trim();
    const nextResearchAreas = (
      memberUpdateData.researchAreas !== undefined
        ? (memberUpdateData.researchAreas as string[])
        : existing.researchAreas
    )
      .map((s) => s.trim())
      .filter(Boolean);

    let nextEnrollYear =
      memberUpdateData.enrollYear !== undefined
        ? (memberUpdateData.enrollYear as number | null)
        : existing.enrollYear;
    if (nextCategory !== "FACULTY" && !nextEnrollYear) {
      nextEnrollYear = parseGradeYearFromText(nextTitle);
    }

    if (!nextName) {
      return NextResponse.json({ error: "请填写中文姓名" }, { status: 400 });
    }
    if (!nextEnglishName) {
      return NextResponse.json({ error: "请填写英文名 / 拼音" }, { status: 400 });
    }
    if (!nextAvatarUrl) {
      return NextResponse.json({ error: "请先上传个人头像" }, { status: 400 });
    }
    if (!nextTitle) {
      return NextResponse.json({ error: "请填写头衔 / 职称" }, { status: 400 });
    }
    if (nextCategory !== "FACULTY" && !nextEnrollYear) {
      return NextResponse.json({ error: "非指导教师身份必须填写年级（如 2026）" }, { status: 400 });
    }
    if (nextResearchAreas.length === 0) {
      return NextResponse.json({ error: "请至少填写一项研究方向" }, { status: 400 });
    }

    memberUpdateData = {
      ...memberUpdateData,
      name: nextName,
      englishName: nextEnglishName,
      category: nextCategory,
      title: nextTitle,
      enrollYear: nextCategory === "FACULTY" ? null : nextEnrollYear,
      researchAreas: nextResearchAreas,
      avatarUrl: nextAvatarUrl,
      profileCompleted: true,
      isVisible: true,
    };
  }

  if (accountRole !== undefined) {
    if (!existing.userId) {
      return NextResponse.json(
        { error: "该成员尚未开通登录账号，无法修改管理员权限" },
        { status: 400 }
      );
    }
    if (existing.userId === actor.id && accountRole !== "ADMIN") {
      return NextResponse.json(
        { error: "不能取消当前登录账号自身的管理员权限" },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (existing.userId) {
      const userUpdates: Record<string, unknown> = {};
      if (accountRole !== undefined) userUpdates.role = accountRole;
      if (typeof memberUpdateData.name === "string" && memberUpdateData.name.trim()) {
        userUpdates.name = memberUpdateData.name.trim();
      }
      if (Object.keys(userUpdates).length > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: userUpdates,
        });
      }
    }
    return tx.member.update({
      where: { id },
      data: memberUpdateData,
    });
  });

  let autoLinkedCount = 0;
  if (completeProfile) {
    const publishedPubs = await prisma.publication.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, authorsText: true },
    });
    const toLink: Array<{ publicationId: string; memberId: string; authorOrder: number }> = [];
    for (const pub of publishedPubs) {
      const matched = matchLabMembers(pub.authorsText, [
        { id: updated.id, name: updated.name, englishName: updated.englishName },
      ]);
      if (matched.length > 0) {
        toLink.push({
          publicationId: pub.id,
          memberId: updated.id,
          authorOrder: matched[0].authorOrder,
        });
      }
    }
    if (toLink.length > 0) {
      const createdLinks = await prisma.publicationAuthor.createMany({
        data: toLink,
        skipDuplicates: true,
      });
      autoLinkedCount = createdLinks.count;
      if (autoLinkedCount > 0) {
        revalidatePath("/publications");
      }
    }
  }

  revalidatePath("/");
  revalidatePath("/members");
  revalidatePath(`/members/${existing.slug}`);
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/profile");
  revalidatePath("/admin/publications");
  return NextResponse.json({ item: updated, autoLinkedCount });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可删除成员" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.member.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "成员不存在" }, { status: 404 });
  }
  if (existing.userId && existing.userId === actor.id) {
    return NextResponse.json(
      { error: "无法删除当前正在登录的管理员本人，请先切换其他管理员账号操作" },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.inviteToken.deleteMany({
      where: {
        OR: [
          { memberId: id },
          ...(existing.email ? [{ email: existing.email }] : []),
        ],
      },
    });
    await tx.member.delete({ where: { id } });
    if (existing.userId) {
      // Cascades to Session & Account, revoking login and freeing the email
      await tx.user.delete({ where: { id: existing.userId } });
    }
  });

  await Promise.all([
    deleteUploadedFileIfExists(existing.avatarUrl),
    deleteUploadedFileIfExists(existing.avatarCutoutUrl),
  ]);

  revalidatePath("/");
  revalidatePath("/members");
  revalidatePath(`/members/${existing.slug}`);
  return NextResponse.json({ ok: true });
}
