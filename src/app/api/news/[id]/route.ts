import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  canEditSubmission,
  getCurrentActor,
  resolveWritableStatus,
} from "@/lib/permissions";
import { sanitizeNewsHtml } from "@/lib/sanitize";
import { isSafeImageUrlOrEmpty } from "@/lib/url-safety";

const NewsUpdateSchema = z.object({
  title: z.string().min(2).optional(),
  summary: z.string().optional().nullable(),
  coverUrl: z
    .string()
    .refine((v) => isSafeImageUrlOrEmpty(v), "封面图片地址无效")
    .optional()
    .nullable(),
  contentJson: z.any().optional().nullable(),
  contentHtml: z.string().optional(),
  category: z.enum(["NEWS", "AWARD", "RECRUITMENT", "EVENT"]).optional(),
  isPinned: z.boolean().optional(),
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

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await context.params;
  const existing = await prisma.news.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "新闻不存在" }, { status: 404 });
  }
  if (!canEditSubmission(actor, existing)) {
    return NextResponse.json({ error: "无权编辑该新闻" }, { status: 403 });
  }

  const parsed = NewsUpdateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "参数校验失败" }, { status: 400 });
  }

  const { status, isPinned, contentHtml, publishedAt, ...rest } = parsed.data;
  const nextStatus = status ? resolveWritableStatus(actor, status) : existing.status;
  const isReviewDecisionTransition =
    actor.role === "ADMIN" &&
    nextStatus !== existing.status &&
    (nextStatus === "PUBLISHED" || nextStatus === "REJECTED");

  let nextPublishedAt = existing.publishedAt;
  if (publishedAt !== undefined) {
    if (publishedAt && publishedAt.trim()) {
      const parsedDate = parseNewsDate(publishedAt);
      if (!parsedDate) {
        return NextResponse.json(
          { error: "发布日期格式无效，请使用 YYYY-MM-DD 格式" },
          { status: 400 }
        );
      }
      nextPublishedAt = parsedDate;
    } else {
      nextPublishedAt = nextStatus === "PUBLISHED" ? new Date() : null;
    }
  } else if (nextStatus === "PUBLISHED") {
    nextPublishedAt = existing.publishedAt ?? new Date();
  }

  const updated = await prisma.news.update({
    where: { id },
    data: {
      ...rest,
      ...(contentHtml !== undefined ? { contentHtml: sanitizeNewsHtml(contentHtml) } : {}),
      status: nextStatus,
      isPinned: actor.role === "ADMIN" && isPinned !== undefined ? isPinned : existing.isPinned,
      publishedAt: nextPublishedAt,
      reviewedById: isReviewDecisionTransition ? actor.id : existing.reviewedById,
      reviewedAt: isReviewDecisionTransition ? new Date() : existing.reviewedAt,
    },
  });

  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath(`/news/${existing.slug}`);
  revalidatePath("/admin/reviews");
  revalidatePath("/admin/news");
  return NextResponse.json({ item: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const { id } = await context.params;
  const existing = await prisma.news.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "新闻不存在" }, { status: 404 });
  }
  if (!canEditSubmission(actor, existing)) {
    return NextResponse.json({ error: "无权删除该新闻" }, { status: 403 });
  }

  await prisma.news.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/news");
  return NextResponse.json({ ok: true });
}
