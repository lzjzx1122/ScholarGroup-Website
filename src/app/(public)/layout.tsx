import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const setting = await prisma.labSetting.findUnique({ where: { id: "default" } });

  return (
    <>
      <Navbar
        labName={setting?.labName || "司辰"}
        labEnglishName={setting?.labEnglishName || "Cloud and Intelligence Computing Group"}
        logoUrl={setting?.logoUrl}
      />
      <main className="flex-1">{children}</main>
      <Footer
        labName={setting?.labName || "司辰"}
        labEnglishName={setting?.labEnglishName || "Cloud and Intelligence Computing Group"}
        logoUrl={setting?.logoUrl}
        tagline={setting?.tagline}
        address={setting?.address}
        contactEmail={setting?.contactEmail}
      />
    </>
  );
}
