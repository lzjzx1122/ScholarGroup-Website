import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";

const ReorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).optional(),
  memberGradeOrder: z.enum(["ASC", "DESC"]).optional(),
});

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可调整成员排序" }, { status: 403 });
  }

  const parsed = ReorderSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "参数校验失败" }, { status: 400 });
  }

  const { orderedIds, memberGradeOrder } = parsed.data;

  if (!orderedIds?.length && !memberGradeOrder) {
    return NextResponse.json({ error: "缺少排序参数" }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    if (orderedIds && orderedIds.length > 0) {
      const existing = await tx.member.findMany({
        where: { id: { in: orderedIds } },
        select: { id: true },
      });
      const validSet = new Set(existing.map((m) => m.id));
      let rank = 1;
      for (const id of orderedIds) {
        if (!validSet.has(id)) continue;
        await tx.member.update({
          where: { id },
          data: { sortOrder: rank * 10 },
        });
        rank++;
      }
    }

    if (memberGradeOrder) {
      await tx.labSetting.upsert({
        where: { id: "default" },
        update: { memberGradeOrder },
        create: { id: "default", memberGradeOrder },
      });
    }
  });

  revalidatePath("/");
  revalidatePath("/members");
  revalidatePath("/admin/members");
  return NextResponse.json({ ok: true });
}
