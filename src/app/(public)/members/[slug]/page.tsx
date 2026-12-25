import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink, FileText, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { MEMBER_CATEGORY_LABEL } from "@/lib/constants";
import { getMemberGradeYear } from "@/lib/member-sort";
import { generateBibtex } from "@/lib/bibtex";
import { getDisplayVenue } from "@/lib/venue";
import { sanitizeExternalUrl } from "@/lib/url-safety";
import { BibtexButton } from "@/components/BibtexButton";

export const dynamic = "force-dynamic";

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const member = await prisma.member.findUnique({
    where: { slug },
    include: {
      publications: {
        where: { publication: { status: "PUBLISHED" } },
        include: { publication: true },
        orderBy: [{ publication: { year: "desc" } }, { publication: { createdAt: "desc" } }],
      },
    },
  });

  if (!member || !member.isVisible) {
    notFound();
  }

  const gradeYear = member.category !== "FACULTY" ? getMemberGradeYear(member) : null;
  const safeHomepage = sanitizeExternalUrl(member.homepage);
  const safeScholar = sanitizeExternalUrl(member.googleScholar);
  const safeGithub = sanitizeExternalUrl(member.github);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <Link
        href="/members"
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-ink-subtle transition hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回团队成员
      </Link>

      <section className="mt-6 border border-paper-border bg-white p-7 sm:p-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
          <div className="aspect-[4/5] w-40 shrink-0 overflow-hidden bg-brand-900 sm:w-44">
            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.name}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="hero-navy-surface flex h-full w-full items-center justify-center font-serif text-5xl italic text-gold-200">
                {member.name.slice(0, 1)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded border border-gold-200 bg-gold-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-gold-700">
                {MEMBER_CATEGORY_LABEL[member.category]}
              </span>
              {gradeYear && (
                <span className="inline-block rounded border border-brand-200/80 bg-brand-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-700">
                  {gradeYear}级
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <h1 className="text-3xl font-bold tracking-tight text-ink">{member.name}</h1>
              {member.englishName && (
                <span className="font-serif text-xl italic text-ink-subtle">
                  {member.englishName}
                </span>
              )}
            </div>

            {member.title && (
              <p className="mt-1.5 text-sm font-medium text-brand-700">{member.title}</p>
            )}
            {member.affiliation && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
                <Building2 className="h-4 w-4 shrink-0 text-ink-subtle" />
                <span>{member.affiliation}</span>
              </p>
            )}
            {member.destination && (
              <p className="mt-1 text-sm text-ink-muted">
                毕业去向：{member.destination}
                {member.graduationYear ? `（${member.graduationYear} 届）` : ""}
              </p>
            )}

            {member.researchAreas.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {member.researchAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded border border-paper-border bg-paper px-2.5 py-1 text-xs text-ink-muted"
                  >
                    {area}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-4 border-t border-paper-border pt-4 text-sm">
              {member.email && (
                <a
                  href={`mailto:${member.email}`}
                  className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"
                >
                  <Mail className="h-4 w-4" />
                  {member.email}
                </a>
              )}
              {safeHomepage && (
                <a
                  href={safeHomepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  个人主页 <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {safeScholar && (
                <a
                  href={safeScholar}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  Google Scholar <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {safeGithub && (
                <a
                  href={safeGithub}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  GitHub <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        {member.bio && (
          <div className="mt-8 border-t border-paper-border pt-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-gold-600">
              Biography · 个人简介
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink-muted">
              {member.bio}
            </p>
          </div>
        )}
      </section>

      {/* Linked Publications */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between border-b border-paper-border pb-3">
          <h2 className="text-xl font-bold text-ink">
            参与发表的论文
            <span className="ml-2 font-mono text-sm font-normal text-ink-subtle">
              ({member.publications.length})
            </span>
          </h2>
        </div>

        <div className="divide-y divide-paper-border border-b border-paper-border bg-white px-6">
          {member.publications.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-subtle">暂未关联公开论文。</p>
          ) : (
            member.publications.map(({ publication: pub }) => (
              <article key={pub.id} className="grid gap-3 py-6 sm:grid-cols-[120px_1fr]">
                <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-start">
                  <span className="font-serif text-lg font-medium text-brand-800">{pub.year}</span>
                  <span className="rounded border border-brand-200/80 bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-medium text-brand-700">
                    {getDisplayVenue(pub)}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold leading-snug text-ink">
                    <Link
                      href={`/publications/${pub.slug}`}
                      className="transition hover:text-brand-600"
                    >
                      {pub.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-sm text-ink-muted">{pub.authorsText}</p>
                  <div className="mt-3 flex flex-wrap items-start gap-2.5">
                    <Link
                      href={`/publications/${pub.slug}`}
                      className="inline-flex items-center gap-1 rounded bg-brand-700 px-3 py-1 font-mono text-[11px] font-medium text-white hover:bg-brand-600"
                    >
                      <FileText className="h-3 w-3" />
                      {pub.pdfPath ? "PDF 预览" : "论文详情"}
                    </Link>
                    <BibtexButton bibtex={generateBibtex(pub)} />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
