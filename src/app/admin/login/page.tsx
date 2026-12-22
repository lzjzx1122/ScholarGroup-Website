import { prisma } from "@/lib/prisma";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const setting = await prisma.labSetting.findUnique({
    where: { id: "default" },
    select: { labName: true, logoUrl: true },
  });

  return (
    <div className="hero-navy-surface relative flex min-h-screen items-center justify-center p-4">
      <div className="hero-navy-grid pointer-events-none absolute inset-0" />
      <div className="relative z-10 w-full max-w-md">
        <LoginForm
          labName={setting?.labName || "司辰"}
          logoUrl={setting?.logoUrl}
        />
      </div>
    </div>
  );
}
