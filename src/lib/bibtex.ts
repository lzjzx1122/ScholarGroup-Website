import type { VenueType } from "@prisma/client";
import { extractVenueShort } from "./venue";
import { extractFundingGrants, normalizeFundingGrantsList } from "./funding";
export {
  matchLabMembers,
  type LabMemberCandidate,
  type MatchedAuthor,
} from "./author-match";

export interface ParsedPublication {
  title: string;
  authorsText: string;
  authorsWithAffiliation?: string;
  venue: string;
  venueShort: string;
  venueType: VenueType;
  year: number;
  publishedDate?: string;
  conferenceDate?: string;
  conferenceLocation?: string;
  conferenceCountry?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  arxivId?: string;
  abstract?: string;
  projectUrl?: string;
  bibtex?: string;
  fundingGrants?: string[];
}

const MONTH_MAP: Record<string, string> = {
  jan: "01", january: "01", "1": "01", "01": "01",
  feb: "02", february: "02", "2": "02", "02": "02",
  mar: "03", march: "03", "3": "03", "03": "03",
  apr: "04", april: "04", "4": "04", "04": "04",
  may: "05", "5": "05", "05": "05",
  jun: "06", june: "06", "6": "06", "06": "06",
  jul: "07", july: "07", "7": "07", "07": "07",
  aug: "08", august: "08", "8": "08", "08": "08",
  sep: "09", sept: "09", september: "09", "9": "09", "09": "09",
  oct: "10", october: "10", "10": "10",
  nov: "11", november: "11", "11": "11",
  dec: "12", december: "12", "12": "12",
};

const KNOWN_COUNTRIES = [
  "United States of America",
  "United States",
  "United Kingdom",
  "South Korea",
  "North Korea",
  "Hong Kong SAR",
  "Hong Kong",
  "Hongkong",
  "New Zealand",
  "Saudi Arabia",
  "South Africa",
  "Czech Republic",
  "China",
  "USA",
  "U.S.A.",
  "UK",
  "Singapore",
  "Greece",
  "Japan",
  "Korea",
  "Germany",
  "France",
  "Canada",
  "Australia",
  "Switzerland",
  "Netherlands",
  "Italy",
  "Spain",
  "Sweden",
  "Finland",
  "Denmark",
  "Norway",
  "Austria",
  "Belgium",
  "Ireland",
  "Portugal",
  "Poland",
  "India",
  "Israel",
  "Brazil",
  "Mexico",
  "Russia",
  "Taiwan",
  "Macau",
  "Macao",
  "Malaysia",
  "Thailand",
  "Vietnam",
  "Turkey",
  "Egypt",
  "UAE",
];

const COUNTRY_PATTERN = KNOWN_COUNTRIES
  .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|");

const ORG_KEYWORD_RE =
  /\b(university|universität|universite|université|institute|college|school|faculty|department|dept\.?|lab|laboratory|laboratories|academy|center|centre|research|telecom|ltd\.?|inc\.?|corp\.?|company|co\.|group|technology|technologies|systems|hospital|polytechnic|eth|mit|cmu|cnrs|inria|huawei|alibaba|tencent|bytedance|google|microsoft|meta|amazon|nvidia|intel|ibm|amd|lenovo|baidu|ant\b|apple)\b/i;

export function splitLocationAndCountry(raw?: string | null): {
  location?: string;
  country?: string;
} {
  if (!raw || !raw.trim()) return {};
  const cleaned = raw.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
  const re = new RegExp(`^(.*?)(?:,\\s*|\\s+)(${COUNTRY_PATTERN})\\.?$`, "i");
  const m = cleaned.match(re);
  if (m) {
    const loc = m[1].replace(/[,\s]+$/g, "").trim();
    const country = m[2].replace(/\.$/, "").trim();
    return {
      location: loc || country,
      country,
    };
  }
  return { location: cleaned };
}

function stripTrailingCityCountry(segment: string): string {
  let s = segment.replace(/\s+/g, " ").trim().replace(/[,;\s]+$/, "");
  if (!s) return "";

  const countryRe = new RegExp(`(?:,\\s*|\\s+)(${COUNTRY_PATTERN})\\.?$`, "i");
  const hadCountry = countryRe.test(s);
  if (hadCountry) {
    s = s.replace(countryRe, "").replace(/[,;\s]+$/, "");
  }

  if (hadCountry) {
    for (let step = 0; step < 2; step++) {
      const lastComma = s.lastIndexOf(",");
      if (lastComma <= 0) break;
      const tail = s.slice(lastComma + 1).trim();
      if (!tail || ORG_KEYWORD_RE.test(tail)) break;
      if (tail.length <= 28 && !/\b(and|of|for)\b/i.test(tail)) {
        s = s.slice(0, lastComma).trim();
      } else {
        break;
      }
    }
  }

  return s.replace(/[,;\s]+$/, "").trim();
}

