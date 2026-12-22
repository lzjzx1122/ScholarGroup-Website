import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";
import { getEffectiveSmtpConfig, sendInviteEmail } from "@/lib/mailer";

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
    // Check if the line has multiple emails separated by commas/spaces without names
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

    // Extract optional name from formats like "email, 张三" or "张三 <email>"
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

  const validEmails = entries.filter((e) => e.valid).map((e) => e.email);
  const existingUsers = await prisma.user.findMany({
    where: { email: { in: validEmails } },
    select: { email: true },
  });
  const existingSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));

  const smtpConfig = await getEffectiveSmtpConfig();
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.nextUrl.origin ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

  const items: Array<{
    email: string;
    name: string | null;
    status: "created" | "skipped" | "invalid";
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

    if (existingSet.has(entry.email)) {
      items.push({
        email: entry.email,
        name: entry.name,
        status: "skipped",
        reason: "该邮箱已存在登录账号",
      });
      continue;
    }

    // Remove previous unused invites for the same email
    await prisma.inviteToken.deleteMany({
      where: { usedAt: null, email: entry.email },
    });

    const token = crypto.randomBytes(24).toString("hex");
    await prisma.inviteToken.create({
      data: {
        token,
        email: entry.email,
        role,
        memberId: null,
        expiresAt,
        createdById: actor.id,
      },
    });

    const inviteUrl = `${baseUrl}/invite/${token}`;
    const mailResult = await sendInviteEmail({
      to: entry.email,
      inviteeName: entry.name,
      inviteUrl,
      expiresDays: expiresInDays,
      configOverride: smtpConfig,
    });

    items.push({
      email: entry.email,
      name: entry.name,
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
        mailSent: items.filter((i) => i.mailSent).length,
        skipped: items.filter((i) => i.status === "skipped").length,
        invalid: items.filter((i) => i.status === "invalid").length,
      },
    },
    { status: 201 }
  );
}
