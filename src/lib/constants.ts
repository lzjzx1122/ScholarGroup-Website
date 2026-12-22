import type { ContentStatus, MemberCategory, NewsCategory, VenueType } from "@prisma/client";

export const MEMBER_CATEGORY_LABEL: Record<MemberCategory, string> = {
  FACULTY: "指导教师",
  PHD: "博士研究生",
  MASTER: "硕士研究生",
  UNDERGRAD: "本科实习生",
  VISITING: "访问学者",
  ALUMNI: "毕业校友",
};

export const MEMBER_CATEGORY_EN: Record<MemberCategory, string> = {
  FACULTY: "Faculty",
  PHD: "Ph.D. Candidates",
  MASTER: "Master Students",
  UNDERGRAD: "Undergraduates",
  VISITING: "Visiting Scholars",
  ALUMNI: "Alumni",
};

export const MEMBER_CATEGORY_ORDER: MemberCategory[] = [
  "FACULTY",
  "PHD",
  "MASTER",
  "UNDERGRAD",
  "VISITING",
  "ALUMNI",
];

export const VENUE_TYPE_LABEL: Record<VenueType, string> = {
  CONFERENCE: "学术会议",
  JOURNAL: "学术期刊",
  PREPRINT: "预印本",
  THESIS: "学位论文",
  BOOK: "专著 / 章节",
};

export const NEWS_CATEGORY_LABEL: Record<NewsCategory, string> = {
  NEWS: "新闻动态",
  AWARD: "获奖喜报",
  RECRUITMENT: "招生招聘",
  EVENT: "学术活动",
};

export const STATUS_META: Record<ContentStatus, { label: string; className: string }> = {
  DRAFT: { label: "草稿", className: "border border-paper-border bg-paper-subtle text-ink-muted" },
  PENDING_REVIEW: {
    label: "待审核",
    className: "border border-gold-200 bg-gold-50 text-gold-700",
  },
  PUBLISHED: {
    label: "已发布",
    className: "border border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  REJECTED: {
    label: "已退回",
    className: "border border-rose-200 bg-rose-50 text-rose-700",
  },
};
