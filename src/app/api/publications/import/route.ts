import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/permissions";
import {
  fetchByArxiv,
  fetchByDoi,
  fetchCrossrefEnrichment,
  matchLabMembers,
  parseBibtex,
} from "@/lib/bibtex";
import { extractFundingGrants } from "@/lib/funding";

const ImportSchema = z.object({
  mode: z.enum(["bibtex", "doi", "arxiv", "ack"]),
  input: z.string().min(3, "请输入有效的内容"),
});

export async function POST(req: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = ImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "参数无效" },
        { status: 400 }
      );
    }

    const { mode, input } = parsed.data;

    if (mode === "ack") {
      const fundingGrants = extractFundingGrants(input, false);
      return NextResponse.json({ fundingGrants });
    }

    const publication =
      mode === "bibtex"
        ? parseBibtex(input)
        : mode === "doi"
          ? await fetchByDoi(input)
          : await fetchByArxiv(input);

    // Enrich BibTeX imports via Crossref when DOI is present (affiliations, dates, location, pages, funding)
    if (mode === "bibtex" && publication.doi) {
      const enriched = await fetchCrossrefEnrichment(publication.doi);
      if (enriched) {
        if (!publication.authorsWithAffiliation && enriched.authorsWithAffiliation) {
          publication.authorsWithAffiliation = enriched.authorsWithAffiliation;
        }
        if (
          enriched.publishedDate &&
          (!publication.publishedDate || enriched.publishedDate.length > publication.publishedDate.length)
        ) {
          publication.publishedDate = enriched.publishedDate;
        }
        if (!publication.conferenceDate && enriched.conferenceDate) {
          publication.conferenceDate = enriched.conferenceDate;
        }
        if (!publication.conferenceLocation && enriched.conferenceLocation) {
          publication.conferenceLocation = enriched.conferenceLocation;
        }
        if (!publication.conferenceCountry && enriched.conferenceCountry) {
          publication.conferenceCountry = enriched.conferenceCountry;
        }
        if (!publication.volume && enriched.volume) {
          publication.volume = enriched.volume;
        }
        if (!publication.issue && enriched.issue) {
          publication.issue = enriched.issue;
        }
        if (!publication.pages && enriched.pages) {
          publication.pages = enriched.pages;
        }
        if (
          (!publication.fundingGrants || publication.fundingGrants.length === 0) &&
          enriched.fundingGrants.length > 0
        ) {
          publication.fundingGrants = enriched.fundingGrants;
        }
      }
    }

    const members = await prisma.member.findMany({
      select: { id: true, name: true, englishName: true },
      orderBy: { sortOrder: "asc" },
    });

    const matchedAuthors = matchLabMembers(publication.authorsText, members);

    return NextResponse.json({
      publication,
      matchedAuthors,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "解析失败" },
      { status: 400 }
    );
  }
}
