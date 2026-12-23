import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";

const ReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reviewNote: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可执行审核操作" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.news.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "新闻不存在" }, { status: 404 });
  }

  const parsed = ReviewSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "审核参数无效" }, { status: 400 });
  }

  const { decision, reviewNote } = parsed.data;
  const status = decision === "APPROVE" ? "PUBLISHED" : "REJECTED";
  const now = new Date();

  const updated = await prisma.news.update({
    where: { id },
    data: {
      status,
      reviewNote: reviewNote?.trim() || null,
      reviewedById: actor.id,
      reviewedAt: now,
      publishedAt: decision === "APPROVE" ? existing.publishedAt ?? now : existing.publishedAt,
    },
    include: {
      reviewedBy: {
        select: {
          name: true,
          email: true,
          member: { select: { name: true } },
        },
      },
    },
  });

  const reviewerName =
    updated.reviewedBy?.member?.name ||
    updated.reviewedBy?.name ||
    updated.reviewedBy?.email ||
    actor.name;

  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath(`/news/${existing.slug}`);
  revalidatePath("/admin/reviews");
  revalidatePath("/admin/news");
  return NextResponse.json({
    item: updated,
    reviewerName,
    reviewedAt: now.toISOString(),
  });
}
