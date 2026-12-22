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
  const existing = await prisma.publication.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }

  const parsed = ReviewSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "审核参数无效" }, { status: 400 });
  }

  const { decision, reviewNote } = parsed.data;
  const status = decision === "APPROVE" ? "PUBLISHED" : "REJECTED";

  const updated = await prisma.publication.update({
    where: { id },
    data: {
      status,
      reviewNote: reviewNote || null,
      reviewedById: actor.id,
      publishedAt: decision === "APPROVE" ? existing.publishedAt ?? new Date() : existing.publishedAt,
    },
  });

  revalidatePath("/");
  revalidatePath("/publications");
  revalidatePath(`/publications/${existing.slug}`);
  revalidatePath("/members");
  return NextResponse.json({ item: updated });
}
