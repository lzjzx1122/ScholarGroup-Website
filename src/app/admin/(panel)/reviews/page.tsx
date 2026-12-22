import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { getDisplayVenue } from "@/lib/venue";
import { ReviewQueue } from "./ReviewQueue";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    redirect("/admin");
  }

  const [pendingPubs, pendingNews] = await Promise.all([
    prisma.publication.findMany({
      where: { status: "PENDING_REVIEW" },
      include: { submittedBy: { select: { name: true, email: true } } },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.news.findMany({
      where: { status: "PENDING_REVIEW" },
      include: { submittedBy: { select: { name: true, email: true } } },
      orderBy: { updatedAt: "asc" },
    }),
  ]);

  return (
    <ReviewQueue
      publications={pendingPubs.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: `${getDisplayVenue(p)} · ${p.year} · ${p.authorsText}`,
        submitter: p.submittedBy?.name || "成员",
      }))}
      newsList={pendingNews.map((n) => ({
        id: n.id,
        title: n.title,
        subtitle: n.summary || "无摘要",
        submitter: n.submittedBy?.name || "成员",
      }))}
    />
  );
}
