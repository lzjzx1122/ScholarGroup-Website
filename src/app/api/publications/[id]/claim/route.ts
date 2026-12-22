import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, needsProfileOnboarding } from "@/lib/permissions";
import { matchLabMembers } from "@/lib/bibtex";

const ClaimSchema = z.object({
  action: z.enum(["claim", "unclaim"]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  if (!actor.memberId) {
    return NextResponse.json(
      { error: "当前账号尚未绑定研究组成员档案，无法认领论文" },
      { status: 400 }
    );
  }
  if (needsProfileOnboarding(actor)) {
    return NextResponse.json(
      { error: "请先在「我的个人主页」完善必填个人资料后再认领论文" },
      { status: 403 }
    );
  }

  const parsed = ClaimSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "操作参数无效" }, { status: 400 });
  }

  const { id } = await context.params;
  const [pub, member] = await Promise.all([
    prisma.publication.findUnique({
      where: { id },
      include: {
        authors: {
          select: { memberId: true, authorOrder: true },
          orderBy: { authorOrder: "asc" },
        },
      },
    }),
    prisma.member.findUnique({
      where: { id: actor.memberId },
      select: { id: true, slug: true, name: true, englishName: true },
    }),
  ]);

  if (!pub) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }
  if (!member) {
    return NextResponse.json({ error: "成员档案不存在" }, { status: 404 });
  }

  // Regular members can claim/unclaim any PUBLISHED paper (or their own drafts)
  if (
    pub.status !== "PUBLISHED" &&
    actor.role !== "ADMIN" &&
    pub.submittedById !== actor.id
  ) {
    return NextResponse.json({ error: "仅可关联已发布的论文" }, { status: 403 });
  }

  const { action } = parsed.data;

  if (action === "claim") {
    const matched = matchLabMembers(pub.authorsText, [member]);
    const maxOrder = pub.authors.reduce((max, a) => Math.max(max, a.authorOrder), 0);
    const authorOrder = matched[0]?.authorOrder ?? maxOrder + 1;

    await prisma.publicationAuthor.upsert({
      where: {
        publicationId_memberId: {
          publicationId: pub.id,
          memberId: member.id,
        },
      },
      update: {},
      create: {
        publicationId: pub.id,
        memberId: member.id,
        authorOrder,
      },
    });
  } else {
    await prisma.publicationAuthor.deleteMany({
      where: {
        publicationId: pub.id,
        memberId: member.id,
      },
    });
  }

  const updatedAuthors = await prisma.publicationAuthor.findMany({
    where: { publicationId: pub.id },
    include: {
      member: { select: { id: true, slug: true, name: true, englishName: true } },
    },
    orderBy: { authorOrder: "asc" },
  });

  revalidatePath("/");
  revalidatePath("/publications");
  revalidatePath(`/publications/${pub.slug}`);
  revalidatePath("/members");
  revalidatePath(`/members/${member.slug}`);
  revalidatePath("/admin/profile");
  revalidatePath("/admin/publications");

  return NextResponse.json({
    ok: true,
    claimed: action === "claim",
    authors: updatedAuthors.map((a) => ({
      memberId: a.memberId,
      authorOrder: a.authorOrder,
      name: a.member.name,
      englishName: a.member.englishName,
    })),
  });
}
