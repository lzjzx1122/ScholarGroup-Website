import { headers } from "next/headers";
import { auth } from "./auth";
import { prisma } from "./prisma";
import type { ContentStatus, UserRole } from "@prisma/client";

export interface CurrentActor {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  memberId: string | null;
  profileCompleted: boolean;
}

export async function getCurrentActor(): Promise<CurrentActor | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) {
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      member: { select: { id: true, profileCompleted: true } },
    },
  });

  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    isActive: dbUser.isActive,
    memberId: dbUser.member?.id ?? null,
    profileCompleted: dbUser.member ? dbUser.member.profileCompleted : true,
  };
}

export function needsProfileOnboarding(actor: CurrentActor | null): boolean {
  return Boolean(actor && actor.memberId && !actor.profileCompleted);
}

export function isAdmin(
  actor: CurrentActor | null
): actor is CurrentActor & { role: "ADMIN" } {
  return Boolean(actor && actor.role === "ADMIN");
}

/**
 * Resolve allowed target status based on actor role.
 * Members may only save DRAFT or submit PENDING_REVIEW; only ADMIN can publish.
 */
export function resolveWritableStatus(
  actor: CurrentActor,
  requestedStatus?: ContentStatus
): ContentStatus {
  if (actor.role === "ADMIN") {
    return requestedStatus ?? "PUBLISHED";
  }
  if (requestedStatus === "PENDING_REVIEW") {
    return "PENDING_REVIEW";
  }
  return "DRAFT";
}

export function canEditSubmission(
  actor: CurrentActor,
  record: { submittedById: string | null; status: ContentStatus }
): boolean {
  if (actor.role === "ADMIN") {
    return true;
  }
  return record.submittedById === actor.id && record.status !== "PUBLISHED";
}
