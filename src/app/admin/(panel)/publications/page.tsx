import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/permissions";
import { PublicationsManager } from "./PublicationsManager";

export const dynamic = "force-dynamic";

export default async function AdminPublicationsPage() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/admin/login");
  }

  const [publications, members, currentMember] = await Promise.all([
    prisma.publication.findMany({
      where:
        actor.role === "ADMIN"
          ? {}
          : { OR: [{ submittedById: actor.id }, { status: "PUBLISHED" }] },
      include: {
        authors: {
          include: { member: { select: { id: true, name: true, englishName: true } } },
          orderBy: { authorOrder: "asc" },
        },
        submittedBy: { select: { name: true } },
      },
      orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    }),
    prisma.member.findMany({
      select: { id: true, name: true, englishName: true, category: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    actor.memberId
      ? prisma.member.findUnique({
          where: { id: actor.memberId },
          select: { id: true, name: true, englishName: true },
        })
      : Promise.resolve(null),
  ]);

  return (
    <PublicationsManager
      isAdmin={actor.role === "ADMIN"}
      currentUserId={actor.id}
      currentMember={currentMember}
      initialItems={publications.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        authorsText: p.authorsText,
        authorsWithAffiliation: p.authorsWithAffiliation,
        venue: p.venue,
        venueShort: p.venueShort,
        venueType: p.venueType,
        year: p.year,
        publishedDate: p.publishedDate,
        conferenceDate: p.conferenceDate,
        conferenceLocation: p.conferenceLocation,
        conferenceCountry: p.conferenceCountry,
        volume: p.volume,
        issue: p.issue,
        pages: p.pages,
        ccfRank: p.ccfRank,
        abstract: p.abstract,
        doi: p.doi,
        arxivId: p.arxivId,
        pdfPath: p.pdfPath,
        codeUrl: p.codeUrl,
        projectUrl: p.projectUrl,
        bibtex: p.bibtex,
        fundingGrants: p.fundingGrants,
        featured: p.featured,
        featuredOrder: p.featuredOrder,
        status: p.status,
        reviewNote: p.reviewNote,
        submittedById: p.submittedById,
        submitterName: p.submittedBy?.name ?? "系统",
        linkedAuthors: p.authors.map((a) => ({
          memberId: a.memberId,
          authorOrder: a.authorOrder,
          name: a.member.name,
          englishName: a.member.englishName,
        })),
      }))}
      members={members}
    />
  );
}
