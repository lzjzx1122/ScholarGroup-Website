export interface LabMemberCandidate {
  id: string;
  name: string;
  englishName: string | null;
}

export interface MatchedAuthor {
  memberId: string;
  authorOrder: number;
}

function normalizeNameTokens(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
}

function reversedNameTokens(englishName: string): string {
  const parts = englishName.trim().split(/\s+/);
  if (parts.length < 2) return normalizeNameTokens(englishName);
  return normalizeNameTokens([...parts.slice(1), parts[0]].join(" "));
}

/**
 * Match author names in a publication's authorsText against research group members
 * (supports Chinese names as well as English/Pinyin in normal or reversed order).
 */
export function matchLabMembers(
  authorsText: string,
  members: LabMemberCandidate[]
): MatchedAuthor[] {
  const authorList = authorsText
    .split(/,|;|\band\b/i)
    .map((a) => a.trim())
    .filter(Boolean);

  const matched: MatchedAuthor[] = [];
  const seen = new Set<string>();

  authorList.forEach((author, idx) => {
    const normAuthor = normalizeNameTokens(author);
    if (!normAuthor) return;

    for (const member of members) {
      if (seen.has(member.id)) continue;
      const zhNorm = normalizeNameTokens(member.name);
      const enNorm = member.englishName ? normalizeNameTokens(member.englishName) : "";
      const enRev = member.englishName ? reversedNameTokens(member.englishName) : "";

      if (
        (zhNorm && normAuthor === zhNorm) ||
        (enNorm && (normAuthor === enNorm || normAuthor === enRev))
      ) {
        seen.add(member.id);
        matched.push({ memberId: member.id, authorOrder: idx + 1 });
        break;
      }
    }
  });

  return matched;
}
