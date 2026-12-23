import Link from "next/link";
import { ArrowUpRight, Building2, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  MEMBER_CATEGORY_EN,
  MEMBER_CATEGORY_LABEL,
  MEMBER_CATEGORY_ORDER,
} from "@/lib/constants";
import {
  getMemberGradeYear,
  normalizeGradeOrder,
  sortMembersInCategory,
} from "@/lib/member-sort";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const [setting, members] = await Promise.all([
    prisma.labSetting.findUnique({
      where: { id: "default" },
      select: { memberGradeOrder: true },
    }),
    prisma.member.findMany({
      where: { isVisible: true },
      include: {
        _count: {
          select: {
            publications: {
              where: { publication: { status: "PUBLISHED" } },
            },
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  const gradeOrder = normalizeGradeOrder(setting?.memberGradeOrder);

  const nonEmptyCategories = MEMBER_CATEGORY_ORDER.filter((cat) =>
    members.some((m) => m.category === cat)
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
      {/* Editorial Masthead */}
      <header className="border-b border-paper-border pb-8">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-gold-600">
          People · Directory
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          团队成员
        </h1>

        {nonEmptyCategories.length > 1 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {nonEmptyCategories.map((cat) => (
              <a
                key={cat}
                href={`#${cat.toLowerCase()}`}
                className="rounded border border-paper-border bg-white px-3 py-1 text-xs font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
              >
                {MEMBER_CATEGORY_LABEL[cat]}
              </a>
            ))}
          </div>
        )}
      </header>

      <div className="mt-12 space-y-16">
        {MEMBER_CATEGORY_ORDER.map((category) => {
          const group = sortMembersInCategory(
            members.filter((m) => m.category === category),
            category,
            gradeOrder
          );
          if (group.length === 0) return null;

          /* === TIER 1: FACULTY (Large Horizontal Academic Cards) === */
          if (category === "FACULTY") {
            return (
              <section key={category} id="faculty" className="scroll-mt-24">
                <div className="flex items-baseline justify-between border-b border-paper-border pb-3">
                  <div className="flex items-baseline gap-3">
                    <h2 className="text-xl font-bold text-ink">
                      {MEMBER_CATEGORY_LABEL[category]}
                    </h2>
                    <span className="font-serif text-sm italic text-ink-subtle">
                      {MEMBER_CATEGORY_EN[category]}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-ink-subtle">{group.length}</span>
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                  {group.map((m) => (
                    <Link
                      key={m.id}
                      href={`/members/${m.slug}`}
                      className="group flex flex-col gap-5 border border-paper-border bg-white p-6 transition hover:border-brand-600/50 sm:flex-row"
                    >
                      <div className="aspect-[4/5] w-36 shrink-0 self-start overflow-hidden bg-brand-900 sm:w-44">
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.name}
                            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-serif text-4xl italic text-gold-200">
                            {m.name.slice(0, 1)}
                          </div>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-baseline gap-2.5">
                            <h3 className="text-xl font-bold text-ink transition group-hover:text-brand-700">
                              {m.name}
                            </h3>
                            {m.englishName && (
                              <span className="font-serif text-sm italic text-ink-subtle">
                                {m.englishName}
                              </span>
                            )}
                          </div>
                          {m.title && (
                            <p className="mt-1 text-xs font-medium text-gold-700">{m.title}</p>
                          )}
                          {m.affiliation && (
                            <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
                              <span className="truncate">{m.affiliation}</span>
                            </p>
                          )}
                          {m.bio && (
                            <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-muted">
                              {m.bio}
                            </p>
                          )}
                          {m.researchAreas.length > 0 && (
                            <div className="mt-3.5 flex flex-wrap gap-1.5">
                              {m.researchAreas.slice(0, 4).map((area) => (
                                <span
                                  key={area}
                                  className="rounded border border-paper-border bg-paper px-2 py-0.5 text-[11px] text-ink-muted"
                                >
                                  {area}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-paper-border pt-3 text-xs text-ink-subtle">
                          <span className="inline-flex items-center gap-1 truncate">
                            {m.email ? (
                              <>
                                <Mail className="h-3.5 w-3.5" />
                                {m.email}
                              </>
                            ) : (
                              `关联论文 ${m._count.publications} 篇`
                            )}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-brand-700">
                            主页 <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          }

          /* === TIER 3: ALUMNI (Compact Editorial Directory Table) === */
          if (category === "ALUMNI") {
            return (
              <section key={category} id="alumni" className="scroll-mt-24">
                <div className="flex items-baseline justify-between border-b border-paper-border pb-3">
                  <div className="flex items-baseline gap-3">
                    <h2 className="text-xl font-bold text-ink">
                      {MEMBER_CATEGORY_LABEL[category]}
                    </h2>
                    <span className="font-serif text-sm italic text-ink-subtle">
                      {MEMBER_CATEGORY_EN[category]}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-ink-subtle">{group.length}</span>
                </div>

                <div className="mt-6 grid border-l border-t border-paper-border lg:grid-cols-2">
                  {group.map((m) => {
                    const gradeYear = getMemberGradeYear(m);
                    const yearBadge = m.enrollYear
                      ? `${m.enrollYear} 级`
                      : gradeYear && m.title?.includes("级")
                        ? `${gradeYear} 级`
                        : m.graduationYear
                          ? `${m.graduationYear} 届`
                          : "校友";
                    return (
                      <Link
                        key={m.id}
                        href={`/members/${m.slug}`}
                        className="group grid items-center gap-x-3 gap-y-1 border-b border-r border-paper-border bg-white px-5 py-4 text-sm transition hover:bg-paper/60 sm:grid-cols-[72px_185px_1fr_auto]"
                      >
                        <span className="whitespace-nowrap font-mono text-xs text-gold-700">
                          {yearBadge}
                        </span>
                        <div className="flex min-w-0 items-baseline gap-2">
                          <span className="shrink-0 font-semibold text-ink group-hover:text-brand-700">
                            {m.name}
                          </span>
                          {m.englishName && (
                            <span className="truncate font-serif text-xs italic text-ink-subtle">
                              {m.englishName}
                            </span>
                          )}
                        </div>
                        <span className="min-w-0 truncate text-ink-muted">
                          {m.destination || m.title || "—"}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-xs text-ink-subtle group-hover:text-brand-700">
                          {m._count.publications > 0 ? `${m._count.publications} 篇论文` : "详情"}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          }

          /* === TIER 2: STUDENTS / VISITING (3:4 Portrait Editorial Grid) === */
          return (
            <section key={category} id={category.toLowerCase()} className="scroll-mt-24">
              <div className="flex items-baseline justify-between border-b border-paper-border pb-3">
                <div className="flex items-baseline gap-3">
                  <h2 className="text-xl font-bold text-ink">
                    {MEMBER_CATEGORY_LABEL[category]}
                  </h2>
                  <span className="font-serif text-sm italic text-ink-subtle">
                    {MEMBER_CATEGORY_EN[category]}
                  </span>
                </div>
                <span className="font-mono text-xs text-ink-subtle">{group.length}</span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {group.map((m) => {
                  const gradeYear = getMemberGradeYear(m);
                  return (
                    <Link
                      key={m.id}
                      href={`/members/${m.slug}`}
                      className="group flex flex-col border border-paper-border bg-white transition hover:border-brand-600/50"
                    >
                      <div className="aspect-[3/4] w-full overflow-hidden bg-paper-subtle">
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.name}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="hero-navy-surface flex h-full w-full flex-col items-center justify-center">
                            <span className="font-serif text-5xl italic text-gold-200/90">
                              {m.name.slice(0, 1)}
                            </span>
                            {m.englishName && (
                              <span className="mt-2 font-mono text-[10px] uppercase tracking-widest text-slate-400">
                                {m.englishName}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="truncate text-base font-bold text-ink transition group-hover:text-brand-700">
                              {m.name}
                            </h3>
                            {gradeYear ? (
                              <span className="shrink-0 rounded border border-gold-200 bg-gold-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-gold-700">
                                {gradeYear}级
                              </span>
                            ) : (
                              m._count.publications > 0 && (
                                <span className="shrink-0 font-mono text-[11px] text-gold-700">
                                  {m._count.publications} 篇
                                </span>
                              )
                            )}
                          </div>
                          {m.englishName && (
                            <p className="truncate font-serif text-xs italic text-ink-subtle">
                              {m.englishName}
                            </p>
                          )}
                          {(m.title || (gradeYear && m._count.publications > 0)) && (
                            <div className="mt-1 flex items-center justify-between gap-2">
                              {m.title ? (
                                <p className="truncate text-xs text-ink-muted">{m.title}</p>
                              ) : (
                                <span />
                              )}
                              {gradeYear && m._count.publications > 0 && (
                                <span className="shrink-0 font-mono text-[11px] text-brand-700">
                                  {m._count.publications} 篇
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {m.researchAreas.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1 border-t border-paper-border pt-2.5">
                            {m.researchAreas.slice(0, 2).map((area) => (
                              <span
                                key={area}
                                className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-ink-muted"
                              >
                                {area}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
