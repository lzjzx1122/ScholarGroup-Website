import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { SettingsForm } from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    redirect("/admin");
  }

  const setting = await prisma.labSetting.findUnique({ where: { id: "default" } });

  return (
    <SettingsForm
      initial={{
        labName: setting?.labName || "司辰",
        labEnglishName: setting?.labEnglishName || "Cloud and Intelligence Computing Group",
        siteTitle: setting?.siteTitle || "",
        logoUrl: setting?.logoUrl || "",
        tagline: setting?.tagline || "",
        aboutText: setting?.aboutText || "",
        researchTopicsText: (setting?.researchTopics || []).join(", "),
        recruitmentText: setting?.recruitmentText || "",
        contactEmail: setting?.contactEmail || "",
        address: setting?.address || "",
        smtpHost: setting?.smtpHost || "",
        smtpPort: setting?.smtpPort ? String(setting.smtpPort) : "465",
        smtpSecure: setting?.smtpSecure ?? true,
        smtpUser: setting?.smtpUser || "",
        smtpFrom: setting?.smtpFrom || "",
        hasSmtpPass: Boolean(setting?.smtpPass && setting.smtpPass.trim()),
        aliyunAidgeEndpoint: setting?.aliyunAidgeEndpoint || "aidge.cn-beijing.aliyuncs.com",
        hasAliyunAidgeApiKey: Boolean(
          setting?.aliyunAidgeApiKey && setting.aliyunAidgeApiKey.trim()
        ),
        aliyunAccessKeyId: setting?.aliyunAccessKeyId || "",
        hasAliyunSecret: Boolean(
          setting?.aliyunAccessKeySecret && setting.aliyunAccessKeySecret.trim()
        ),
      }}
    />
  );
}
