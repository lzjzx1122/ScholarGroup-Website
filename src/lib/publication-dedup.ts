export function normalizeDoi(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "")
    .trim()
    .toLowerCase();
}

export function normalizeArxivId(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^https?:\/\/arxiv\.org\/(?:abs|pdf)\//i, "")
    .replace(/^arxiv:\s*/i, "")
    .replace(/\.pdf$/i, "")
    .replace(/v\d+$/i, "")
    .trim()
    .toLowerCase();
}

export function normalizePubTitle(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  doi?: string | null;
  arxivId?: string | null;
  year: number;
  status: string;
}

export interface DuplicateMatch<T extends DuplicateCandidate = DuplicateCandidate> {
  item: T;
  reason: "DOI" | "arXiv ID" | "论文标题";
}

/**
 * Find an existing publication matching by DOI, arXiv ID, or normalized title.
 */
export function findDuplicatePublication<T extends DuplicateCandidate>(
  input: { title?: string | null; doi?: string | null; arxivId?: string | null },
  existing: T[]
): DuplicateMatch<T> | null {
  const normDoi = normalizeDoi(input.doi);
  const normArxiv = normalizeArxivId(input.arxivId);
  const normTitle = normalizePubTitle(input.title);

  if (normDoi) {
    const byDoi = existing.find((p) => normalizeDoi(p.doi) === normDoi);
    if (byDoi) return { item: byDoi, reason: "DOI" };
  }

  if (normArxiv) {
    const byArxiv = existing.find((p) => normalizeArxivId(p.arxivId) === normArxiv);
    if (byArxiv) return { item: byArxiv, reason: "arXiv ID" };
  }

  if (normTitle.length >= 6) {
    const byTitle = existing.find((p) => normalizePubTitle(p.title) === normTitle);
    if (byTitle) return { item: byTitle, reason: "论文标题" };
  }

  return null;
}
