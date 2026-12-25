import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/permissions";
import { NewsManager } from "./NewsManager";

export const dynamic = "force-dynamic";

export default async function AdminNewsPage() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/admin/login");
  }

  const items = await prisma.news.findMany({
    where:
      actor.role === "ADMIN"
        ? {}
        : { OR: [{ submittedById: actor.id }, { status: "PUBLISHED" }] },
    include: { submittedBy: { select: { name: true } } },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });

  return (
    <NewsManager
      isAdmin={actor.role === "ADMIN"}
      currentUserId={actor.id}
      initialItems={items.map((n) => ({
        id: n.id,
        slug: n.slug,
        title: n.title,
        summary: n.summary,
        category: n.category,
        isPinned: n.isPinned,
        status: n.status,
        reviewNote: n.reviewNote,
        submittedById: n.submittedById,
        submitterName: n.submittedBy?.name ?? "系统",
        publishedAt: n.publishedAt ? n.publishedAt.toISOString().slice(0, 10) : null,
        createdAt: n.createdAt.toISOString(),
      }))}
    />
  );
}
