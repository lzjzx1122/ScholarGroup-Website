import Link from "next/link";

export function Footer({
  labName = "司辰",
  labEnglishName = "Cloud and Intelligence Computing Group",
  logoUrl,
  tagline,
  address,
  contactEmail,
}: {
  labName?: string;
  labEnglishName?: string;
  logoUrl?: string | null;
  tagline?: string | null;
  address?: string | null;
  contactEmail?: string | null;
}) {
  return (
    <footer className="mt-auto border-t border-brand-800 bg-brand-950 text-slate-300">
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold-500/60 to-transparent" />
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={labName}
                  className="h-9 w-auto max-w-[160px] shrink-0 object-contain mix-blend-lighten"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded border border-gold-500/30 bg-brand-800 font-serif text-lg font-semibold italic text-gold-100">
                  C
                </span>
              )}
              <div>
                <p className="text-base font-bold text-white">{labName}</p>
                <p className="font-mono text-[11px] uppercase tracking-widest text-slate-400">
                  {labEnglishName}
                </p>
              </div>
            </div>
            {tagline && (
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                {tagline}
              </p>
            )}
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[11px] uppercase tracking-widest text-gold-200/80">
              Navigation
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/" className="text-slate-300 transition hover:text-white">
                  研究组首页
                </Link>
              </li>
              <li>
                <Link href="/members" className="text-slate-300 transition hover:text-white">
                  团队成员
                </Link>
              </li>
              <li>
                <Link href="/publications" className="text-slate-300 transition hover:text-white">
                  发表论文
                </Link>
              </li>
              <li>
                <Link href="/news" className="text-slate-300 transition hover:text-white">
                  新闻动态
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[11px] uppercase tracking-widest text-gold-200/80">
              Contact
            </p>
            <div className="mt-3 space-y-2 text-sm text-slate-400">
              {address && <p className="leading-relaxed">{address}</p>}
              {contactEmail && (
                <p>
                  Email：{" "}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-gold-100 underline decoration-gold-500/40 underline-offset-4 transition hover:text-white"
                  >
                    {contactEmail}
                  </a>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {labName}. All rights reserved.</p>
          <p className="font-mono text-[11px] text-slate-500">
            Academic Portal · Self-Hosted
          </p>
        </div>
      </div>
    </footer>
  );
}
