import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { getEffectiveSmtpConfig, sendMail, type EffectiveSmtpConfig } from "@/lib/mailer";

const TestEmailSchema = z.object({
  to: z.string().email("请输入有效的测试收件邮箱"),
  smtpHost: z.string().optional().nullable(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().nullable(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().optional().nullable(),
  smtpPass: z.string().optional().nullable(),
  smtpFrom: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可测试发信配置" }, { status: 403 });
  }

  const parsed = TestEmailSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数校验失败" },
      { status: 400 }
    );
  }

  const savedSetting = await prisma.labSetting.findUnique({
    where: { id: "default" },
    select: { labName: true, smtpPass: true },
  });
  const savedCfg = await getEffectiveSmtpConfig();

  const host = parsed.data.smtpHost?.trim() || savedCfg?.host || "";
  const user = parsed.data.smtpUser?.trim() || savedCfg?.user || "";
  const pass =
    parsed.data.smtpPass?.trim() ||
    savedSetting?.smtpPass?.trim() ||
    savedCfg?.pass ||
    "";
  const port = parsed.data.smtpPort || savedCfg?.port || 465;
  const secure =
    parsed.data.smtpSecure !== undefined
      ? parsed.data.smtpSecure
      : savedCfg?.secure ?? port === 465;
  const labName = savedSetting?.labName?.trim() || "司辰";
  const rawFrom = parsed.data.smtpFrom?.trim() || savedCfg?.from || user;
  const from = rawFrom.includes("<") ? rawFrom : `"${labName}研究组" <${rawFrom}>`;

  if (!host || !user || !pass) {
    return NextResponse.json(
      { error: "请先完整填写 SMTP 服务器、发信账号与密码/授权码" },
      { status: 400 }
    );
  }

  const override: EffectiveSmtpConfig = { host, port, secure, user, pass, from, labName };
  const result = await sendMail({
    to: parsed.data.to.trim(),
    subject: `【${labName}研究组】SMTP 发信测试成功`,
    text: `你好，这是一封来自 ${labName}研究组网站后台的 SMTP 连通性测试邮件。收到此邮件即表示批量成员邀请与密码重置邮件发送功能已配置就绪。`,
    html: `<p>你好，这是一封来自 <strong>${labName}研究组</strong> 网站后台的 SMTP 连通性测试邮件。</p><p>收到此邮件即表示批量成员邀请与密码重置邮件发送功能已配置就绪。</p>`,
    configOverride: override,
  });

  if (!result.sent) {
    return NextResponse.json(
      { error: `测试邮件发送失败：${result.error || "请检查主机、端口与授权码"}` },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}
