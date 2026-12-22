import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

/**
 * Locate the Acknowledgement / Funding / 致谢 block inside full paper text.
 * If the input is already a short snippet (< 2500 chars) without a clear heading,
 * parse the entire input directly.
 */
export function extractAcknowledgementSection(fullText: string): string {
  const normalized = fullText.replace(/\r\n/g, "\n");

  // Search for Acknowledgement / Funding / 致谢 headings (preferring the last match before References)
  const headingRegex =
    /(?:^|\n)\s*(?:(?:\d+(?:\.\d+)*|[IVX]+)\.?\s*)?(?:acknowledg(?:e)?ments?|funding(?:\s+information|\s+statement)?|grant\s+support|致\s*谢|基金资助|资助项目)\b[:.\s-]*/gi;

  const matches = [...normalized.matchAll(headingRegex)];
  if (matches.length === 0) {
    // If short pasted snippet, treat whole text as Ack; if full paper, inspect tail 25%
    if (normalized.length <= 3000) return normalized;
    return normalized.slice(Math.floor(normalized.length * 0.72));
  }

  // Pick the last heading match (Acknowledgements almost always appear right before References)
  const lastMatch = matches[matches.length - 1];
  const startIdx = (lastMatch.index ?? 0) + lastMatch[0].length;
  const after = normalized.slice(startIdx, startIdx + 4500);

  // Stop at References / Bibliography / Appendix / Author Bio
  const endMatch = after.match(
    /\n\s*(?:(?:\d+(?:\.\d+)*|[IVX]+)\.?\s*)?(?:references|bibliography|appendix|biography|biographies|参\s*考\s*文\s*献)\b/i
  );
  return endMatch && endMatch.index !== undefined ? after.slice(0, endMatch.index) : after;
}

/**
 * Single unified left-to-right regex for academic grant / funding numbers.
 * Using ONE combined regex guarantees 100% preservation of original appearance order.
 */
const GRANT_TOKEN_REGEX = new RegExp(
  [
    // 1. National Key R&D Program of China (e.g. 2023YFB4502100, 2021ZD0110100, 2022YFC3300102)
    String.raw`\b20\d{2}[A-Z]{2,4}\d{5,8}\b`,
    // 2. Provincial / Municipal / Special alphanumeric programs (e.g. 23ZR1430000, 22DZ2229005, 24YF1421000, 2024M751982, JCYJ20220530143600001, GZKJ202301)
    String.raw`\b(?:[12]\d|20\d{2})[A-Z]{1,4}\d{5,9}\b`,
    String.raw`\b[A-Z]{2,6}20\d{2}[A-Z0-9-]{4,18}\b`,
    // 3. NSFC Major / Joint / Special prefixed codes (e.g. U23A20309, T2425012, W2411001)
    String.raw`\b[UTW]\d{2}[A-Z]?\d{4,6}\b`,
    // 4. Hyphenated / slashed grant codes (e.g. CNS-2145678, CCF-HuaweiSY202401, DE-SC0021234, 2023-JM-001, HR0011-22-C-0001, No. XDB-...)
    String.raw`\b[A-Z]{2,8}(?:-[A-Za-z0-9]{2,}){1,4}\b`,
    String.raw`\b20\d{2}-[A-Z0-9]{2,}(?:-[A-Z0-9]{2,}){1,3}\b`,
    // 5. Classic 7–9 digit numeric grant numbers (e.g. NSFC 62372290, 62132014, 92370101, ERC 101045123)
    String.raw`\b[1-9]\d{6,8}\b`,
  ].join("|"),
  "g"
);

const FALSE_POSITIVE_WORDS = new Set([
  "UTF-8",
  "TCP-IP",
  "HTTP-2",
  "PCI-E",
  "PCIE-4",
  "PCIE-5",
  "X86-64",
  "ARM-64",
  "AI-ML",
  "END-TO-END",
  "STATE-OF-THE-ART",
  "REAL-TIME",
  "FINE-GRAINED",
  "MULTI-TENANT",
  "LARGE-SCALE",
  "HIGH-PERFORMANCE",
  "CROSS-NODE",
  "OPEN-SOURCE",
  "NON-VOLATILE",
  "PRE-PRINT",
]);

function isLikelyGrantCode(token: string, contextBefore: string): boolean {
  const upper = token.toUpperCase();
  if (FALSE_POSITIVE_WORDS.has(upper)) return false;

  // Reject tokens containing no digits at all (e.g. "REAL-TIME", "IN-MEMORY")
  if (!/\d/.test(token)) return false;

  // Reject DOI fragments (preceded by "10." or "doi.org/")
  if (/(?:10\.\d{4,5}\/|doi[:/\s]+)$/i.test(contextBefore)) return false;

  // Reject pure 7-8 digit dates (YYYYMMDD like 20240512)
  if (/^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(token)) return false;

  // Reject pure hyphenated year ranges like 2023-2026
  if (/^(?:19|20)\d{2}-(?:19|20)\d{2}$/.test(token)) return false;

  // Reject ISBN/ISSN-like or hardware model names (e.g. RTX-4090, A100-80GB)
  if (/^(?:RTX|GTX|CPU|GPU|TPU|DDR|SSD|NVME|USB|PCI|IEEE|ACM|ISBN|ISSN)-/i.test(token)) {
    return false;
  }

  return true;
}

/**
 * Extract funding grant numbers from Acknowledgement text in STRICT original appearance order.
 * Deduplicates while always keeping the first occurrence position.
 */
export function extractFundingGrants(rawText: string, alreadyAckSection = false): string[] {
  if (!rawText || !rawText.trim()) return [];

  const section = alreadyAckSection ? rawText : extractAcknowledgementSection(rawText);
  // Join hyphenated line wraps inside PDF text (e.g. "2023YFB-\n4502100" -> "2023YFB4502100" or keep intentional hyphens)
  const cleaned = section
    .replace(/\r\n/g, "\n")
    .replace(/([A-Z0-9])-\n\s*([A-Z0-9])/g, "$1-$2")
    .replace(/\s+/g, " ");

  const results: string[] = [];
  const seen = new Set<string>();

  for (const match of cleaned.matchAll(GRANT_TOKEN_REGEX)) {
    const token = match[0].trim();
    const idx = match.index ?? 0;
    const before = cleaned.slice(Math.max(0, idx - 24), idx);

    if (!isLikelyGrantCode(token, before)) continue;

    // Deduplicate case-insensitively while preserving first appearance order & original casing
    const key = token.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      results.push(token);
    }
  }

  return results;
}

/**
 * Extract funding grant numbers directly from a local PDF file using poppler `pdftotext`.
 */
export async function extractFundingFromPdf(pdfFilePath: string): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync(
      "pdftotext",
      ["-enc", "UTF-8", pdfFilePath, "-"],
      { maxBuffer: 20 * 1024 * 1024, timeout: 15000 }
    );
    if (!stdout || !stdout.trim()) return [];
    return extractFundingGrants(stdout, false);
  } catch {
    return [];
  }
}

/**
 * Parse a user-edited funding grants input string (comma / newline / semicolon separated)
 * while strictly preserving input order and removing duplicates.
 */
export function normalizeFundingGrantsList(items: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const t = raw.trim();
    if (!t) continue;
    const key = t.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(t);
    }
  }
  return out;
}
