import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { normalizeGradeOrder } from "@/lib/member-sort";
import { getEffectiveSmtpConfig } from "@/lib/mailer";
import { MembersManager } from "./MembersManager";

export const dynamic = "force-dynamic";

export default async function AdminMembersPage() {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    redirect("/admin");
  }

  const [setting, members, smtpCfg] = await Promise.all([
    prisma.labSetting.findUnique({
      where: { id: "default" },
      select: { memberGradeOrder: true },
    }),
    prisma.member.findMany({
      include: {
        user: { select: { id: true, email: true, role: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    getEffectiveSmtpConfig(),
  ]);

  return (
    <MembersManager
      currentUserId={actor.id}
      smtpConfigured={Boolean(smtpCfg)}
      initialGradeOrder={normalizeGradeOrder(setting?.memberGradeOrder)}
      initialMembers={members.map((m) => ({
        id: m.id,
        slug: m.slug,
        name: m.name,
        englishName: m.englishName,
        category: m.category,
        title: m.title,
        affiliation: m.affiliation,
        enrollYear: m.enrollYear,
        graduationYear: m.graduationYear,
        destination: m.destination,
        email: m.email,
        avatarUrl: m.avatarUrl,
        avatarCutoutUrl: m.avatarCutoutUrl,
        showInHero: m.showInHero,
        isVisible: m.isVisible,
        profileCompleted: m.profileCompleted,
        sortOrder: m.sortOrder,
        hasAccount: Boolean(m.user),
        accountUserId: m.user?.id ?? null,
        accountEmail: m.user?.email ?? null,
        accountRole: m.user?.role ?? null,
      }))}
    />
  );
}
