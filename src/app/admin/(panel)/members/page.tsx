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

  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  const [setting, members, smtpCfg, unusedInvites, allUsers] = await Promise.all([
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
    prisma.inviteToken.findMany({
      where: { usedAt: null },
      include: { member: { select: { id: true, name: true } } },
      orderBy: [{ lastSentAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.user.findMany({ select: { email: true } }),
  ]);

  const registeredEmails = new Set(allUsers.map((u) => u.email.trim().toLowerCase()));
  const pendingInvites = unusedInvites
    .filter((inv) => !registeredEmails.has(inv.email.trim().toLowerCase()))
    .map((inv) => ({
      id: inv.id,
      email: inv.email,
      role: inv.role,
      memberId: inv.memberId,
      memberName: inv.member?.name ?? null,
      inviteUrl: `${baseUrl}/invite/${inv.token}`,
      expiresAt: inv.expiresAt.toISOString(),
      lastSentAt: inv.lastSentAt.toISOString(),
      sentCount: inv.sentCount,
      createdAt: inv.createdAt.toISOString(),
    }));

  return (
    <MembersManager
      currentUserId={actor.id}
      smtpConfigured={Boolean(smtpCfg)}
      initialGradeOrder={normalizeGradeOrder(setting?.memberGradeOrder)}
      initialPendingInvites={pendingInvites}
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