export function cleanInstitutionNames(rawAffiliations: Array<{ name?: string }>): string[] {
  const results: string[] = [];
  const seen = new Set<string>();
  const splitCompoundRe = new RegExp(`(?<=\\b(?:${COUNTRY_PATTERN}))\\.?\\s+and\\s+`, "i");

  for (const aff of rawAffiliations) {
    const rawName = aff?.name?.trim();
    if (!rawName) continue;

    const pieces = rawName
      .split(splitCompoundRe)
      .flatMap((p) => p.split(/\s*;\s*/))
      .map((p) => stripTrailingCityCountry(p))
      .filter(Boolean);

    for (const inst of pieces) {
      const key = inst.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        results.push(inst);
      }
    }
  }

  return results;
}

function formatDateParts(dateParts?: number[][]): string | undefined {
  const first = dateParts?.[0];
  if (!first || !first[0]) return undefined;
  const y = String(first[0]);
  if (!first[1]) return y;
  const m = String(first[1]).padStart(2, "0");
  if (!first[2]) return `${y}-${m}`;
  const d = String(first[2]).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildAuthorsWithAffiliation(
  authors?: Array<{
    given?: string;
    family?: string;
    name?: string;
    affiliation?: Array<{ name?: string }>;
  }>
): string | undefined {
  if (!authors || authors.length === 0) return undefined;
  let anyAffiliation = false;
  const parts = authors
    .map((a) => {
      const fullName = a.given && a.family ? `${a.given} ${a.family}` : a.name || a.family || "";
      if (!fullName.trim()) return "";
      const insts = cleanInstitutionNames(a.affiliation || []);
      if (insts.length > 0) {
        anyAffiliation = true;
        return `${fullName.trim()} (${insts.join("; ")})`;
      }
      return fullName.trim();
    })
    .filter(Boolean);

  return anyAffiliation ? parts.join(", ") : undefined;
}

function cleanLatex(input: string): string {
  return input
    .replace(/\s+/g, " ")
    .replace(/[{}]/g, "")
    .trim();
}

function normalizeAuthors(rawAuthors: string): string {
  const parts = rawAuthors
    .split(/\s+and\s+/i)
    .map((author) => {
      const cleaned = cleanLatex(author);
      if (cleaned.includes(",")) {
        const [last, first] = cleaned.split(",").map((s) => s.trim());
        return first ? `${first} ${last}` : last;
      }
      return cleaned;
    })
    .filter(Boolean);
  return parts.join(", ");
}

function mapBibtexType(entryType: string): VenueType {
  const t = entryType.toLowerCase();
  if (t === "article") return "JOURNAL";
  if (t === "inproceedings" || t === "conference" || t === "proceedings") return "CONFERENCE";
  if (t === "phdthesis" || t === "mastersthesis") return "THESIS";
  if (t === "book" || t === "inbook" || t === "incollection") return "BOOK";
  return "PREPRINT";
}

/**
 * Lightweight, zero-dependency BibTeX parser supporting nested braces and quotes.
 */
export function parseBibtex(raw: string): ParsedPublication {
  const trimmed = raw.trim();
  const headerMatch = trimmed.match(/^@(\w+)\s*\{\s*([^,\s]+)\s*,([\s\S]*)\}\s*$/);
  if (!headerMatch) {
    throw new Error("无法解析 BibTeX 格式，请确认包含完整的 @type{key, ...} 结构。");
  }

  const entryType = headerMatch[1];
  const body = headerMatch[3];
  const fields: Record<string, string> = {};

  let i = 0;
  const n = body.length;
  while (i < n) {
    while (i < n && /[\s,]/.test(body[i])) i++;
    if (i >= n) break;

    const keyStart = i;
    while (i < n && /[a-zA-Z0-9_-]/.test(body[i])) i++;
    const key = body.slice(keyStart, i).toLowerCase();
    if (!key) break;

    while (i < n && /\s/.test(body[i])) i++;
    if (body[i] !== "=") break;
    i++;
    while (i < n && /\s/.test(body[i])) i++;

    let value = "";
    if (body[i] === "{") {
      let depth = 0;
      i++;
      const valStart = i;
      while (i < n) {
        if (body[i] === "{" && body[i - 1] !== "\\") depth++;
        else if (body[i] === "}" && body[i - 1] !== "\\") {
          if (depth === 0) {
            value = body.slice(valStart, i);
            i++;
            break;
          }
          depth--;
        }
        i++;
      }
    } else if (body[i] === '"') {
      i++;
      const valStart = i;
      while (i < n) {
        if (body[i] === '"' && body[i - 1] !== "\\") {
          value = body.slice(valStart, i);
          i++;
          break;
        }
        i++;
      }
    } else {
      const valStart = i;
      while (i < n && body[i] !== "," && body[i] !== "\n") i++;
      value = body.slice(valStart, i).trim();
    }

    fields[key] = value.trim();
  }

  const title = cleanLatex(fields.title || "");
  if (!title) {
    throw new Error("BibTeX 中缺少 title 字段。");
  }

  const authorsText = fields.author ? normalizeAuthors(fields.author) : "";
  const venue = cleanLatex(
    fields.booktitle ||
      fields.journal ||
      fields.archiveprefix ||
      fields.publisher ||
      "Preprint"
  );
  const yearNum = Number.parseInt(cleanLatex(fields.year || ""), 10);
  const year = Number.isFinite(yearNum) ? yearNum : new Date().getFullYear();

  let arxivId = fields.eprint ? cleanLatex(fields.eprint) : undefined;
  if (!arxivId && fields.url) {
    const m = fields.url.match(/arxiv\.org\/(?:abs|pdf)\/([0-9]{4}\.[0-9]{4,5}(?:v\d+)?)/i);
    if (m) arxivId = m[1];
  }

  const ackSource = [
    fields.funding,
    fields.grant,
    fields.grants,
    fields.acknowledgement,
    fields.acknowledgment,
    fields.acknowledgements,
    fields.acknowledgments,
    fields.note,
  ]
    .filter(Boolean)
    .join(" ");
  const fundingGrants = ackSource ? extractFundingGrants(ackSource, true) : [];

  const parsedLocation = splitLocationAndCountry(
    cleanLatex(fields.location || fields.address || "")
  );
  const rawMonth = cleanLatex(fields.month || "").toLowerCase();
  const parsedMonth = MONTH_MAP[rawMonth];
  const publishedDate = parsedMonth ? `${year}-${parsedMonth}` : undefined;
  const rawPages = fields.pages ? cleanLatex(fields.pages).replace(/--+/g, "-") : undefined;
  const volume = fields.volume ? cleanLatex(fields.volume) : undefined;
  const issue = fields.number
    ? cleanLatex(fields.number)
    : fields.issue
      ? cleanLatex(fields.issue)
      : undefined;

  return {
    title,
    authorsText,
    venue,
    venueShort: extractVenueShort(venue),
    venueType: arxivId && venue.toLowerCase().includes("arxiv") ? "PREPRINT" : mapBibtexType(entryType),
    year,
    publishedDate,
    conferenceLocation: parsedLocation.location,
    conferenceCountry: parsedLocation.country,
    volume,
    issue,
    pages: rawPages,
    doi: fields.doi ? cleanLatex(fields.doi) : undefined,
    arxivId,
    abstract: fields.abstract ? cleanLatex(fields.abstract) : undefined,
    projectUrl: fields.url ? cleanLatex(fields.url) : undefined,
    bibtex: trimmed,
    fundingGrants,
  };
}

function extractCrossrefGrants(
  funders?: Array<{ name?: string; award?: string[] }>
): string[] {
  const rawAwards: string[] = [];
  for (const funder of funders || []) {
    for (const award of funder.award || []) {
      const trimmed = award?.trim();
      if (!trimmed) continue;
      // Split compound award strings like "62232011, and U25B2021" while preserving order
      if (/[,;&]|\band\b/i.test(trimmed)) {
        const extracted = extractFundingGrants(trimmed, true);
        if (extracted.length > 0) {
          rawAwards.push(...extracted);
          continue;
        }
        const split = trimmed
          .split(/\s*(?:,|;|&|\band\b)\s*/i)
          .map((s) => s.trim())
          .filter(Boolean);
        rawAwards.push(...split);
      } else {
        rawAwards.push(trimmed);
      }
    }
  }
  return normalizeFundingGrantsList(rawAwards);
}

interface CrossrefMessage {
  title?: string[];
  author?: Array<{
    given?: string;
    family?: string;
    name?: string;
    affiliation?: Array<{ name?: string }>;
  }>;
  "container-title"?: string[];
  type?: string;
  published?: { "date-parts"?: number[][] };
  "published-online"?: { "date-parts"?: number[][] };
  "published-print"?: { "date-parts"?: number[][] };
  issued?: { "date-parts"?: number[][] };
  event?: {
    name?: string;
    location?: string;
    start?: { "date-parts"?: number[][] };
    end?: { "date-parts"?: number[][] };
  };
  volume?: string;
  issue?: string;
  page?: string;
  "article-number"?: string;
  abstract?: string;
  URL?: string;
  funder?: Array<{ name?: string; award?: string[] }>;
}

function extractExtendedMetadataFromCrossref(msg: CrossrefMessage) {
  const publishedDate =
    formatDateParts(msg.published?.["date-parts"]) ||
    formatDateParts(msg["published-online"]?.["date-parts"]) ||
    formatDateParts(msg["published-print"]?.["date-parts"]) ||
    formatDateParts(msg.issued?.["date-parts"]);

  const eventStart = formatDateParts(msg.event?.start?.["date-parts"]);
  const eventEnd = formatDateParts(msg.event?.end?.["date-parts"]);
  const conferenceDate =
    eventStart && eventEnd && eventStart !== eventEnd
      ? `${eventStart} ~ ${eventEnd}`
      : eventStart || undefined;

  const { location: conferenceLocation, country: conferenceCountry } =
    splitLocationAndCountry(msg.event?.location);

  const pages = msg.page
    ? msg.page.replace(/--+/g, "-").trim()
    : msg["article-number"]
      ? `Article ${msg["article-number"].trim()}`
      : undefined;

  return {
    authorsWithAffiliation: buildAuthorsWithAffiliation(msg.author),
    publishedDate,
    conferenceDate,
    conferenceLocation,
    conferenceCountry,
    volume: msg.volume?.trim() || undefined,
    issue: msg.issue?.trim() || undefined,
    pages,
    fundingGrants: extractCrossrefGrants(msg.funder),
  };
}

export async function fetchCrossrefEnrichment(rawDoi: string): Promise<{
  authorsWithAffiliation?: string;
  publishedDate?: string;
  conferenceDate?: string;
  conferenceLocation?: string;
  conferenceCountry?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  fundingGrants: string[];
} | null> {
  const doi = rawDoi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "");
  if (!doi || !doi.includes("/")) return null;
  try {
    const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "CICG-Web/1.0 (mailto:admin@cicg.lab)",
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { message?: CrossrefMessage };
    if (!data.message) return null;
    return extractExtendedMetadataFromCrossref(data.message);
  } catch {
    return null;
  }
}

