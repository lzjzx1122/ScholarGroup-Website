import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { getEffectiveSmtpConfig, sendInviteEmail } from "@/lib/mailer";

const RESEND_COOLDOWN_MS = 60 * 1000;

const BatchInviteSchema = z.object({
  rawInput: z.string().min(3, "请至少输入一个邮箱地址"),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
});

interface ParsedEntry {
  email: string;
  name: string | null;
  raw: string;
  valid: boolean;
}

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function parseBatchInput(rawInput: string): ParsedEntry[] {
  const results: ParsedEntry[] = [];
  const seen = new Set<string>();

  const lines = rawInput
    .split(/\r?\n|;|；/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const allEmailsInLine = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    if (allEmailsInLine && allEmailsInLine.length > 1) {
      for (const em of allEmailsInLine) {
        const lower = em.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          results.push({ email: lower, name: null, raw: em, valid: true });
        }
      }
      continue;
    }

    const match = line.match(EMAIL_RE);
    if (!match) {
      results.push({ email: "", name: null, raw: line, valid: false });
      continue;
    }

    const email = match[0].toLowerCase();
    if (seen.has(email)) continue;
    seen.add(email);

    const remainder = line
      .replace(match[0], "")
      .replace(/[<>,，\t]+/g, " ")
      .trim();
    const name = remainder.length >= 1 && remainder.length <= 30 ? remainder : null;

    results.push({ email, name, raw: line, valid: true });
  }

  return results;
}

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可批量邀请成员" }, { status: 403 });
  }

  const parsed = BatchInviteSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数无效" },
      { status: 400 }
    );
  }

  const { rawInput, role, expiresInDays } = parsed.data;
  const entries = parseBatchInput(rawInput);

  if (entries.length === 0) {
    return NextResponse.json({ error: "未识别到任何邮箱地址" }, { status: 400 });
  }
  if (entries.length > 100) {
    return NextResponse.json({ error: "单次批量邀请最多支持 100 个邮箱" }, { status: 400 });
  }

  // Case-insensitive lookup for existing registered users & unlinked member profiles
  const [allUsers, unlinkedMembers, existingInvites] = await Promise.all([
    prisma.user.findMany({ select: { email: true } }),
    prisma.member.findMany({
      where: { userId: null, email: { not: null } },
      select: { id: true, name: true, email: true },
    }),
    prisma.inviteToken.findMany({
      where: { usedAt: null },
      orderBy: [{ lastSentAt: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const registeredSet = new Set(allUsers.map((u) => u.email.trim().toLowerCase()));
  const unlinkedMemberByEmail = new Map<string, { id: string; name: string }>();
  for (const m of unlinkedMembers) {
    if (m.email) {
      unlinkedMemberByEmail.set(m.email.trim().toLowerCase(), { id: m.id, name: m.name });
    }
  }
  const latestInviteByEmail = new Map<string, (typeof existingInvites)[number]>();
  for (const inv of existingInvites) {
    const key = inv.email.trim().toLowerCase();
    if (!latestInviteByEmail.has(key)) {
      latestInviteByEmail.set(key, inv);
    }
  }

  const smtpConfig = await getEffectiveSmtpConfig();
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000);

  const items: Array<{
    email: string;
    name: string | null;
    status: "created" | "resent" | "cooldown" | "skipped" | "invalid";
    reason?: string;
    inviteUrl?: string;
    mailSent?: boolean;
    mailSkipped?: boolean;
    mailError?: string | null;
  }> = [];

  for (const entry of entries) {
    if (!entry.valid) {
      items.push({
        email: entry.raw,
        name: null,
        status: "invalid",
        reason: "邮箱格式无效",
      });
      continue;
    }

    if (registeredSet.has(entry.email)) {
      items.push({
        email: entry.email,
        name: entry.name,
        status: "skipped",
        reason: "该邮箱已注册登录账号，已跳过发信",
      });
      continue;
    }

    const linkedProfile = unlinkedMemberByEmail.get(entry.email) ?? null;
    const effectiveName = entry.name || linkedProfile?.name || null;
    const prevInvite = latestInviteByEmail.get(entry.email);

    if (prevInvite && prevInvite.expiresAt > now) {
      const elapsedMs = now.getTime() - prevInvite.lastSentAt.getTime();
      const prevUrl = `${baseUrl}/invite/${prevInvite.token}`;
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const remainSec = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000));
        items.push({
          email: entry.email,
          name: effectiveName,
          status: "cooldown",
          reason: `刚刚已发过邀请，请 ${remainSec} 秒后再重发（原链接仍有效）`,
          inviteUrl: prevUrl,
        });
        continue;
      }

      // Reuse unexpired token & extend expiry so both old and new emails work seamlessly
      const updated = await prisma.inviteToken.update({
        where: { id: prevInvite.id },
        data: {
          role,
          memberId: prevInvite.memberId ?? linkedProfile?.id ?? null,
          expiresAt,
          lastSentAt: now,
          sentCount: { increment: 1 },
        },
      });
      await prisma.inviteToken.deleteMany({
        where: {
          usedAt: null,
          id: { not: updated.id },
          email: { equals: entry.email, mode: "insensitive" },
        },
      });

      const inviteUrl = `${baseUrl}/invite/${updated.token}`;
      const mailResult = await sendInviteEmail({
        to: entry.email,
        inviteeName: effectiveName,
        inviteUrl,
        expiresDays: expiresInDays,
        configOverride: smtpConfig,
      });

      items.push({
        email: entry.email,
        name: effectiveName,
        status: "resent",
        reason: `已复用有效链接重发提醒（第 ${updated.sentCount} 次发送）`,
        inviteUrl,
        mailSent: mailResult.sent,
        mailSkipped: Boolean(mailResult.skipped),
        mailError: mailResult.error || null,
      });
      continue;
    }

    // No unexpired invite -> clean up expired unused invites and create a fresh token
    await prisma.inviteToken.deleteMany({
      where: {
        usedAt: null,
        email: { equals: entry.email, mode: "insensitive" },
      },
    });

    const token = crypto.randomBytes(24).toString("hex");
    await prisma.inviteToken.create({
      data: {
        token,
        email: entry.email,
        role,
        memberId: linkedProfile?.id ?? null,
        expiresAt,
        lastSentAt: now,
        sentCount: 1,
        createdById: actor.id,
      },
    });

    const inviteUrl = `${baseUrl}/invite/${token}`;
    const mailResult = await sendInviteEmail({
      to: entry.email,
      inviteeName: effectiveName,
      inviteUrl,
      expiresDays: expiresInDays,
      configOverride: smtpConfig,
    });

    items.push({
      email: entry.email,
      name: effectiveName,
      status: "created",
      inviteUrl,
      mailSent: mailResult.sent,
      mailSkipped: Boolean(mailResult.skipped),
      mailError: mailResult.error || null,
    });
  }

  return NextResponse.json(
    {
      smtpConfigured: Boolean(smtpConfig),
      items,
      summary: {
        total: items.length,
        created: items.filter((i) => i.status === "created").length,
        resent: items.filter((i) => i.status === "resent").length,
        cooldown: items.filter((i) => i.status === "cooldown").length,
        mailSent: items.filter((i) => i.mailSent).length,
        skipped: items.filter((i) => i.status === "skipped").length,
        invalid: items.filter((i) => i.status === "invalid").length,
      },
    },
    { status: 201 }
  );
}
