import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Calendar, Code2, ExternalLink, MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { VENUE_TYPE_LABEL } from "@/lib/constants";
import { generateBibtex } from "@/lib/bibtex";
import { getDisplayVenue } from "@/lib/venue";
import { sanitizeExternalUrl } from "@/lib/url-safety";
import { BibtexButton } from "@/components/BibtexButton";
import { PdfViewer } from "@/components/PdfViewer";

export const dynamic = "force-dynamic";

export default async function PublicationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pub = await prisma.publication.findUnique({
    where: { slug },
    include: {
      authors: {
        include: { member: { select: { slug: true, name: true, englishName: true } } },
        orderBy: { authorOrder: "asc" },
      },
    },
  });

  if (!pub || pub.status !== "PUBLISHED") {
    notFound();
  }

  const bibtex = generateBibtex(pub);
  const shortVenue = getDisplayVenue(pub);

  const locationDisplay = [pub.conferenceLocation, pub.conferenceCountry]
    .filter((v): v is string => Boolean(v && v.trim()))
    .filter((v, idx, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx)
    .join(", ");

  const bibMetaParts: string[] = [];
  if (pub.volume) bibMetaParts.push(`Vol. ${pub.volume}`);
  if (pub.issue) bibMetaParts.push(`No. ${pub.issue}`);
  if (pub.pages) {
    bibMetaParts.push(/^article\b/i.test(pub.pages) ? pub.pages : `pp. ${pub.pages}`);
  }
  const bibMetaDisplay = bibMetaParts.join(", ");
  const hasExtendedMeta = Boolean(
    pub.publishedDate || pub.conferenceDate || locationDisplay || bibMetaDisplay
  );

  // Format authors with softer styling on balanced top-level institution parentheticals
  const authorDisplayText = pub.authorsWithAffiliation?.trim() || pub.authorsText;
  const authorSegments: Array<{ text: string; isParen: boolean }> = [];
  {
    let depth = 0;
    let buf = "";
    for (let i = 0; i < authorDisplayText.length; i++) {
      const ch = authorDisplayText[i];
      if (ch === "(") {
        if (depth === 0 && buf) {
          authorSegments.push({ text: buf, isParen: false });
          buf = "";
        }
        depth++;
        buf += ch;
      } else if (ch === ")" && depth > 0) {
        buf += ch;
        depth--;
        if (depth === 0) {
          authorSegments.push({ text: buf, isParen: true });
          buf = "";
        }
      } else {
        buf += ch;
      }
    }
    if (buf) {
      authorSegments.push({ text: buf, isParen: depth > 0 });
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <Link
        href="/publications"
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ink-subtle transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回论文目录
      </Link>

      <article className="mt-6 border border-paper-border bg-white p-7 sm:p-10">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-brand-200/80 bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
            {shortVenue}
          </span>
          <span className="rounded border border-paper-border bg-paper px-2.5 py-0.5 text-ink-muted">
            {pub.year}
          </span>
          <span className="rounded border border-paper-border bg-paper px-2.5 py-0.5 text-ink-muted">
            {VENUE_TYPE_LABEL[pub.venueType]}
          </span>
          {pub.ccfRank && ["A", "B", "C"].includes(pub.ccfRank) && (
            <span className="rounded border border-gold-200 bg-gold-50 px-2.5 py-0.5 font-semibold text-gold-700">
              CCF-{pub.ccfRank}
            </span>
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">
          {pub.title}
        </h1>

        <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
          {authorSegments.map((seg, idx) =>
            seg.isParen ? (
              <span key={idx} className="text-[13px] text-ink-subtle">
                {seg.text}
              </span>
            ) : (
              <span key={idx} className="font-medium text-ink">
                {seg.text}
              </span>
            )
          )}
        </p>

        <p className="mt-2.5 font-serif text-sm italic text-ink-subtle">
          Published in <span className="not-italic font-medium text-ink-muted">{pub.venue}</span>
          {!pub.venue.includes(String(pub.year)) ? `, ${pub.year}` : ""}
        </p>

        {hasExtendedMeta && (
          <dl className="mt-4 grid gap-2.5 border border-paper-border bg-paper/50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            {pub.publishedDate && (
              <div className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" />
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    发表日期
                  </dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">{pub.publishedDate}</dd>
                </div>
              </div>
            )}
            {pub.conferenceDate && (
              <div className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    会议日期
                  </dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">{pub.conferenceDate}</dd>
                </div>
              </div>
            )}
            {locationDisplay && (
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    会议地点 / 国家
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">{locationDisplay}</dd>
                </div>
              </div>
            )}
            {bibMetaDisplay && (
              <div className="flex items-start gap-2">
                <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    卷 / 期 / 页码
                  </dt>
                  <dd className="mt-0.5 font-mono font-medium text-ink">{bibMetaDisplay}</dd>
                </div>
              </div>
            )}
          </dl>
        )}

        {pub.authors.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
            <span>研究组作者：</span>
            {pub.authors.map(({ member }) => (
              <Link
                key={member.slug}
                href={`/members/${member.slug}`}
                className="rounded border border-brand-200/70 bg-brand-50 px-2.5 py-0.5 font-medium text-brand-700 transition hover:bg-brand-100"
              >
                {member.name}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-paper-border pt-5 font-mono text-[11px]">
          {pub.doi && (
            <a
              href={`https://doi.org/${pub.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded border border-paper-border bg-paper px-2.5 py-1 font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
            >
              DOI: {pub.doi} <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {pub.arxivId && (
            <a
              href={`https://arxiv.org/abs/${pub.arxivId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded border border-paper-border bg-paper px-2.5 py-1 font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
            >
              arXiv: {pub.arxivId} <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {sanitizeExternalUrl(pub.codeUrl) && (
            <a
              href={sanitizeExternalUrl(pub.codeUrl)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded border border-paper-border bg-paper px-2.5 py-1 font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
            >
              <Code2 className="h-3.5 w-3.5" />
              Code
            </a>
          )}
          {sanitizeExternalUrl(pub.projectUrl) && (
            <a
              href={sanitizeExternalUrl(pub.projectUrl)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded border border-paper-border bg-paper px-2.5 py-1 font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Project Page
            </a>
          )}
        </div>

        {pub.abstract && (
          <div className="mt-8 border-l-2 border-gold-500/70 pl-5">
            <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-gold-600">
              Abstract · 摘要
            </h2>
            <p className="mt-2.5 whitespace-pre-wrap text-sm leading-7 text-ink-muted">
              {pub.abstract}
            </p>
          </div>
        )}

        {pub.fundingGrants.length > 0 && (
          <div className="mt-8 border-t border-paper-border pt-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-gold-600">
              Funding · 基金资助
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {pub.fundingGrants.map((grant, idx) => (
                <span
                  key={`${grant}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded border border-paper-border bg-paper px-2.5 py-1 font-mono text-xs text-ink"
                >
                  <span className="text-[10px] text-gold-600">{idx + 1}.</span>
                  {grant}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 border-t border-paper-border pt-6">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-gold-600">
            Citation · BibTeX
          </h2>
          <BibtexButton bibtex={bibtex} />
        </div>
      </article>

      {pub.pdfPath && (
        <section className="mt-8">
          <PdfViewer pdfPath={pub.pdfPath} title={pub.title} />
        </section>
      )}
    </div>
  );
}
