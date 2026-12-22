import nodemailer from "nodemailer";
import { prisma } from "./prisma";

export interface EffectiveSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  labName: string;
}

export async function getEffectiveSmtpConfig(): Promise<EffectiveSmtpConfig | null> {
  const setting = await prisma.labSetting.findUnique({
    where: { id: "default" },
    select: {
      labName: true,
      smtpHost: true,
      smtpPort: true,
      smtpSecure: true,
      smtpUser: true,
      smtpPass: true,
      smtpFrom: true,
    },
  });

  const host = setting?.smtpHost?.trim() || process.env.SMTP_HOST?.trim() || "";
  const user = setting?.smtpUser?.trim() || process.env.SMTP_USER?.trim() || "";
  const pass = setting?.smtpPass?.trim() || process.env.SMTP_PASS?.trim() || "";
  if (!host || !user || !pass) {
    return null;
  }

  const rawPort =
    setting?.smtpPort ??
    (process.env.SMTP_PORT ? Number.parseInt(process.env.SMTP_PORT, 10) : 465);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;

  const secure =
    setting?.smtpHost?.trim()
      ? setting.smtpSecure
      : process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true"
        : port === 465;

  const labName = setting?.labName?.trim() || "司辰";
  const rawFrom = setting?.smtpFrom?.trim() || process.env.SMTP_FROM?.trim() || user;
  const from = rawFrom.includes("<") ? rawFrom : `"${labName}研究组" <${rawFrom}>`;

  return { host, port, secure, user, pass, from, labName };
}

export interface SendMailResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export async function sendMail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  configOverride?: EffectiveSmtpConfig;
}): Promise<SendMailResult> {
  const cfg = params.configOverride ?? (await getEffectiveSmtpConfig());
  if (!cfg) {
    return {
      sent: false,
      skipped: true,
      error: "尚未配置 SMTP 发信服务",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    await transporter.sendMail({
      from: cfg.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "邮件发送失败",
    };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendInviteEmail(params: {
  to: string;
  inviteeName?: string | null;
  inviteUrl: string;
  expiresDays: number;
  configOverride?: EffectiveSmtpConfig | null;
}): Promise<SendMailResult> {
  const cfg = params.configOverride !== undefined ? params.configOverride : await getEffectiveSmtpConfig();
  if (!cfg) {
    return { sent: false, skipped: true, error: "尚未配置 SMTP 发信服务" };
  }

  const greeting = params.inviteeName?.trim() ? `${params.inviteeName.trim()}，你好：` : "你好：";
  const subject = `【${cfg.labName}研究组】成员账号激活邀请`;
  const text = [
    greeting,
    "",
    `欢迎加入 ${cfg.labName}研究组官方网站！管理员已为你开通成员注册邀请。`,
    "请点击以下一次性链接设置登录密码并激活账号，登录后按提示完善个人主页必填信息（中英文姓名、分组、头像、头衔、年级与研究方向）：",
    "",
    params.inviteUrl,
    "",
    `该链接将在 ${params.expiresDays} 天后过期，仅限使用一次。如非本人操作，请忽略此邮件。`,
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #171a1f; background: #faf8f4; border: 1px solid #e6e0d5;">
      <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #c58b2e; margin: 0 0 8px;">Member Invitation</p>
      <h2 style="margin: 0 0 16px; font-size: 20px; color: #081527;">欢迎加入 ${escapeHtml(cfg.labName)}研究组</h2>
      <p style="font-size: 14px; line-height: 1.7; margin: 0 0 12px;">${escapeHtml(greeting)}</p>
      <p style="font-size: 14px; line-height: 1.7; margin: 0 0 20px;">
        管理员已为你生成研究组网站专属注册激活链接。请点击下方按钮设置登录密码，登录后请及时完善个人主页必填信息（中文名、英文名、身份分组、头像、头衔、年级与研究方向），保存后将自动展示在前台团队成员页面。
      </p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(params.inviteUrl)}" style="display: inline-block; background: #163661; color: #ffffff; text-decoration: none; padding: 11px 22px; font-size: 14px; font-weight: 600; border-radius: 4px;">
          激活账号并设置密码
        </a>
      </p>
      <p style="font-size: 12px; color: #6b7280; word-break: break-all; margin: 0 0 12px;">
        如按钮无法点击，请复制以下链接到浏览器打开：<br/>
        <a href="${escapeHtml(params.inviteUrl)}" style="color: #163661;">${escapeHtml(params.inviteUrl)}</a>
      </p>
      <p style="font-size: 12px; color: #6b7280; border-top: 1px solid #e6e0d5; padding-top: 12px; margin: 16px 0 0;">
        本链接 ${params.expiresDays} 天内有效且仅限使用一次。
      </p>
    </div>
  `;

  return sendMail({ to: params.to, subject, text, html, configOverride: cfg });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  userName: string;
  resetUrl: string;
}): Promise<SendMailResult> {
  const cfg = await getEffectiveSmtpConfig();
  if (!cfg) {
    return { sent: false, skipped: true, error: "尚未配置 SMTP 发信服务" };
  }

  const subject = `【${cfg.labName}研究组】账号密码重置链接`;
  const text = [
    `${params.userName}，你好：`,
    "",
    `${cfg.labName}研究组管理员已为你生成一次性密码重置链接。请点击下方链接重新设置登录密码：`,
    "",
    params.resetUrl,
    "",
    "本链接 24 小时内有效且仅限使用一次。重置成功后，你此前在其他设备的登录态将被自动注销。",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #171a1f; background: #faf8f4; border: 1px solid #e6e0d5;">
      <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #c58b2e; margin: 0 0 8px;">Password Reset</p>
      <h2 style="margin: 0 0 16px; font-size: 20px; color: #081527;">重置你的研究组后台登录密码</h2>
      <p style="font-size: 14px; line-height: 1.7; margin: 0 0 12px;">${escapeHtml(params.userName)}，你好：</p>
      <p style="font-size: 14px; line-height: 1.7; margin: 0 0 20px;">
        管理员已为你生成一次性密码重置链接。请点击下方按钮设置新的登录密码（至少 8 位）：
      </p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(params.resetUrl)}" style="display: inline-block; background: #163661; color: #ffffff; text-decoration: none; padding: 11px 22px; font-size: 14px; font-weight: 600; border-radius: 4px;">
          前往重设密码
        </a>
      </p>
      <p style="font-size: 12px; color: #6b7280; word-break: break-all; margin: 0 0 12px;">
        如按钮无法点击，请复制以下链接到浏览器打开：<br/>
        <a href="${escapeHtml(params.resetUrl)}" style="color: #163661;">${escapeHtml(params.resetUrl)}</a>
      </p>
      <p style="font-size: 12px; color: #6b7280; border-top: 1px solid #e6e0d5; padding-top: 12px; margin: 16px 0 0;">
        本链接 24 小时内有效且仅限使用一次，重设完成后所有旧登录会话将立即失效。
      </p>
    </div>
  `;

  return sendMail({ to: params.to, subject, text, html, configOverride: cfg });
}
