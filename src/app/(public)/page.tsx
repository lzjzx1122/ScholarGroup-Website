import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileText, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { NEWS_CATEGORY_LABEL } from "@/lib/constants";
import { generateBibtex } from "@/lib/bibtex";
import { getDisplayVenue } from "@/lib/venue";
import { BibtexButton } from "@/components/BibtexButton";
import { HeroPortraitWall } from "@/components/HeroPortraitWall";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [setting, featuredPubs, latestNews, memberCount, pubCount, heroMembers] =
    await Promise.all([
      prisma.labSetting.findUnique({ where: { id: "default" } }),
      prisma.publication.findMany({
        where: { status: "PUBLISHED" },
        include: {
          authors: {
            include: { member: { select: { slug: true, name: true } } },
            orderBy: { authorOrder: "asc" },
          },
        },
        orderBy: [
          { featured: "desc" },
          { featuredOrder: "asc" },
          { year: "desc" },
          { createdAt: "desc" },
        ],
        take: 5,
      }),
      prisma.news.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
        take: 3,
      }),
      prisma.member.count({ where: { isVisible: true, category: { not: "ALUMNI" } } }),
      prisma.publication.count({ where: { status: "PUBLISHED" } }),
      prisma.member.findMany({
        where: {
          isVisible: true,
          category: { not: "ALUMNI" },
          avatarCutoutUrl: { not: null },
        },
        select: { id: true, name: true, avatarCutoutUrl: true },
        orderBy: [{ sortOrder: "asc" }, { enrollYear: "desc" }, { name: "asc" }],
      }),
    ]);

  const heroPortraits = heroMembers
    .filter((m): m is { id: string; name: string; avatarCutoutUrl: string } =>
      Boolean(m.avatarCutoutUrl)
    )
    .map((m) => ({
      id: m.id,
      url: m.avatarCutoutUrl,
      alt: m.name,
    }));

  const hasHeroWall = heroPortraits.length > 0;
  const topics = setting?.researchTopics || [];
  const hasTopics = topics.length > 0;
  const pubSectionNo = hasTopics ? "02" : "01";
  const newsSectionNo = hasTopics ? "03" : "02";
  const joinSectionNo = hasTopics ? "04" : "03";

  return (
    <div>
      {/* === HERO: Academic Navy + Architectural Grid + 4-Row Portrait Wall === */}
      <section className="hero-navy-surface relative overflow-hidden border-b border-brand-800 text-white">
        <div className="hero-navy-grid pointer-events-none absolute inset-0" />

        <div className="site-container">
          <div className="relative">
            <HeroPortraitWall portraits={heroPortraits} />

            <div
              className={
                hasHeroWall
                  ? "relative z-10 py-12 sm:py-14 lg:max-w-[42%] lg:py-12 min-[1400px]:py-14 2xl:max-w-[41%] 2xl:py-16"
                  : "relative z-10 max-w-3xl py-12 sm:py-14 lg:py-16"
              }
            >
            <div className="inline-flex items-center gap-2.5 border-b border-gold-500/40 pb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-gold-100">
                {setting?.labEnglishName || "Cloud and Intelligence Computing Group"}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4 sm:gap-5">
              {setting?.logoUrl && (
                <img
                  src={setting.logoUrl}
                  alt={setting.labName || "司辰"}
                  className="h-11 w-auto max-w-[200px] shrink-0 object-contain mix-blend-lighten sm:h-12 sm:max-w-[230px] 2xl:h-[58px] 2xl:max-w-[270px]"
                />
              )}
              <h1 className="text-4xl font-bold tracking-tight text-white sm:text-[44px] 2xl:text-[52px] 2xl:leading-[1.12]">
                {setting?.labName || "司辰"}
              </h1>
            </div>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {setting?.tagline || "面向智能计算、前沿系统与交叉学科创新的科研团队"}
            </p>

            {setting?.aboutText && (
              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300/90">
                {setting.aboutText}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                href="/publications"
                className="inline-flex items-center gap-2 rounded bg-paper px-5 py-2.5 text-sm font-semibold text-brand-900 transition hover:bg-white"
              >
                浏览发表论文
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/members"
                className="inline-flex items-center gap-2 rounded border border-white/25 bg-white/5 px-5 py-2.5 text-sm font-medium text-white transition hover:border-white/45 hover:bg-white/10"
              >
                认识团队成员
              </Link>
            </div>

            {/* Key Lab Metrics */}
            <div
              className={`mt-7 grid gap-6 border-t border-white/15 pt-5 ${
                hasTopics ? "max-w-md grid-cols-3" : "max-w-xs grid-cols-2"
              }`}
            >
              <div>
                <p className="font-serif text-3xl font-medium text-white">{memberCount}</p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  在研成员
                </p>
              </div>
              <div>
                <p className="font-serif text-3xl font-medium text-white">{pubCount}</p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  发表论文
                </p>
              </div>
              {hasTopics && (
                <div>
                  <p className="font-serif text-3xl font-medium text-gold-200">
                    {topics.length}
                  </p>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    研究方向
                  </p>
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* === 01 / RESEARCH AREAS === */}
      {topics.length > 0 && (
        <section className="site-container py-16">
          <div className="flex flex-col justify-between gap-4 border-b border-paper-border pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold-600">
                01 / Research
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                核心研究方向
              </h2>
            </div>
            <p className="max-w-md text-sm text-ink-muted">
              聚焦基础理论突破与系统落地，围绕前沿计算范式开展长期探索。
            </p>
          </div>

          <div className="mt-8 grid border-l border-t border-paper-border sm:grid-cols-2 lg:flex">
            {topics.map((topic, idx) => (
              <div
                key={topic}
                className="group relative flex flex-col justify-between border-b border-r border-paper-border bg-white/70 p-6 transition hover:bg-white lg:min-w-0 lg:flex-1"
              >
                <div>
                  <span className="font-serif text-2xl italic text-gold-600/80">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 text-base font-bold text-ink transition group-hover:text-brand-700">
                    {topic}
                  </h3>
                </div>
                <div className="mt-6 h-[2px] w-8 bg-paper-border transition-all duration-300 group-hover:w-14 group-hover:bg-brand-600" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === 02 / SELECTED PUBLICATIONS === */}
      <section className="border-y border-paper-border bg-white">
        <div className="site-container py-16">
          <div className="flex flex-col justify-between gap-4 border-b border-paper-border pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold-600">
                {pubSectionNo} / Selected Publications
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                代表性论文
              </h2>
            </div>
            <Link
              href="/publications"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition hover:text-brand-500"
            >
              查看全部 {pubCount} 篇论文
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="divide-y divide-paper-border">
            {featuredPubs.length === 0 ? (
              <p className="py-12 text-center text-sm text-ink-subtle">
                暂未发布论文，请登录管理后台添加并审核发布。
              </p>
            ) : (
              featuredPubs.map((pub) => (
                <article
                  key={pub.id}
                  className="grid gap-4 py-7 transition hover:bg-paper/40 sm:grid-cols-[136px_1fr] sm:px-3"
                >
                  <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
                    <span className="font-serif text-xl font-medium text-brand-800">
                      {pub.year}
                    </span>
                    <span className="inline-block rounded border border-brand-200/80 bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-medium text-brand-700">
                      {getDisplayVenue(pub)}
                    </span>
                    {pub.ccfRank && ["A", "B", "C"].includes(pub.ccfRank) && (
                      <span className="inline-block rounded border border-gold-200 bg-gold-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold-700">
                        CCF-{pub.ccfRank}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold leading-snug text-ink">
                      <Link
                        href={`/publications/${pub.slug}`}
                        className="transition hover:text-brand-600"
                      >
                        {pub.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm text-ink-muted">{pub.authorsText}</p>

                    <div className="mt-3.5 flex flex-wrap items-start gap-2.5">
                      <Link
                        href={`/publications/${pub.slug}`}
                        className="inline-flex items-center gap-1 rounded bg-brand-700 px-3 py-1 font-mono text-[11px] font-medium text-white transition hover:bg-brand-600"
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
        </div>
      </section>

      {/* === 03 / LATEST NEWS === */}
      <section className="site-container py-16">
        <div className="flex flex-col justify-between gap-4 border-b border-paper-border pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold-600">
              {newsSectionNo} / Latest News
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              研究组动态
            </h2>
          </div>
          <Link
            href="/news"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition hover:text-brand-500"
          >
            全部动态
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {latestNews.length === 0 ? (
            <p className="col-span-3 py-8 text-center text-sm text-ink-subtle">暂无动态。</p>
          ) : (
            latestNews.map((item) => (
              <Link
                key={item.id}
                href={`/news/${item.slug}`}
                className="group flex flex-col justify-between border border-paper-border bg-white p-6 transition hover:border-brand-600/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span
                      className={`rounded px-2 py-0.5 font-medium ${
                        item.category === "AWARD" || item.isPinned
                          ? "border border-gold-200 bg-gold-50 text-gold-700"
                          : "border border-paper-border bg-paper-subtle text-ink-muted"
                      }`}
                    >
                      {NEWS_CATEGORY_LABEL[item.category]}
                    </span>
                    <span className="text-ink-subtle">
                      {(item.publishedAt ?? item.createdAt).toISOString().slice(0, 10)}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold leading-snug text-ink transition group-hover:text-brand-700">
                    {item.title}
                  </h3>
                  {item.summary && (
                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-muted">
                      {item.summary}
                    </p>
                  )}
                </div>

                <div className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                  阅读全文
                  <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* === 04 / JOIN US === */}
      {setting?.recruitmentText && (
        <section className="site-container pb-16">
          <div className="hero-navy-surface relative overflow-hidden rounded-lg border border-brand-700 px-8 py-12 text-white sm:px-12 sm:py-14">
            <div className="hero-navy-grid pointer-events-none absolute inset-0" />
            <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold-200">
                  {joinSectionNo} / Join Us
                </p>
                <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                  招贤纳士 · 加入 {setting.labName}
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  {setting.recruitmentText}
                </p>
              </div>
              {setting.contactEmail && (
                <a
                  href={`mailto:${setting.contactEmail}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded bg-gold-500 px-6 py-3 text-sm font-semibold text-brand-950 transition hover:bg-gold-200"
                >
                  <Mail className="h-4 w-4" />
                  发送申请邮件
                </a>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
