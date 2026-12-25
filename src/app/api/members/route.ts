import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { makeSlug } from "@/lib/slug";
import { parseGradeYearFromText } from "@/lib/member-sort";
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

const MemberCreateSchema = z.object({
  name: z.string().min(1, "姓名不能为空"),
  englishName: z.string().optional().nullable(),
  category: z
    .enum(["FACULTY", "PHD", "MASTER", "UNDERGRAD", "ALUMNI", "VISITING"])
    .default("MASTER"),
  title: z.string().optional().nullable(),
  affiliation: z.string().optional().nullable(),
  enrollYear: OptionalYearSchema,
  graduationYear: OptionalYearSchema,
  destination: z.string().optional().nullable(),
  researchAreas: z.array(z.string()).default([]),
  email: z.string().email().optional().nullable().or(z.literal("")),
  homepage: SafeExternalUrlSchema,
  googleScholar: SafeExternalUrlSchema,
  github: SafeExternalUrlSchema,
  orcid: z.string().optional().nullable(),
  avatarUrl: SafeAvatarPathSchema,
  avatarCutoutUrl: SafeAvatarPathSchema,
  showInHero: z.boolean().default(true),
  bio: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().optional(),
  // Optional: directly provision a login account for the member
  createAccount: z.boolean().default(false),
  accountPassword: z.string().min(8).optional(),
  accountRole: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

export async function GET() {
  const actor = await getCurrentActor();
  const admin = isAdmin(actor);

  const items = await prisma.member.findMany({
    where: admin ? {} : { isVisible: true },
    include: {
      ...(admin
        ? { user: { select: { id: true, email: true, role: true, isActive: true } } }
        : {}),
      _count: { select: { publications: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { enrollYear: "desc" }, { name: "asc" }],
  });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可添加成员" }, { status: 403 });
  }

  const parsed = MemberCreateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数校验失败" },
      { status: 400 }
    );
  }

  const { createAccount, accountPassword, accountRole, ...memberData } = parsed.data;
  const email = memberData.email ? memberData.email.trim().toLowerCase() : null;
  let linkedUserId: string | null = null;

  if (createAccount) {
    if (!email || !accountPassword) {
      return NextResponse.json(
        { error: "直接开通登录账号时，必须填写邮箱和至少 8 位初始密码" },
        { status: 400 }
      );
    }
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "该邮箱已存在登录账号" }, { status: 409 });
    }
    const created = await auth.api.signUpEmail({
      body: { email, password: accountPassword, name: memberData.name },
    });
    linkedUserId = created.user.id;
    await prisma.user.update({
      where: { id: linkedUserId },
      data: { role: accountRole, emailVerified: true },
    });
  }

  const slugBase = memberData.englishName || memberData.name;
  const resolvedEnrollYear =
    memberData.enrollYear ??
    (memberData.category !== "FACULTY" ? parseGradeYearFromText(memberData.title) : null);

  let resolvedSortOrder = memberData.sortOrder;
  if (resolvedSortOrder === undefined) {
    const agg = await prisma.member.aggregate({
      where: { category: memberData.category },
      _max: { sortOrder: true },
    });
    resolvedSortOrder = (agg._max.sortOrder ?? 0) + 10;
  }

  let member;
  try {
    member = await prisma.member.create({
      data: {
        slug: makeSlug(slugBase, "member"),
        name: memberData.name,
        englishName: memberData.englishName || null,
        category: memberData.category,
        title: memberData.title || null,
        affiliation: memberData.affiliation?.trim() || null,
        enrollYear: resolvedEnrollYear,
        graduationYear: memberData.graduationYear ?? null,
        destination: memberData.destination || null,
        researchAreas: memberData.researchAreas,
        email,
        homepage: memberData.homepage || null,
        googleScholar: memberData.googleScholar || null,
        github: memberData.github || null,
        orcid: memberData.orcid || null,
        avatarUrl: memberData.avatarUrl || null,
        avatarCutoutUrl: memberData.avatarCutoutUrl || null,
        showInHero: memberData.showInHero,
        bio: memberData.bio || null,
        sortOrder: resolvedSortOrder,
        userId: linkedUserId,
      },
    });
  } catch (err) {
    if (linkedUserId) {
      await prisma.user.delete({ where: { id: linkedUserId } }).catch(() => {});
    }
    throw err;
  }

  revalidatePath("/");
  revalidatePath("/members");
  return NextResponse.json({ item: member }, { status: 201 });
}
