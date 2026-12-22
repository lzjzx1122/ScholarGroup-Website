import type { MemberCategory } from "@prisma/client";

export type GradeOrderDirection = "ASC" | "DESC";

export interface SortableMember {
  id: string;
  name: string;
  category: MemberCategory;
  title?: string | null;
  enrollYear?: number | null;
  graduationYear?: number | null;
  sortOrder: number;
}

export function normalizeGradeOrder(value?: string | null): GradeOrderDirection {
  return value === "DESC" ? "DESC" : "ASC";
}

/**
 * Parse a 4-digit grade year like "2026级博士生" or "2023届" from text.
 */
export function parseGradeYearFromText(text?: string | null): number | null {
  if (!text) return null;
  const gradeMatch = text.match(/(19\d{2}|20\d{2})\s*级/);
  if (gradeMatch) return Number.parseInt(gradeMatch[1], 10);
  const gradMatch = text.match(/(19\d{2}|20\d{2})\s*届/);
  if (gradMatch) return Number.parseInt(gradMatch[1], 10);
  return null;
}

/**
 * Resolve the effective grade year (xxxx级) used for sorting students & alumni.
 */
export function getMemberGradeYear(member: {
  category: MemberCategory;
  title?: string | null;
  enrollYear?: number | null;
  graduationYear?: number | null;
}): number | null {
  if (
    typeof member.enrollYear === "number" &&
    Number.isFinite(member.enrollYear) &&
    member.enrollYear >= 1950 &&
    member.enrollYear <= 2100
  ) {
    return member.enrollYear;
  }

  const parsedFromTitle = parseGradeYearFromText(member.title);
  if (parsedFromTitle !== null) {
    return parsedFromTitle;
  }

  if (
    member.category === "ALUMNI" &&
    typeof member.graduationYear === "number" &&
    Number.isFinite(member.graduationYear)
  ) {
    return member.graduationYear;
  }

  return null;
}

/**
 * Sort members inside a single category:
 * - FACULTY: strictly by admin-defined `sortOrder` (never by time / year).
 * - PHD / MASTER / UNDERGRAD / ALUMNI / VISITING: by `xxxx级` (enrollYear), then `sortOrder` within the same grade.
 */
export function sortMembersInCategory<T extends SortableMember>(
  members: T[],
  category: MemberCategory,
  gradeOrder: GradeOrderDirection = "ASC"
): T[] {
  return [...members].sort((a, b) => {
    if (category === "FACULTY") {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name, "zh-CN");
    }

    const ya = getMemberGradeYear(a);
    const yb = getMemberGradeYear(b);

    if (ya !== null && yb === null) return -1;
    if (ya === null && yb !== null) return 1;
    if (ya !== null && yb !== null && ya !== yb) {
      return gradeOrder === "ASC" ? ya - yb : yb - ya;
    }

    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, "zh-CN");
  });
}
