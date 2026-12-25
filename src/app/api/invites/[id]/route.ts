import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentActor, isAdmin } from "@/lib/permissions";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentActor();
  if (!isAdmin(actor)) {
    return NextResponse.json({ error: "仅管理员可撤销邀请" }, { status: 403 });
  }

  const { id } = await context.params;
  const invite = await prisma.inviteToken.findUnique({ where: { id } });
  if (!invite) {
    return NextResponse.json({ error: "邀请记录不存在" }, { status: 404 });
  }
  if (invite.usedAt) {
    return NextResponse.json({ error: "该邀请已被使用，无法撤销" }, { status: 400 });
  }

  await prisma.inviteToken.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