export async function fetchFundingGrantsByDoi(rawDoi: string): Promise<string[]> {
  const enriched = await fetchCrossrefEnrichment(rawDoi);
  return enriched?.fundingGrants || [];
}

export async function fetchByDoi(rawDoi: string): Promise<ParsedPublication> {
  const doi = rawDoi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "");
  if (!doi || !doi.includes("/")) {
    throw new Error("DOI 格式无效，示例：10.1145/3589132.3625641");
  }

  const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "CICG-Web/1.0 (mailto:admin@cicg.lab)",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`Crossref 查询失败（HTTP ${res.status}），请检查 DOI 是否正确。`);
  }

  const data = (await res.json()) as { message?: CrossrefMessage };

  const msg = data.message;
  if (!msg?.title?.[0]) {
    throw new Error("Crossref 返回数据中未找到论文标题。");
  }

  const authors = (msg.author || [])
    .map((a) => (a.given && a.family ? `${a.given} ${a.family}` : a.name || a.family || ""))
    .filter(Boolean)
    .join(", ");

  const year =
    msg.published?.["date-parts"]?.[0]?.[0] ||
    msg.issued?.["date-parts"]?.[0]?.[0] ||
    new Date().getFullYear();

  const venue = msg["container-title"]?.[0] || "Unknown Venue";
  const venueType: VenueType =
    msg.type === "journal-article"
      ? "JOURNAL"
      : msg.type === "proceedings-article"
        ? "CONFERENCE"
        : msg.type === "posted-content"
          ? "PREPRINT"
          : "CONFERENCE";

  const cleanAbstract = msg.abstract
    ? msg.abstract.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
    : undefined;

  const extra = extractExtendedMetadataFromCrossref(msg);

  return {
    title: msg.title[0].trim(),
    authorsText: authors,
    authorsWithAffiliation: extra.authorsWithAffiliation,
    venue,
    venueShort: extractVenueShort(venue),
    venueType,
    year,
    publishedDate: extra.publishedDate,
    conferenceDate: extra.conferenceDate,
    conferenceLocation: extra.conferenceLocation,
    conferenceCountry: extra.conferenceCountry,
    volume: extra.volume,
    issue: extra.issue,
    pages: extra.pages,
    doi,
    abstract: cleanAbstract,
    projectUrl: msg.URL,
    fundingGrants: extra.fundingGrants,
  };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function fetchByArxiv(rawId: string): Promise<ParsedPublication> {
  const match = rawId
    .trim()
    .match(/([0-9]{4}\.[0-9]{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)/i);
  if (!match) {
    throw new Error("arXiv ID 格式无效，示例：2401.12345");
  }
  const arxivId = match[1];

  const res = await fetch(
    `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`,
    { signal: AbortSignal.timeout(12000) }
  );
  if (!res.ok) {
    throw new Error(`arXiv 查询失败（HTTP ${res.status}）。`);
  }

  const xml = await res.text();
  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/);
  if (!entryMatch) {
    throw new Error("未在 arXiv 找到对应论文条目。");
  }

  const entry = entryMatch[1];
  const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
  const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
  const publishedMatch = entry.match(/<published>(\d{4})-/);
  const doiMatch = entry.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/);
  const authorMatches = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)];

  const title = decodeXmlEntities((titleMatch?.[1] || "").replace(/\s+/g, " ").trim());
  if (!title) {
    throw new Error("arXiv 返回条目缺少标题。");
  }

  const authorsText = authorMatches
    .map((m) => decodeXmlEntities(m[1].replace(/\s+/g, " ").trim()))
    .join(", ");

  const year = publishedMatch ? Number.parseInt(publishedMatch[1], 10) : new Date().getFullYear();

  return {
    title,
    authorsText,
    venue: `arXiv:${arxivId}`,
    venueShort: "arXiv",
    venueType: "PREPRINT",
    year,
    arxivId,
    doi: doiMatch ? decodeXmlEntities(doiMatch[1].trim()) : undefined,
    abstract: summaryMatch
      ? decodeXmlEntities(summaryMatch[1].replace(/\s+/g, " ").trim())
      : undefined,
    projectUrl: `https://arxiv.org/abs/${arxivId}`,
  };
}

