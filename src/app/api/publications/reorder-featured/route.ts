import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";

const ReorderFeaturedSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可调整首页代表性论文顺序" }, { status: 403 });
  }

  const parsed = ReorderFeaturedSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "排序参数无效" }, { status: 400 });
  }

  const uniqueIds = Array.from(new Set(parsed.data.orderedIds));

  await prisma.$transaction(
    uniqueIds.map((id, idx) =>
      prisma.publication.updateMany({
        where: { id, featured: true },
        data: { featuredOrder: idx + 1 },
      })
    )
  );

  revalidatePath("/");
  revalidatePath("/admin/publications");
  return NextResponse.json({ ok: true });
}
