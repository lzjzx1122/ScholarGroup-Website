import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { deleteUploadedFileIfExists } from "@/lib/uploads";
import { normalizeFundingGrantsList } from "@/lib/funding";
import {
  canEditSubmission,
  getCurrentActor,
  resolveWritableStatus,
} from "@/lib/permissions";
import {
  isSafeExternalUrlOrEmpty,
  isSafeLocalUploadPathOrEmpty,
} from "@/lib/url-safety";

const SafeExternalUrlSchema = z
  .string()
  .refine((v) => isSafeExternalUrlOrEmpty(v), "链接必须以 http:// 或 https:// 开头")
  .optional()
  .nullable();

const SafePaperPathSchema = z
  .string()
  .refine(
    (v) => isSafeLocalUploadPathOrEmpty(v, ["papers"]),
    "PDF 路径无效，请通过本站上传功能上传"
  )
  .optional()
  .nullable();

const PublicationUpdateSchema = z.object({
  title: z.string().min(2).optional(),
  authorsText: z.string().min(1).optional(),
  authorsWithAffiliation: z.string().optional().nullable(),
  venue: z.string().min(1).optional(),
  venueShort: z.string().optional().nullable(),
  venueType: z.enum(["CONFERENCE", "JOURNAL", "PREPRINT", "THESIS", "BOOK"]).optional(),
  year: z.coerce.number().int().min(1980).max(2100).optional(),
  publishedDate: z.string().optional().nullable(),
  conferenceDate: z.string().optional().nullable(),
  conferenceLocation: z.string().optional().nullable(),
  conferenceCountry: z.string().optional().nullable(),
  volume: z.string().optional().nullable(),
  issue: z.string().optional().nullable(),
  pages: z.string().optional().nullable(),
  ccfRank: z.enum(["A", "B", "C", "NONE"]).optional(),
  tags: z.array(z.string()).optional(),
  abstract: z.string().optional().nullable(),
  doi: z.string().optional().nullable(),
  arxivId: z.string().optional().nullable(),
  pdfPath: SafePaperPathSchema,
  codeUrl: SafeExternalUrlSchema,
  projectUrl: SafeExternalUrlSchema,
  bibtex: z.string().optional().nullable(),
  fundingGrants: z.array(z.string()).optional(),
  featured: z.boolean().optional(),
  featuredOrder: z.number().int().min(1).optional(),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "PUBLISHED", "REJECTED"]).optional(),
  authorLinks: z
    .array(
      z.object({
        memberId: z.string(),
        authorOrder: z.number().int().min(1).default(1),
        isCoFirst: z.boolean().default(false),
        isCorresponding: z.boolean().default(false),
      })
    )
    .optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const item = await prisma.publication.findUnique({
    where: { id },
    include: {
      authors: {
        include: { member: { select: { id: true, slug: true, name: true, englishName: true } } },
        orderBy: { authorOrder: "asc" },
      },
    },
  });
  if (!item) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }
  if (item.status !== "PUBLISHED") {
    const actor = await getCurrentActor();
    if (!actor || (actor.role !== "ADMIN" && item.submittedById !== actor.id)) {
      return NextResponse.json({ error: "无权查看" }, { status: 403 });
    }
  }
  return NextResponse.json({ item });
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
  const existing = await prisma.publication.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }
  if (!canEditSubmission(actor, existing)) {
    return NextResponse.json({ error: "无权编辑该论文（已发布论文仅管理员可修改）" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = PublicationUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数校验失败" },
      { status: 400 }
    );
  }

  const { authorLinks, status, featured, featuredOrder, fundingGrants, ...rest } = parsed.data;
  const nextStatus = status ? resolveWritableStatus(actor, status) : existing.status;
  const isReviewDecisionTransition =
    actor.role === "ADMIN" &&
    nextStatus !== existing.status &&
    (nextStatus === "PUBLISHED" || nextStatus === "REJECTED");

  const nextFeatured =
    actor.role === "ADMIN" && featured !== undefined ? featured : existing.featured;

  let nextFeaturedOrder = existing.featuredOrder;
  if (actor.role === "ADMIN") {
    if (!nextFeatured) {
      nextFeaturedOrder = 1000;
    } else if (featuredOrder !== undefined) {
      nextFeaturedOrder = featuredOrder;
    } else if (!existing.featured) {
      const otherFeatured = await prisma.publication.findMany({
        where: { featured: true, id: { not: id } },
        select: { id: true, featuredOrder: true },
        orderBy: [{ featuredOrder: "asc" }, { year: "desc" }, { createdAt: "desc" }],
      });
      if (otherFeatured.some((p) => p.featuredOrder >= 1000)) {
        await prisma.$transaction(
          otherFeatured.map((p, idx) =>
            prisma.publication.update({
              where: { id: p.id },
              data: { featuredOrder: idx + 1 },
            })
          )
        );
        nextFeaturedOrder = otherFeatured.length + 1;
      } else {
        const maxOrder = otherFeatured.reduce((m, p) => Math.max(m, p.featuredOrder), 0);
        nextFeaturedOrder = maxOrder + 1;
      }
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (authorLinks !== undefined) {
      await tx.publicationAuthor.deleteMany({ where: { publicationId: id } });
      if (authorLinks.length > 0) {
        await tx.publicationAuthor.createMany({
          data: authorLinks.map((a) => ({
            publicationId: id,
            memberId: a.memberId,
            authorOrder: a.authorOrder,
            isCoFirst: a.isCoFirst,
            isCorresponding: a.isCorresponding,
          })),
        });
      }
    }

    return tx.publication.update({
      where: { id },
      data: {
        ...rest,
        ...(fundingGrants !== undefined
          ? { fundingGrants: normalizeFundingGrantsList(fundingGrants) }
          : {}),
        status: nextStatus,
        featured: nextFeatured,
        featuredOrder: nextFeaturedOrder,
        publishedAt:
          nextStatus === "PUBLISHED" ? existing.publishedAt ?? new Date() : existing.publishedAt,
        reviewedById: isReviewDecisionTransition ? actor.id : existing.reviewedById,
        reviewedAt: isReviewDecisionTransition ? new Date() : existing.reviewedAt,
      },
      include: {
        authors: {
          include: { member: { select: { id: true, slug: true, name: true, englishName: true } } },
          orderBy: { authorOrder: "asc" },
        },
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/publications");
  revalidatePath(`/publications/${existing.slug}`);
  revalidatePath("/members");
  revalidatePath("/admin/profile");
  revalidatePath("/admin/publications");
  revalidatePath("/admin/reviews");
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
  const existing = await prisma.publication.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }
  if (!canEditSubmission(actor, existing)) {
    return NextResponse.json({ error: "无权删除该论文" }, { status: 403 });
  }

  await prisma.publication.delete({ where: { id } });
  await deleteUploadedFileIfExists(existing.pdfPath);
  revalidatePath("/");
  revalidatePath("/publications");
  revalidatePath("/members");
  return NextResponse.json({ ok: true });
}
