import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/permissions";
import { parseGradeYearFromText } from "@/lib/member-sort";
import { getDisplayVenue } from "@/lib/venue";
import { ProfileEditor } from "./ProfileEditor";
import { LinkedPublicationsCard } from "./LinkedPublicationsCard";
import { PasswordChangeCard } from "./PasswordChangeCard";

export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/admin/login");
  }
  const member = actor.memberId
    ? await prisma.member.findUnique({
        where: { id: actor.memberId },
        include: {
          publications: {
            include: { publication: true },
            orderBy: [
              { publication: { year: "desc" } },
              { publication: { createdAt: "desc" } },
            ],
          },
        },
      })
    : null;

  if (!member) {
    return (
      <div className="space-y-6">
        <div className="mx-auto max-w-3xl border border-paper-border bg-white p-8">
          <h1 className="text-xl font-bold text-ink">我的个人主页</h1>
          <p className="mt-2 text-sm text-ink-muted">
            当前账号尚未绑定研究组成员档案，请联系管理员在「成员与账号」中为您关联成员主页。您仍可在下方修改登录密码。
          </p>
        </div>
        <PasswordChangeCard userEmail={actor.email} />
      </div>
    );
  }

  const inferredYear =
    member.enrollYear ??
    (member.category !== "FACULTY" ? parseGradeYearFromText(member.title) : null);

  return (
    <div className="space-y-6">
      <ProfileEditor
        isAdmin={actor.role === "ADMIN"}
        member={{
          id: member.id,
          slug: member.slug,
          name: member.name,
          englishName: member.englishName || "",
          category: member.category,
          title: member.title || "",
          affiliation: member.affiliation || "",
          enrollYear: inferredYear ? String(inferredYear) : "",
          graduationYear: member.graduationYear ? String(member.graduationYear) : "",
          destination: member.destination || "",
          email: member.email || "",
          homepage: member.homepage || "",
          googleScholar: member.googleScholar || "",
          github: member.github || "",
          orcid: member.orcid || "",
          avatarUrl: member.avatarUrl || "",
          avatarCutoutUrl: member.avatarCutoutUrl || "",
          showInHero: member.showInHero,
          bio: member.bio || "",
          researchAreasText: member.researchAreas.join(", "),
          profileCompleted: member.profileCompleted,
          isVisible: member.isVisible,
        }}
      />
      {member.profileCompleted && (
        <LinkedPublicationsCard
          initialPubs={member.publications.map(({ publication: pub }) => ({
            id: pub.id,
            slug: pub.slug,
            title: pub.title,
            authorsText: pub.authorsText,
            venueLabel: getDisplayVenue(pub),
            year: pub.year,
            status: pub.status,
          }))}
        />
      )}
      <PasswordChangeCard userEmail={actor.email} />
    </div>
  );
}
