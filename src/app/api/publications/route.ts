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
import { extractVenueShort } from "@/lib/venue";
import { normalizeFundingGrantsList } from "@/lib/funding";
import { findDuplicatePublication } from "@/lib/publication-dedup";
import { STATUS_META } from "@/lib/constants";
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

const PublicationCreateSchema = z.object({
  title: z.string().min(2, "论文标题不能为空"),
  authorsText: z.string().min(1, "作者列表不能为空"),
  authorsWithAffiliation: z.string().optional().nullable(),
  venue: z.string().min(1, "会议或期刊名称不能为空"),
  venueShort: z.string().optional().nullable(),
  venueType: z.enum(["CONFERENCE", "JOURNAL", "PREPRINT", "THESIS", "BOOK"]).default("CONFERENCE"),
  year: z.coerce.number().int().min(1980).max(2100),
  publishedDate: z.string().optional().nullable(),
  conferenceDate: z.string().optional().nullable(),
  conferenceLocation: z.string().optional().nullable(),
  conferenceCountry: z.string().optional().nullable(),
  volume: z.string().optional().nullable(),
  issue: z.string().optional().nullable(),
  pages: z.string().optional().nullable(),
  ccfRank: z.enum(["A", "B", "C", "NONE"], {
    errorMap: () => ({ message: "请选择 CCF 分级（如无对应分级请选择「无」）" }),
  }),
  tags: z.array(z.string()).default([]),
  abstract: z.string().optional().nullable(),
  doi: z.string().optional().nullable(),
  arxivId: z.string().optional().nullable(),
  pdfPath: SafePaperPathSchema,
  codeUrl: SafeExternalUrlSchema,
  projectUrl: SafeExternalUrlSchema,
  bibtex: z.string().optional().nullable(),
  fundingGrants: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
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
    .default([]),
});

export async function GET(req: NextRequest) {
  const scope = req.nextUrl.searchParams.get("scope");
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const year = req.nextUrl.searchParams.get("year");
  const venueType = req.nextUrl.searchParams.get("venueType");
  const grant = req.nextUrl.searchParams.get("grant")?.trim();

  let where: Record<string, unknown> = { status: "PUBLISHED" };

  if (scope === "admin") {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    where =
      actor.role === "ADMIN"
        ? {}
        : {
            OR: [{ submittedById: actor.id }, { status: "PUBLISHED" }],
          };
  }

  if (year && /^\d{4}$/.test(year)) {
    where.year = Number.parseInt(year, 10);
  }
  if (venueType && ["CONFERENCE", "JOURNAL", "PREPRINT", "THESIS", "BOOK"].includes(venueType)) {
    where.venueType = venueType;
  }
  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { authorsText: { contains: q, mode: "insensitive" } },
          { venue: { contains: q, mode: "insensitive" } },
          { venueShort: { contains: q, mode: "insensitive" } },
          { abstract: { contains: q, mode: "insensitive" } },
          { fundingGrants: { has: q } },
        ],
      },
    ];
  }

  const rawItems = await prisma.publication.findMany({
    where,
    include: {
      authors: {
        include: { member: { select: { id: true, slug: true, name: true, englishName: true } } },
        orderBy: { authorOrder: "asc" },
      },
      submittedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
  });

  const items = grant
    ? rawItems.filter((p) =>
        p.fundingGrants.some((g) => g.toLowerCase().includes(grant.toLowerCase()))
      )
    : rawItems;

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (needsProfileOnboarding(actor)) {
    return NextResponse.json(
      { error: "请先在「我的个人主页」完善必填个人资料后再提交论文。" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = PublicationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数校验失败" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Prevent duplicate submission (matches by DOI, arXiv ID, or normalized title across all statuses)
  const existingPubs = await prisma.publication.findMany({
    select: { id: true, title: true, doi: true, arxivId: true, year: true, status: true },
  });
  const dup = findDuplicatePublication(
    { title: data.title, doi: data.doi, arxivId: data.arxivId },
    existingPubs
  );
  if (dup) {
    const statusLabel = STATUS_META[dup.item.status]?.label ?? dup.item.status;
    return NextResponse.json(
      {
        error: `检测到重复提交：系统中已存在《${dup.item.title}》（${dup.item.year}，状态：${statusLabel}，匹配依据：相同${dup.reason}），请勿重复添加。`,
        duplicate: dup.item,
      },
      { status: 409 }
    );
  }

  const finalStatus = resolveWritableStatus(actor, data.status);
  const slug = makeSlug(data.title, "paper");
  const isFeatured = actor.role === "ADMIN" ? data.featured : false;

  let nextFeaturedOrder = 1000;
  if (isFeatured) {
    const currentFeatured = await prisma.publication.findMany({
      where: { featured: true },
      select: { id: true, featuredOrder: true },
      orderBy: [{ featuredOrder: "asc" }, { year: "desc" }, { createdAt: "desc" }],
    });
    if (currentFeatured.some((p) => p.featuredOrder >= 1000)) {
      await prisma.$transaction(
        currentFeatured.map((p, idx) =>
          prisma.publication.update({
            where: { id: p.id },
            data: { featuredOrder: idx + 1 },
          })
        )
      );
      nextFeaturedOrder = currentFeatured.length + 1;
    } else {
      const maxOrder = currentFeatured.reduce((m, p) => Math.max(m, p.featuredOrder), 0);
      nextFeaturedOrder = maxOrder + 1;
    }
  }

  const created = await prisma.publication.create({
    data: {
      slug,
      title: data.title,
      authorsText: data.authorsText,
      authorsWithAffiliation: data.authorsWithAffiliation?.trim() || null,
      venue: data.venue,
      venueShort: data.venueShort?.trim() || extractVenueShort(data.venue),
      venueType: data.venueType,
      year: data.year,
      publishedDate: data.publishedDate?.trim() || null,
      conferenceDate: data.conferenceDate?.trim() || null,
      conferenceLocation: data.conferenceLocation?.trim() || null,
      conferenceCountry: data.conferenceCountry?.trim() || null,
      volume: data.volume?.trim() || null,
      issue: data.issue?.trim() || null,
      pages: data.pages?.trim() || null,
      ccfRank: data.ccfRank,
      tags: data.tags,
      abstract: data.abstract || null,
      doi: data.doi || null,
      arxivId: data.arxivId || null,
      pdfPath: data.pdfPath || null,
      codeUrl: data.codeUrl || null,
      projectUrl: data.projectUrl || null,
      bibtex: data.bibtex || null,
      fundingGrants: normalizeFundingGrantsList(data.fundingGrants),
      featured: isFeatured,
      featuredOrder: nextFeaturedOrder,
      status: finalStatus,
      submittedById: actor.id,
      reviewedById: finalStatus === "PUBLISHED" ? actor.id : null,
      reviewedAt: finalStatus === "PUBLISHED" ? new Date() : null,
      publishedAt: finalStatus === "PUBLISHED" ? new Date() : null,
      authors: {
        create: data.authorLinks.map((a) => ({
          memberId: a.memberId,
          authorOrder: a.authorOrder,
          isCoFirst: a.isCoFirst,
          isCorresponding: a.isCorresponding,
        })),
      },
    },
    include: { authors: true },
  });

  revalidatePath("/");
  revalidatePath("/publications");
  revalidatePath("/members");
  revalidatePath("/admin/reviews");
  return NextResponse.json({ item: created }, { status: 201 });
}
