import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";

const OptionalPortSchema = z
  .preprocess((v) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : v;
  }, z.number().int().min(1).max(65535).nullable())
  .optional();

const SettingsSchema = z.object({
  labName: z.string().min(1),
  labEnglishName: z.string().min(1),
  siteTitle: z.string().optional().nullable(),
  logoUrl: z.string().optional().nullable(),
  tagline: z.string(),
  aboutText: z.string(),
  researchTopics: z.array(z.string()),
  recruitmentText: z.string(),
  contactEmail: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  // Optional SMTP settings (password preserved if omitted/blank unless clearSmtpPass=true)
  smtpHost: z.string().optional().nullable(),
  smtpPort: OptionalPortSchema,
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().optional().nullable(),
  smtpPass: z.string().optional().nullable(),
  smtpFrom: z.string().optional().nullable(),
  clearSmtpPass: z.boolean().optional(),
  // Optional Aliyun Aidge ImageMatting credentials (Bearer API Key preferred; RAM AccessKey fallback)
  aliyunAidgeApiKey: z.string().optional().nullable(),
  clearAliyunAidgeApiKey: z.boolean().optional(),
  aliyunAidgeEndpoint: z.string().optional().nullable(),
  aliyunAccessKeyId: z.string().optional().nullable(),
  aliyunAccessKeySecret: z.string().optional().nullable(),
  clearAliyunSecret: z.boolean().optional(),
});

function sanitizeSettingForClient(
  setting: Awaited<ReturnType<typeof prisma.labSetting.findUnique>>,
  includeAdminSecretsMeta: boolean
) {
  if (!setting) return null;
  const {
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    aliyunAidgeApiKey,
    aliyunAidgeEndpoint,
    aliyunAccessKeyId,
    aliyunAccessKeySecret,
    ...publicFields
  } = setting;
  if (!includeAdminSecretsMeta) {
    return publicFields;
  }
  return {
    ...publicFields,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpFrom,
    hasSmtpPass: Boolean(smtpPass && smtpPass.trim()),
    aliyunAidgeEndpoint: aliyunAidgeEndpoint || "aidge.cn-beijing.aliyuncs.com",
    hasAliyunAidgeApiKey: Boolean(aliyunAidgeApiKey && aliyunAidgeApiKey.trim()),
    aliyunAccessKeyId,
    hasAliyunSecret: Boolean(aliyunAccessKeySecret && aliyunAccessKeySecret.trim()),
  };
}

export async function GET() {
  const actor = await getCurrentActor();
  const admin = isAdmin(actor);
  const setting = await prisma.labSetting.findUnique({ where: { id: "default" } });
  return NextResponse.json({ setting: sanitizeSettingForClient(setting, admin) });
}

export async function PATCH(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可修改研究组设置" }, { status: 403 });
  }

  const parsed = SettingsSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数校验失败" },
      { status: 400 }
    );
  }

  const {
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    clearSmtpPass,
    aliyunAidgeApiKey,
    clearAliyunAidgeApiKey,
    aliyunAidgeEndpoint,
    aliyunAccessKeyId,
    aliyunAccessKeySecret,
    clearAliyunSecret,
    ...rest
  } = parsed.data;

  const updateData: Record<string, unknown> = {
    ...rest,
    siteTitle: rest.siteTitle?.trim() || null,
  };

  if (smtpHost !== undefined) updateData.smtpHost = smtpHost?.trim() || null;
  if (smtpPort !== undefined) updateData.smtpPort = smtpPort;
  if (smtpSecure !== undefined) updateData.smtpSecure = smtpSecure;
  if (smtpUser !== undefined) updateData.smtpUser = smtpUser?.trim() || null;
  if (smtpFrom !== undefined) updateData.smtpFrom = smtpFrom?.trim() || null;

  if (clearSmtpPass) {
    updateData.smtpPass = null;
  } else if (typeof smtpPass === "string" && smtpPass.trim() !== "") {
    updateData.smtpPass = smtpPass.trim();
  }

  if (aliyunAidgeEndpoint !== undefined) {
    updateData.aliyunAidgeEndpoint = aliyunAidgeEndpoint?.trim() || null;
  }
  if (clearAliyunAidgeApiKey) {
    updateData.aliyunAidgeApiKey = null;
  } else if (typeof aliyunAidgeApiKey === "string" && aliyunAidgeApiKey.trim() !== "") {
    updateData.aliyunAidgeApiKey = aliyunAidgeApiKey.trim();
  }

  if (aliyunAccessKeyId !== undefined) {
    updateData.aliyunAccessKeyId = aliyunAccessKeyId?.trim() || null;
  }
  if (clearAliyunSecret) {
    updateData.aliyunAccessKeySecret = null;
  } else if (typeof aliyunAccessKeySecret === "string" && aliyunAccessKeySecret.trim() !== "") {
    updateData.aliyunAccessKeySecret = aliyunAccessKeySecret.trim();
  }

  const setting = await prisma.labSetting.upsert({
    where: { id: "default" },
    update: updateData,
    create: {
      id: "default",
      labName: rest.labName,
      labEnglishName: rest.labEnglishName,
      siteTitle: rest.siteTitle?.trim() || null,
      logoUrl: rest.logoUrl || null,
      tagline: rest.tagline,
      aboutText: rest.aboutText,
      researchTopics: rest.researchTopics,
      recruitmentText: rest.recruitmentText,
      contactEmail: rest.contactEmail || null,
      address: rest.address || null,
      smtpHost: smtpHost?.trim() || null,
      smtpPort: smtpPort ?? null,
      smtpSecure: smtpSecure ?? true,
      smtpUser: smtpUser?.trim() || null,
      smtpPass: clearSmtpPass ? null : typeof smtpPass === "string" && smtpPass.trim() ? smtpPass.trim() : null,
      smtpFrom: smtpFrom?.trim() || null,
      aliyunAidgeEndpoint: aliyunAidgeEndpoint?.trim() || null,
      aliyunAidgeApiKey: clearAliyunAidgeApiKey
        ? null
        : typeof aliyunAidgeApiKey === "string" && aliyunAidgeApiKey.trim()
          ? aliyunAidgeApiKey.trim()
          : null,
      aliyunAccessKeyId: aliyunAccessKeyId?.trim() || null,
      aliyunAccessKeySecret:
        clearAliyunSecret
          ? null
          : typeof aliyunAccessKeySecret === "string" && aliyunAccessKeySecret.trim()
            ? aliyunAccessKeySecret.trim()
            : null,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
  return NextResponse.json({ setting: sanitizeSettingForClient(setting, true) });
}
