import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { getDisplayVenue } from "@/lib/venue";
import { ReviewQueue, type PendingItem, type ReviewedItem } from "./ReviewQueue";

export const dynamic = "force-dynamic";

interface UserDisplayRef {
  name: string;
  email: string;
  member: { name: string } | null;
}

function resolveDisplayName(user: UserDisplayRef | null, fallback: string): string {
  if (!user) return fallback;
  return user.member?.name?.trim() || user.name?.trim() || user.email || fallback;
}

const USER_SELECT = {
  name: true,
  email: true,
  member: { select: { name: true } },
} as const;

export default async function AdminReviewsPage() {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    redirect("/admin");
  }

  const [pendingPubs, pendingNews, reviewedPubs, reviewedNews] = await Promise.all([
    prisma.publication.findMany({
      where: { status: "PENDING_REVIEW" },
      include: { submittedBy: { select: USER_SELECT } },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.news.findMany({
      where: { status: "PENDING_REVIEW" },
      include: { submittedBy: { select: USER_SELECT } },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.publication.findMany({
      where: { status: { in: ["PUBLISHED", "REJECTED"] } },
      include: {
        submittedBy: { select: USER_SELECT },
        reviewedBy: { select: USER_SELECT },
      },
    }),
    prisma.news.findMany({
      where: { status: { in: ["PUBLISHED", "REJECTED"] } },
      include: {
        submittedBy: { select: USER_SELECT },
        reviewedBy: { select: USER_SELECT },
      },
    }),
  ]);

  const publications: PendingItem[] = pendingPubs.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    subtitle: `${getDisplayVenue(p)} · ${p.year} · ${p.authorsText}`,
    submitter: resolveDisplayName(p.submittedBy, "已注销账号"),
    submittedAtIso: p.updatedAt.toISOString(),
  }));

  const newsList: PendingItem[] = pendingNews.map((n) => ({
    id: n.id,
    slug: n.slug,
    title: n.title,
    subtitle: n.summary || "无摘要",
    submitter: resolveDisplayName(n.submittedBy, "已注销账号"),
    submittedAtIso: n.updatedAt.toISOString(),
  }));

  const reviewedItems: ReviewedItem[] = [
    ...reviewedPubs.map((p): ReviewedItem => {
      const effectiveTime = p.reviewedAt ?? p.publishedAt ?? p.updatedAt;
      return {
        id: p.id,
        type: "publications",
        slug: p.slug,
        title: p.title,
        subtitle: `${getDisplayVenue(p)} · ${p.year} · ${p.authorsText}`,
        status: p.status === "REJECTED" ? "REJECTED" : "PUBLISHED",
        submitter: resolveDisplayName(p.submittedBy, "已注销账号"),
        reviewer: resolveDisplayName(p.reviewedBy, "已注销管理员"),
        isDirectPublish: Boolean(
          p.status === "PUBLISHED" &&
            p.submittedById &&
            p.reviewedById &&
            p.submittedById === p.reviewedById
        ),
        reviewedAtIso: effectiveTime.toISOString(),
        reviewNote: p.reviewNote || null,
      };
    }),
    ...reviewedNews.map((n): ReviewedItem => {
      const effectiveTime = n.reviewedAt ?? n.publishedAt ?? n.updatedAt;
      return {
        id: n.id,
        type: "news",
        slug: n.slug,
        title: n.title,
        subtitle: n.summary || "无摘要",
        status: n.status === "REJECTED" ? "REJECTED" : "PUBLISHED",
        submitter: resolveDisplayName(n.submittedBy, "已注销账号"),
        reviewer: resolveDisplayName(n.reviewedBy, "已注销管理员"),
        isDirectPublish: Boolean(
          n.status === "PUBLISHED" &&
            n.submittedById &&
            n.reviewedById &&
            n.submittedById === n.reviewedById
        ),
        reviewedAtIso: effectiveTime.toISOString(),
        reviewNote: n.reviewNote || null,
      };
    }),
  ].sort((a, b) => new Date(b.reviewedAtIso).getTime() - new Date(a.reviewedAtIso).getTime());

  return (
    <ReviewQueue
      publications={publications}
      newsList={newsList}
      reviewedItems={reviewedItems}
    />
  );
}