export function generateBibtex(pub: {
  title: string;
  authorsText: string;
  venue: string;
  venueType: VenueType;
  year: number;
  doi?: string | null;
  arxivId?: string | null;
  bibtex?: string | null;
}): string {
  if (pub.bibtex && pub.bibtex.trim()) {
    return pub.bibtex.trim();
  }

  const firstAuthor = (pub.authorsText.split(",")[0] || "cicg")
    .trim()
    .split(/\s+/)
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "cicg";
  const firstWord = pub.title
    .split(/\s+/)
    .find((w) => w.length > 3)
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "paper";
  const citeKey = `${firstAuthor}${pub.year}${firstWord}`;

  const entryType =
    pub.venueType === "JOURNAL"
      ? "article"
      : pub.venueType === "CONFERENCE"
        ? "inproceedings"
        : pub.venueType === "THESIS"
          ? "phdthesis"
          : pub.venueType === "BOOK"
            ? "book"
            : "misc";

  const bibAuthors = pub.authorsText
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean)
    .join(" and ");

  const lines = [
    `@${entryType}{${citeKey},`,
    `  title     = {${pub.title}},`,
    `  author    = {${bibAuthors}},`,
    pub.venueType === "JOURNAL"
      ? `  journal   = {${pub.venue}},`
      : pub.venueType === "CONFERENCE"
        ? `  booktitle = {${pub.venue}},`
        : `  howpublished = {${pub.venue}},`,
    `  year      = {${pub.year}},`,
  ];

  if (pub.doi) lines.push(`  doi       = {${pub.doi}},`);
  if (pub.arxivId) lines.push(`  eprint    = {${pub.arxivId}},`);
  lines.push("}");
  return lines.join("\n");
}
