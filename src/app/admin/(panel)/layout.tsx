import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, needsProfileOnboarding } from "@/lib/permissions";
import { AdminSidebar } from "@/components/AdminSidebar";
import { OnboardingGuard } from "@/components/OnboardingGuard";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/admin/login");
  }

  const setting = await prisma.labSetting.findUnique({
    where: { id: "default" },
    select: { labName: true, logoUrl: true },
  });

  let pendingCount = 0;
  if (actor.role === "ADMIN") {
    const [pendingPubs, pendingNews] = await Promise.all([
      prisma.publication.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.news.count({ where: { status: "PENDING_REVIEW" } }),
    ]);
    pendingCount = pendingPubs + pendingNews;
  }

  const needsOnboarding = needsProfileOnboarding(actor);

  return (
    <div className="flex min-h-screen bg-paper">
      <OnboardingGuard active={needsOnboarding} />
      <AdminSidebar
        labName={setting?.labName || "司辰"}
        logoUrl={setting?.logoUrl}
        userName={actor.name}
        userEmail={actor.email}
        role={actor.role}
        pendingCount={pendingCount}
        needsOnboarding={needsOnboarding}
      />
      <main className="flex-1 overflow-y-auto p-6 lg:p-10">{children}</main>
    </div>
  );
}
