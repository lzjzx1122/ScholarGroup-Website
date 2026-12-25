import Link from "next/link";
import { Code2, ExternalLink, FileText, Search, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { VENUE_TYPE_LABEL } from "@/lib/constants";
import { generateBibtex } from "@/lib/bibtex";
import { getDisplayVenue } from "@/lib/venue";
import { sanitizeExternalUrl } from "@/lib/url-safety";
import { BibtexButton } from "@/components/BibtexButton";

export const dynamic = "force-dynamic";

export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; year?: string; type?: string; grant?: string }>;
}) {
  const { q = "", year = "", type = "", grant = "" } = await searchParams;
  const keyword = q.trim();
  const grantFilter = grant.trim();

  const where: Record<string, unknown> = { status: "PUBLISHED" };
  if (year && /^\d{4}$/.test(year)) {
    where.year = Number.parseInt(year, 10);
  }
  if (type && ["CONFERENCE", "JOURNAL", "PREPRINT", "THESIS", "BOOK"].includes(type)) {
    where.venueType = type;
  }

  const [rawPublications, yearRows, grantRows] = await Promise.all([
    prisma.publication.findMany({
      where,
      include: {
        authors: {
          include: { member: { select: { slug: true, name: true } } },
          orderBy: { authorOrder: "asc" },
        },
      },
      orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    }),
    prisma.publication.findMany({
      where: { status: "PUBLISHED" },
      select: { year: true },
      distinct: ["year"],
      orderBy: { year: "desc" },
    }),
    prisma.publication.findMany({
      where: { status: "PUBLISHED" },
      select: { fundingGrants: true },
    }),
  ]);

  // Build sorted list of available funding grants with paper counts
  const grantCountMap = new Map<string, number>();
  for (const row of grantRows) {
    for (const g of row.fundingGrants) {
      const clean = g.trim();
      if (!clean) continue;
      grantCountMap.set(clean, (grantCountMap.get(clean) ?? 0) + 1);
    }
  }
  const grantOptions = [...grantCountMap.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  // Apply keyword (title/authors/venue/abstract/fundingGrants) and explicit grant filter
  const kwLower = keyword.toLowerCase();
  const grantLower = grantFilter.toLowerCase();
  const publications = rawPublications.filter((pub) => {
    if (grantLower) {
      const hitGrant = pub.fundingGrants.some((g) => g.toLowerCase().includes(grantLower));
      if (!hitGrant) return false;
    }
    if (kwLower) {
      const haystacks = [
        pub.title,
        pub.authorsText,
        pub.venue,
        pub.venueShort || "",
        pub.abstract || "",
        ...pub.fundingGrants,
      ];
      if (!haystacks.some((h) => h.toLowerCase().includes(kwLower))) return false;
    }
    return true;
  });

  const years = yearRows.map((r) => r.year);

  // Group filtered publications by year for editorial journal-style display
  const groupedByYear = new Map<number, typeof publications>();
  for (const pub of publications) {
    const bucket = groupedByYear.get(pub.year) ?? [];
    bucket.push(pub);
    groupedByYear.set(pub.year, bucket);
  }
  const sortedYears = [...groupedByYear.keys()].sort((a, b) => b - a);

  function buildFilterHref(next: { year?: string; type?: string; grant?: string }) {
    const sp = new URLSearchParams();
    if (keyword) sp.set("q", keyword);
    const y = next.year !== undefined ? next.year : year;
    const t = next.type !== undefined ? next.type : type;
    const g = next.grant !== undefined ? next.grant : grantFilter;
    if (y) sp.set("year", y);
    if (t) sp.set("type", t);
    if (g) sp.set("grant", g);
    const qs = sp.toString();
    return qs ? `/publications?${qs}` : "/publications";
  }

  return (
    <div className="site-container py-14">
      {/* Masthead */}
      <header className="border-b border-paper-border pb-8">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-gold-600">
          Publications · Archive
        </p>
        <div className="mt-2">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            发表论文
          </h1>
        </div>

        {/* Search & Filter Controls */}
        <form className="mt-6 grid gap-3 sm:grid-cols-12" method="GET">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-ink-subtle" />
            <input
              type="text"
              name="q"
              defaultValue={keyword}
              placeholder="搜索标题、作者、会议/期刊、基金号或摘要..."
              className="w-full rounded border border-paper-border bg-white py-2 pl-10 pr-3 font-sans text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-none"
            />
          </div>
          {year && <input type="hidden" name="year" value={year} />}
          <div className="sm:col-span-2">
            <select
              name="type"
              defaultValue={type}
              className={`w-full rounded border border-paper-border bg-white px-3 py-2 font-sans text-sm focus:border-brand-600 focus:outline-none ${
                type ? "text-ink" : "text-ink-subtle"
              }`}
            >
              <option value="" className="text-ink-subtle">
                全部类别
              </option>
              {Object.entries(VENUE_TYPE_LABEL).map(([k, label]) => (
                <option key={k} value={k} className="text-ink">
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              name="grant"
              defaultValue={grantFilter}
              className={`w-full rounded border border-paper-border bg-white px-3 py-2 font-sans text-sm focus:border-brand-600 focus:outline-none ${
                grantFilter ? "text-ink" : "text-ink-subtle"
              }`}
            >
              <option value="" className="text-ink-subtle">
                按基金号筛选（全部）
              </option>
              {grantOptions.map(([g, count]) => (
                <option key={g} value={g} className="text-ink">
                  {g}（{count} 篇）
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              className="w-full rounded bg-brand-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              检索
            </button>
          </div>
        </form>

        {/* Active Grant Filter Pill */}
        {grantFilter && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-subtle">当前按基金号检索：</span>
            <span className="inline-flex items-center gap-1.5 rounded border border-gold-200 bg-gold-50 px-2.5 py-0.5 font-mono font-semibold text-gold-700">
              {grantFilter}
              <Link
                href={buildFilterHref({ grant: "" })}
                className="rounded p-0.5 transition hover:bg-gold-200/60"
                title="清除基金号筛选"
              >
                <X className="h-3 w-3" />
              </Link>
            </span>
          </div>
        )}

        {/* Quick Year Pills */}
        {years.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <Link
              href={buildFilterHref({ year: "" })}
              className={`rounded px-3 py-1 font-mono text-xs transition ${
                !year
                  ? "bg-brand-800 font-semibold text-white"
                  : "border border-paper-border bg-white text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
              }`}
            >
              全部年份
            </Link>
            {years.map((y) => {
              const active = year === String(y);
              return (
                <Link
                  key={y}
                  href={buildFilterHref({ year: String(y) })}
                  className={`rounded px-3 py-1 font-mono text-xs transition ${
                    active
                      ? "bg-brand-800 font-semibold text-white"
                      : "border border-paper-border bg-white text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
                  }`}
                >
                  {y}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Year-Grouped Editorial Bibliography */}
      <div className="mt-10 space-y-14">
        {sortedYears.length === 0 ? (
          <div className="border border-paper-border bg-white p-14 text-center text-sm text-ink-subtle">
            没有找到匹配的论文记录，试试清空关键词或切换筛选条件。
          </div>
        ) : (
          sortedYears.map((y) => {
            const list = groupedByYear.get(y) ?? [];
            return (
              <section
                key={y}
                className="grid gap-6 lg:grid-cols-[120px_1fr]"
              >
                <div className="lg:sticky lg:top-24 lg:self-start">
                  <p className="font-serif text-4xl font-medium tracking-tight text-brand-800">
                    {y}
                  </p>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
                    {list.length} Papers
                  </p>
                </div>

                <div className="divide-y divide-paper-border border-t border-paper-border bg-white px-6">
                  {list.map((pub) => (
                    <article key={pub.id} className="py-6">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="rounded border border-brand-200/80 bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">
                          {getDisplayVenue(pub)}
                        </span>
                        <span className="rounded border border-paper-border bg-paper px-2 py-0.5 text-ink-muted">
                          {VENUE_TYPE_LABEL[pub.venueType]}
                        </span>
                        {pub.ccfRank && ["A", "B", "C"].includes(pub.ccfRank) && (
                          <span className="rounded border border-gold-200 bg-gold-50 px-2 py-0.5 font-semibold text-gold-700">
                            CCF-{pub.ccfRank}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2.5 text-lg font-semibold leading-snug text-ink">
                        <Link
                          href={`/publications/${pub.slug}`}
                          className="transition hover:text-brand-600"
                        >
                          {pub.title}
                        </Link>
                      </h2>

                      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                        {pub.authorsText}
                      </p>

                      {pub.authors.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-subtle">
                          <span>组内作者：</span>
                          {pub.authors.map(({ member }) => (
                            <Link
                              key={member.slug}
                              href={`/members/${member.slug}`}
                              className="rounded border border-paper-border bg-paper px-2 py-0.5 font-medium text-ink transition hover:border-brand-600/40 hover:text-brand-700"
                            >
                              {member.name}
                            </Link>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-start gap-2">
                        <Link
                          href={`/publications/${pub.slug}`}
                          className="inline-flex items-center gap-1 rounded bg-brand-700 px-3 py-1 font-mono text-[11px] font-medium text-white transition hover:bg-brand-600"
                        >
                          <FileText className="h-3 w-3" />
                          {pub.pdfPath ? "在线预览 PDF" : "论文详情"}
                        </Link>
                        {sanitizeExternalUrl(pub.codeUrl) && (
                          <a
                            href={sanitizeExternalUrl(pub.codeUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
                          >
                            <Code2 className="h-3 w-3" />
                            Code
                          </a>
                        )}
                        {sanitizeExternalUrl(pub.projectUrl) && (
                          <a
                            href={sanitizeExternalUrl(pub.projectUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Project
                          </a>
                        )}
                        <BibtexButton bibtex={generateBibtex(pub)} />
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
