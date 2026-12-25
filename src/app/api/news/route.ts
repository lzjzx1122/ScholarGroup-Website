import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getCurrentActor,
  needsProfileOnboarding,
  resolveWritableStatus,
} from "@/lib/permissions";
import { makeSlug } from "@/lib/slug";
import { sanitizeNewsHtml } from "@/lib/sanitize";
import { isSafeImageUrlOrEmpty } from "@/lib/url-safety";

const NewsCreateSchema = z.object({
  title: z.string().min(2, "新闻标题不能为空"),
  summary: z.string().optional().nullable(),
  coverUrl: z
    .string()
    .refine((v) => isSafeImageUrlOrEmpty(v), "封面图片地址无效")
    .optional()
    .nullable(),
  contentJson: z.any().optional().nullable(),
  contentHtml: z.string().default(""),
  category: z.enum(["NEWS", "AWARD", "RECRUITMENT", "EVENT"]).default("NEWS"),
  isPinned: z.boolean().default(false),
  publishedAt: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "PUBLISHED", "REJECTED"]).optional(),
});

function parseNewsDate(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T12:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function GET(req: NextRequest) {
  const scope = req.nextUrl.searchParams.get("scope");
  let where: Record<string, unknown> = { status: "PUBLISHED" };

  if (scope === "admin") {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    where =
      actor.role === "ADMIN"
        ? {}
        : { OR: [{ submittedById: actor.id }, { status: "PUBLISHED" }] };
  }

  const items = await prisma.news.findMany({
    where,
    include: { submittedBy: { select: { id: true, name: true, email: true } } },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (needsProfileOnboarding(actor)) {
    return NextResponse.json(
      { error: "请先在「我的个人主页」完善必填个人资料后再发布动态。" },
      { status: 403 }
    );
  }

  const parsed = NewsCreateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数校验失败" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const finalStatus = resolveWritableStatus(actor, data.status);
  const customDate = parseNewsDate(data.publishedAt);
  if (data.publishedAt && data.publishedAt.trim() && !customDate) {
    return NextResponse.json({ error: "发布日期格式无效，请使用 YYYY-MM-DD 格式" }, { status: 400 });
  }

  const created = await prisma.news.create({
    data: {
      slug: makeSlug(data.title, "news"),
      title: data.title,
      summary: data.summary || null,
      coverUrl: data.coverUrl || null,
      contentJson: data.contentJson ?? undefined,
      contentHtml: sanitizeNewsHtml(data.contentHtml),
      category: data.category,
      isPinned: actor.role === "ADMIN" ? data.isPinned : false,
      status: finalStatus,
      submittedById: actor.id,
      reviewedById: finalStatus === "PUBLISHED" ? actor.id : null,
      reviewedAt: finalStatus === "PUBLISHED" ? new Date() : null,
      publishedAt: customDate ?? (finalStatus === "PUBLISHED" ? new Date() : null),
    },
  });

  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath("/admin/reviews");
  return NextResponse.json({ item: created }, { status: 201 });
}
