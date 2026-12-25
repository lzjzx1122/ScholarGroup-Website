"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  FileEdit,
  FileUp,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { ContentStatus, VenueType } from "@prisma/client";
import { STATUS_META, VENUE_TYPE_LABEL } from "@/lib/constants";
import { getDisplayVenue } from "@/lib/venue";
import { findDuplicatePublication } from "@/lib/publication-dedup";
import { matchLabMembers } from "@/lib/author-match";

interface LinkedAuthor {
  memberId: string;
  authorOrder: number;
  name: string;
  englishName: string | null;
}

interface PubItem {
  id: string;
  slug: string;
  title: string;
  authorsText: string;
  authorsWithAffiliation: string | null;
  venue: string;
  venueShort: string | null;
  venueType: VenueType;
  year: number;
  publishedDate: string | null;
  conferenceDate: string | null;
  conferenceLocation: string | null;
  conferenceCountry: string | null;
  volume: string | null;
  issue: string | null;
  pages: string | null;
  ccfRank: string | null;
  abstract: string | null;
  doi: string | null;
  arxivId: string | null;
  pdfPath: string | null;
  codeUrl: string | null;
  projectUrl: string | null;
  bibtex: string | null;
  fundingGrants: string[];
  featured: boolean;
  featuredOrder: number;
  status: ContentStatus;
  reviewNote: string | null;
  submittedById: string | null;
  submitterName: string;
  linkedAuthors: LinkedAuthor[];
}

interface MemberOption {
  id: string;
  name: string;
  englishName: string | null;
}

function splitGrantsInput(text: string): string[] {
  return text
    .split(/[\n,，;；]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function PublicationsManager({
  isAdmin,
  currentUserId,
  currentMember,
  initialItems,
  members,
}: {
  isAdmin: boolean;
  currentUserId: string;
  currentMember: MemberOption | null;
  initialItems: PubItem[];
  members: MemberOption[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);

  const [importMode, setImportMode] = useState<"bibtex" | "doi" | "arxiv" | "ack">("bibtex");
  const [importInput, setImportInput] = useState("");
  const [importing, setImporting] = useState(false);

  const [title, setTitle] = useState("");
  const [authorsText, setAuthorsText] = useState("");
  const [authorsWithAffiliation, setAuthorsWithAffiliation] = useState("");
  const [venue, setVenue] = useState("");
  const [venueShort, setVenueShort] = useState("");
  const [venueType, setVenueType] = useState<VenueType>("CONFERENCE");
  const [year, setYear] = useState(new Date().getFullYear());
  const [publishedDate, setPublishedDate] = useState("");
  const [conferenceDate, setConferenceDate] = useState("");
  const [conferenceLocation, setConferenceLocation] = useState("");
  const [conferenceCountry, setConferenceCountry] = useState("");
  const [volume, setVolume] = useState("");
  const [issue, setIssue] = useState("");
  const [pages, setPages] = useState("");
  const [ccfRank, setCcfRank] = useState("");
  const [doi, setDoi] = useState("");
  const [arxivId, setArxivId] = useState("");
  const [codeUrl, setCodeUrl] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [abstract, setAbstract] = useState("");
  const [bibtex, setBibtex] = useState("");
  const [fundingGrantsText, setFundingGrantsText] = useState("");
  const [pdfPath, setPdfPath] = useState("");
  const [featured, setFeatured] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  // Inline quick editor for existing papers (authors, affiliations, metadata, linked members, PDF, funding)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAuthorsText, setEditAuthorsText] = useState("");
  const [editAuthorsWithAff, setEditAuthorsWithAff] = useState("");
  const [editPublishedDate, setEditPublishedDate] = useState("");
  const [editConferenceDate, setEditConferenceDate] = useState("");
  const [editConferenceLocation, setEditConferenceLocation] = useState("");
  const [editConferenceCountry, setEditConferenceCountry] = useState("");
  const [editVolume, setEditVolume] = useState("");
  const [editIssue, setEditIssue] = useState("");
  const [editPages, setEditPages] = useState("");
  const [editMemberIds, setEditMemberIds] = useState<string[]>([]);
  const [editPdfPath, setEditPdfPath] = useState("");
  const [editGrantsText, setEditGrantsText] = useState("");
  const [editAckInput, setEditAckInput] = useState("");
  const [editVenueShort, setEditVenueShort] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editNotice, setEditNotice] = useState("");

  // List filter, self-claim & homepage featured management state
  const [listSearch, setListSearch] = useState("");
  const [onlyMyLinked, setOnlyMyLinked] = useState(false);
  const [onlyFeatured, setOnlyFeatured] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);
  const [reorderingFeatured, setReorderingFeatured] = useState(false);
  const [featuredNotice, setFeaturedNotice] = useState("");

  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const liveDuplicate = findDuplicatePublication({ title, doi, arxivId }, items);

  async function refreshList() {
    const listRes = await fetch("/api/publications?scope=admin");
    const listData = await listRes.json();
    if (listRes.ok && listData.items) {
      setItems(
        listData.items.map(
          (
            p: Omit<PubItem, "linkedAuthors" | "submitterName"> & {
              submittedBy?: { name?: string };
              authors?: Array<{
                memberId: string;
                authorOrder: number;
                member: { id: string; name: string; englishName: string | null };
              }>;
            }
          ) => ({
            ...p,
            featuredOrder: typeof p.featuredOrder === "number" ? p.featuredOrder : 1000,
            fundingGrants: p.fundingGrants || [],
            submitterName: p.submittedBy?.name ?? "系统",
            linkedAuthors: (p.authors || []).map((a) => ({
              memberId: a.memberId,
              authorOrder: a.authorOrder,
              name: a.member.name,
              englishName: a.member.englishName,
            })),
          })
        )
      );
    }
  }

  async function handleAutoImport() {
    if (!importInput.trim()) return;
    setError("");
    setMessage("");
    setImporting(true);
    try {
      const res = await fetch("/api/publications/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: importMode, input: importInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "解析失败");

      if (importMode === "ack") {
        const grants: string[] = data.fundingGrants || [];
        if (grants.length === 0) {
          setMessage("未在致谢文本中识别到基金号，可直接在下方「资助基金号」框手动填写。");
        } else {
          setFundingGrantsText(grants.join(", "));
          setMessage(`已按致谢原先后顺序提取到 ${grants.length} 个基金号：${grants.join("、")}`);
        }
        return;
      }

      const pub = data.publication;
      setTitle(pub.title || "");
      setAuthorsText(pub.authorsText || "");
      setAuthorsWithAffiliation(pub.authorsWithAffiliation || "");
      setVenue(pub.venue || "");
      setVenueShort(pub.venueShort || "");
      setVenueType(pub.venueType || "CONFERENCE");
      setYear(pub.year || new Date().getFullYear());
      setPublishedDate(pub.publishedDate || "");
      setConferenceDate(pub.conferenceDate || "");
      setConferenceLocation(pub.conferenceLocation || "");
      setConferenceCountry(pub.conferenceCountry || "");
      setVolume(pub.volume || "");
      setIssue(pub.issue || "");
      setPages(pub.pages || "");
      setDoi(pub.doi || "");
      setArxivId(pub.arxivId || "");
      setAbstract(pub.abstract || "");
      setProjectUrl(pub.projectUrl || "");
      if (pub.bibtex) setBibtex(pub.bibtex);

      const grants: string[] = pub.fundingGrants || [];
      if (grants.length > 0) {
        setFundingGrantsText(grants.join(", "));
      }

      const matched: Array<{ memberId: string }> = data.matchedAuthors || [];
      if (matched.length > 0) {
        setSelectedMemberIds(matched.map((m) => m.memberId));
      }
      setMessage(
        `解析成功！已自动填充字段${matched.length > 0 ? `、匹配 ${matched.length} 位成员` : ""}${grants.length > 0 ? `、识别 ${grants.length} 个基金号` : ""}，请核对后选择 CCF 分级提交。`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "自动导入失败");
    } finally {
      setImporting(false);
    }
  }

  async function handlePdfUpload(file: File) {
    setUploadingPdf(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "papers");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "PDF 上传失败");
      setPdfPath(data.relativePath);

      const extracted: string[] = data.extractedGrants || [];
      if (extracted.length > 0) {
        setFundingGrantsText(extracted.join(", "));
        setMessage(
          `PDF 上传成功，并从致谢段按先后顺序自动识别出 ${extracted.length} 个基金号：${extracted.join("、")}`
        );
      } else {
        setMessage("PDF 上传成功（未自动识别到基金号，如论文含致谢基金可粘贴 Ack 文本解析或手动填入）。");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 上传失败");
    } finally {
      setUploadingPdf(false);
    }
  }

  function toggleMember(memberId: string) {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  }

  async function handleCreate(targetStatus: ContentStatus) {
    setError("");
    setMessage("");
    if (liveDuplicate) {
      const statusLabel = STATUS_META[liveDuplicate.item.status]?.label ?? liveDuplicate.item.status;
      setError(
        `检测到重复提交：列表中已存在《${liveDuplicate.item.title}》（${liveDuplicate.item.year}，状态：${statusLabel}，匹配依据：相同${liveDuplicate.reason}），请勿重复添加。`
      );
      return;
    }
    if (!ccfRank) {
      setError("请选择 CCF 分级（如无对应分级请选择「无」）。");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          authorsText,
          authorsWithAffiliation: authorsWithAffiliation.trim() || null,
          venue,
          venueShort: venueShort.trim() || null,
          venueType,
          year,
          publishedDate: publishedDate.trim() || null,
          conferenceDate: conferenceDate.trim() || null,
          conferenceLocation: conferenceLocation.trim() || null,
          conferenceCountry: conferenceCountry.trim() || null,
          volume: volume.trim() || null,
          issue: issue.trim() || null,
          pages: pages.trim() || null,
          ccfRank,
          doi: doi || null,
          arxivId: arxivId || null,
          codeUrl: codeUrl || null,
          projectUrl: projectUrl || null,
          abstract: abstract || null,
          bibtex: bibtex || null,
          fundingGrants: splitGrantsInput(fundingGrantsText),
          pdfPath: pdfPath || null,
          featured,
          status: targetStatus,
          authorLinks: selectedMemberIds.map((memberId, index) => ({
            memberId,
            authorOrder: index + 1,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");

      setTitle("");
      setAuthorsText("");
      setAuthorsWithAffiliation("");
      setVenue("");
      setVenueShort("");
      setPublishedDate("");
      setConferenceDate("");
      setConferenceLocation("");
      setConferenceCountry("");
      setVolume("");
      setIssue("");
      setPages("");
      setCcfRank("");
      setDoi("");
      setArxivId("");
      setCodeUrl("");
      setProjectUrl("");
      setAbstract("");
      setBibtex("");
      setFundingGrantsText("");
      setPdfPath("");
      setSelectedMemberIds([]);
      setImportInput("");
      setMessage(
        targetStatus === "PUBLISHED"
          ? "论文已直接发布！"
          : targetStatus === "PENDING_REVIEW"
            ? "论文已提交审核！"
            : "论文草稿已保存。"
      );
      router.refresh();
      await refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  function openQuickEdit(item: PubItem) {
    if (editingId === item.id) {
      setEditingId(null);
      return;
    }
    setEditingId(item.id);
    setEditAuthorsText(item.authorsText);
    setEditAuthorsWithAff(item.authorsWithAffiliation || "");
    setEditPublishedDate(item.publishedDate || "");
    setEditConferenceDate(item.conferenceDate || "");
    setEditConferenceLocation(item.conferenceLocation || "");
    setEditConferenceCountry(item.conferenceCountry || "");
    setEditVolume(item.volume || "");
    setEditIssue(item.issue || "");
    setEditPages(item.pages || "");
    setEditMemberIds(item.linkedAuthors.map((a) => a.memberId));
    setEditPdfPath(item.pdfPath || "");
    setEditGrantsText((item.fundingGrants || []).join(", "));
    setEditVenueShort(getDisplayVenue(item));
    setEditAckInput("");
    setEditNotice("");
  }

  function toggleEditMember(memberId: string) {
    setEditMemberIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  }

  function handleAutoMatchEditMembers() {
    const matched = matchLabMembers(editAuthorsText, members);
    if (matched.length === 0) {
      setEditNotice("未从当前作者名单中自动匹配到研究组成员，请手动点击下方成员标签勾选。");
      return;
    }
    setEditMemberIds(matched.map((m) => m.memberId));
    setEditNotice(`已按作者名单自动匹配 ${matched.length} 位研究组成员，点击「保存更新」生效。`);
  }

  async function handleToggleSelfClaim(item: PubItem, isClaimed: boolean) {
    if (!currentMember) return;
    if (!isClaimed) {
      const matched = matchLabMembers(item.authorsText, [currentMember]);
      if (matched.length === 0) {
        const confirmed = window.confirm(
          `该论文作者名单中未自动匹配到您的姓名（${currentMember.name}${
            currentMember.englishName ? ` / ${currentMember.englishName}` : ""
          }，可能因缩写或拼写差异），确认将其关联到您的个人主页吗？`
        );
        if (!confirmed) return;
      }
    }

    setClaimingId(item.id);
    try {
      const res = await fetch(`/api/publications/${item.id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: isClaimed ? "unclaim" : "claim" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "操作失败");
      setItems((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, linkedAuthors: data.authors || [] } : p))
      );
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "操作失败");
    } finally {
      setClaimingId(null);
    }
  }

  async function handleQuickEditPdf(file: File) {
    setEditBusy(true);
    setEditNotice("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "papers");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "PDF 上传失败");
      setEditPdfPath(data.relativePath);
      const extracted: string[] = data.extractedGrants || [];
      if (extracted.length > 0) {
        setEditGrantsText(extracted.join(", "));
        setEditNotice(`PDF 已上传并按原顺序提取出 ${extracted.length} 个基金号，点击「保存更新」生效。`);
      } else {
        setEditNotice("PDF 已上传，点击「保存更新」生效。");
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "上传失败");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleQuickEditParseAck() {
    if (!editAckInput.trim()) return;
    setEditBusy(true);
    setEditNotice("");
    try {
      const res = await fetch("/api/publications/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "ack", input: editAckInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "解析失败");
      const grants: string[] = data.fundingGrants || [];
      if (grants.length > 0) {
        setEditGrantsText(grants.join(", "));
        setEditNotice(`按致谢原顺序提取出 ${grants.length} 个基金号：${grants.join("、")}`);
      } else {
        setEditNotice("未识别到基金号，可直接手动输入。");
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "解析失败");
    } finally {
      setEditBusy(false);
    }
  }

  async function saveQuickEdit(id: string) {
    if (!editAuthorsText.trim()) {
      alert("作者名单不能为空");
      return;
    }
    setEditBusy(true);
    try {
      const matchedPositions = new Map(
        matchLabMembers(editAuthorsText, members).map((m) => [m.memberId, m.authorOrder])
      );
      const authorLinks = editMemberIds.map((memberId, idx) => ({
        memberId,
        authorOrder: matchedPositions.get(memberId) ?? idx + 1,
      }));

      const res = await fetch(`/api/publications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorsText: editAuthorsText.trim(),
          authorsWithAffiliation: editAuthorsWithAff.trim() || null,
          publishedDate: editPublishedDate.trim() || null,
          conferenceDate: editConferenceDate.trim() || null,
          conferenceLocation: editConferenceLocation.trim() || null,
          conferenceCountry: editConferenceCountry.trim() || null,
          volume: editVolume.trim() || null,
          issue: editIssue.trim() || null,
          pages: editPages.trim() || null,
          venueShort: editVenueShort.trim() || null,
          pdfPath: editPdfPath || null,
          fundingGrants: splitGrantsInput(editGrantsText),
          authorLinks,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "保存失败");
      }
      setEditingId(null);
      await refreshList();
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "保存失败");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleResubmit(id: string) {
    const res = await fetch(`/api/publications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PENDING_REVIEW" }),
    });
    if (res.ok) {
      await refreshList();
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "提交审核失败");
    }
  }

  async function handleToggleFeatured(item: PubItem) {
    if (!isAdmin) return;
    setTogglingFeaturedId(item.id);
    setFeaturedNotice("");
    try {
      const nextFeatured = !item.featured;
      const res = await fetch(`/api/publications/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ featured: nextFeatured }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "更新首页展示状态失败");
      }
      await refreshList();
      router.refresh();
      setFeaturedNotice(
        nextFeatured
          ? `已将《${item.title}》加入首页「代表性论文」`
          : `已将《${item.title}》移出首页「代表性论文」`
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "操作失败");
    } finally {
      setTogglingFeaturedId(null);
    }
  }

  async function handleMoveFeatured(id: string, direction: -1 | 1) {
    if (!isAdmin) return;
    const currentList = items
      .filter((item) => item.featured)
      .sort((a, b) => a.featuredOrder - b.featuredOrder);
    const idx = currentList.findIndex((p) => p.id === id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= currentList.length) return;

    const reordered = [...currentList];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    const orderedIds = reordered.map((p) => p.id);
    const orderMap = new Map(orderedIds.map((pid, i) => [pid, i + 1]));

    setItems((prev) =>
      prev.map((p) => (orderMap.has(p.id) ? { ...p, featuredOrder: orderMap.get(p.id)! } : p))
    );
    setReorderingFeatured(true);
    setFeaturedNotice("");
    try {
      const res = await fetch("/api/publications/reorder-featured", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "保存顺序失败");
      }
      setFeaturedNotice("首页代表性论文顺序已保存并同步生效。");
      router.refresh();
    } catch (e) {
      await refreshList();
      alert(e instanceof Error ? e.message : "保存顺序失败");
    } finally {
      setReorderingFeatured(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("确认删除该论文记录？（已上传的 PDF 也将同步清理）")) return;
    const res = await fetch(`/api/publications/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "删除失败");
    }
  }

  const featuredItems = items
    .filter((item) => item.featured)
    .sort((a, b) => a.featuredOrder - b.featuredOrder);
  const publishedFeaturedIds = featuredItems
    .filter((item) => item.status === "PUBLISHED")
    .map((item) => item.id);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="border-b border-paper-border pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-600">
          Publications CMS
        </p>
        <h1 className="mt-1.5 text-2xl font-bold text-ink">论文管理</h1>
        <p className="mt-1 text-sm text-ink-muted">
          支持粘贴 BibTeX、输入 DOI / arXiv ID、粘贴致谢文本或直接上传 PDF 自动按顺序提取基金号与会议简称。
        </p>
      </header>

      {/* Admin Featured Publications Order Manager */}
      {isAdmin && (
        <section className="border border-paper-border bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Star className="h-4 w-4 fill-gold-500 text-gold-600" />
                <h2 className="text-base font-bold text-ink">
                  首页「代表性论文」展示顺序
                </h2>
                <span className="rounded border border-gold-200 bg-gold-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold-700">
                  已选 {publishedFeaturedIds.length} / 5 篇
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-subtle">
                首页按以下顺序优先展示前 5 篇已发布论文；若不足 5 篇，剩余空位自动按「最新年份 → 最新添加」补足。
              </p>
            </div>
            <a
              href="#existing-publications"
              className="rounded border border-paper-border bg-paper/50 px-3 py-1.5 text-xs font-medium text-brand-700 transition hover:border-brand-600/40 hover:bg-white"
            >
              在下方已有论文中勾选更多 ↓
            </a>
          </div>

          {featuredNotice && (
            <p className="mt-3 text-xs font-medium text-emerald-700">{featuredNotice}</p>
          )}

          {featuredItems.length === 0 ? (
            <p className="mt-4 rounded border border-dashed border-paper-border bg-paper/40 px-4 py-4 text-xs text-ink-subtle">
              当前尚未手动指定首页代表性论文（首页将默认按「最新年份 → 最新添加」自动展示前 5 篇）。可在下方「已有论文」列表中点击星标按钮随时加入。
            </p>
          ) : (
            <div className="mt-4 divide-y divide-paper-border border border-paper-border">
              {featuredItems.map((item, idx) => {
                const pubRank = publishedFeaturedIds.indexOf(item.id);
                const isLiveOnHome = pubRank >= 0 && pubRank < 5;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex h-6 w-8 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold ${
                          isLiveOnHome
                            ? "border-gold-200 bg-gold-50 text-gold-700"
                            : "border-paper-border bg-paper text-ink-subtle"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                          <span className="font-semibold text-brand-700">
                            {getDisplayVenue(item)}
                          </span>
                          <span className="text-ink-subtle">{item.year}</span>
                          {item.status !== "PUBLISHED" ? (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                              {STATUS_META[item.status].label} · 发布后生效
                            </span>
                          ) : isLiveOnHome ? (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                              首页展示中
                            </span>
                          ) : (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                              候补（超 5 篇暂不显示，上移即可展示）
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                          {item.title}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={reorderingFeatured || idx === 0}
                        onClick={() => handleMoveFeatured(item.id, -1)}
                        className="rounded border border-paper-border bg-white p-1.5 text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35"
                        title="上移一位"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={reorderingFeatured || idx === featuredItems.length - 1}
                        onClick={() => handleMoveFeatured(item.id, 1)}
                        className="rounded border border-paper-border bg-white p-1.5 text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35"
                        title="下移一位"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={togglingFeaturedId === item.id || reorderingFeatured}
                        onClick={() => handleToggleFeatured(item)}
                        className="ml-1 inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                        title="取消首页优先展示"
                      >
                        <X className="h-3.5 w-3.5" />
                        移出首页
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Quick Auto-Import Box */}
      <section className="border border-brand-200 bg-brand-50/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-ink">
            <Sparkles className="h-4 w-4 text-gold-600" />
            快捷解析导入
          </h2>
          <div className="flex flex-wrap rounded border border-paper-border bg-white p-0.5 text-xs">
            {(
              [
                ["bibtex", "粘贴 BibTeX"],
                ["doi", "输入 DOI"],
                ["arxiv", "输入 arXiv ID"],
                ["ack", "解析致谢基金号 (Ack)"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setImportMode(mode)}
                className={`rounded px-3 py-1 font-medium transition ${
                  importMode === mode
                    ? "bg-brand-800 text-white"
                    : "text-ink-muted hover:bg-paper-subtle"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {importMode === "bibtex" || importMode === "ack" ? (
            <textarea
              rows={4}
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder={
                importMode === "bibtex"
                  ? "@inproceedings{zhang2026..., title={...}, author={...}, booktitle={...}, year={2026}}"
                  : "粘贴论文 Acknowledgement / 致谢段落原文，将严格按出现先后顺序提取全部基金号（如 62372290, 2023YFB4502100...）"
              }
              className="flex-1 rounded border border-paper-border bg-white p-3 font-mono text-xs focus:border-brand-600 focus:outline-none"
            />
          ) : (
            <input
              type="text"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder={
                importMode === "doi"
                  ? "示例：10.1145/3589132.3625641"
                  : "示例：2401.12345 或 https://arxiv.org/abs/2401.12345"
              }
              className="flex-1 rounded border border-paper-border bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
            />
          )}
          <button
            type="button"
            disabled={importing}
            onClick={handleAutoImport}
            className="shrink-0 rounded bg-brand-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            {importing ? "解析中..." : importMode === "ack" ? "提取基金号" : "解析并填充"}
          </button>
        </div>
      </section>

      {/* Create Form */}
      <section className="border border-paper-border bg-white p-6">
        <h2 className="text-base font-bold text-ink">新增论文</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">论文标题 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              完整作者列表（英文逗号分隔）*
            </label>
            <input
              type="text"
              value={authorsText}
              onChange={(e) => setAuthorsText(e.target.value)}
              placeholder="Wei Zhang, San Li, Si Wang"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              含单位作者列表（括号含单位，仅论文详情页展示；DOI/BibTeX 导入时自动填充）
            </label>
            <textarea
              rows={2}
              value={authorsWithAffiliation}
              onChange={(e) => setAuthorsWithAffiliation(e.target.value)}
              placeholder="Shenghao Ao (Shanghai Jiao Tong University), Zijun Li (Shanghai Jiao Tong University), ..."
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 p-2.5 text-xs focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 grid gap-3 border border-paper-border bg-paper/40 p-3.5 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-ink-muted">发表日期（仅详情页）</label>
              <input
                type="text"
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value)}
                placeholder="2026-11-14"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-muted">会议开会日期</label>
              <input
                type="text"
                value={conferenceDate}
                onChange={(e) => setConferenceDate(e.target.value)}
                placeholder="2026-11-15 ~ 2026-11-18"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-muted">开会地点 / 城市</label>
              <input
                type="text"
                value={conferenceLocation}
                onChange={(e) => setConferenceLocation(e.target.value)}
                placeholder="Hong Kong"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-muted">国家 / 地区</label>
              <input
                type="text"
                value={conferenceCountry}
                onChange={(e) => setConferenceCountry(e.target.value)}
                placeholder="China"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-muted">卷号 (Volume)</label>
              <input
                type="text"
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                placeholder="23"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-muted">期号 (Issue)</label>
              <input
                type="text"
                value={issue}
                onChange={(e) => setIssue(e.target.value)}
                placeholder="2"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-ink-muted">页码 (Pages)</label>
              <input
                type="text"
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                placeholder="1243-1258"
                className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">
              会议 / 期刊简称 *（首页与列表展示）
            </label>
            <input
              type="text"
              value={venueShort}
              onChange={(e) => setVenueShort(e.target.value)}
              placeholder="ATC / EuroSys / SOSP / CVPR"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">
              会议 / 期刊全称 *（仅详情页与 BibTeX 展示）
            </label>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Proceedings of the 2026 ACM SIGOPS Annual Technical Conference"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className="block text-xs font-medium text-ink-muted">类别</label>
              <select
                value={venueType}
                onChange={(e) => setVenueType(e.target.value as VenueType)}
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-2 py-2 text-sm"
              >
                {Object.entries(VENUE_TYPE_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">年份 *</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-2 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">CCF 分级 *</label>
              <select
                required
                value={ccfRank}
                onChange={(e) => setCcfRank(e.target.value)}
                className={`mt-1 w-full rounded border bg-paper/30 px-2 py-2 text-sm focus:border-brand-600 focus:bg-white focus:outline-none ${
                  !ccfRank ? "border-gold-500/70 text-ink-subtle" : "border-paper-border text-ink"
                }`}
              >
                <option value="" disabled>
                  请选择...
                </option>
                <option value="A">CCF-A</option>
                <option value="B">CCF-B</option>
                <option value="C">CCF-C</option>
                <option value="NONE">无</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">DOI</label>
            <input
              type="text"
              value={doi}
              onChange={(e) => setDoi(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">arXiv ID</label>
            <input
              type="text"
              value={arxivId}
              onChange={(e) => setArxivId(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">代码链接 (GitHub)</label>
            <input
              type="url"
              value={codeUrl}
              onChange={(e) => setCodeUrl(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">项目主页 / 论文链接</label>
            <input
              type="url"
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 text-sm"
            />
          </div>

          {/* PDF Upload + auto Ack extraction */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              论文 PDF 文件（最大 50MB；上传后自动从 Acknowledgement 段落按先后顺序识别基金号）
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-paper-border bg-paper px-3 py-2 text-xs font-medium text-ink hover:bg-paper-subtle">
                <FileUp className="h-4 w-4 text-brand-700" />
                <span>{uploadingPdf ? "上传并解析中..." : "选择并上传 PDF"}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePdfUpload(f);
                    e.target.value = "";
                  }}
                />
              </label>
              {pdfPath && (
                <span className="font-mono text-xs text-emerald-700">已上传：{pdfPath}</span>
              )}
            </div>
          </div>

          {/* Funding Grants */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              资助基金号（严格按先后顺序展示，逗号或换行分隔；仅在论文详情页显示）
            </label>
            <input
              type="text"
              value={fundingGrantsText}
              onChange={(e) => setFundingGrantsText(e.target.value)}
              placeholder="例如：62372290, 2023YFB4502100, U23A20309（上传 PDF 或使用上方「解析致谢」自动填充）"
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 px-3 py-2 font-mono text-xs focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              关联研究组成员（成员主页将自动聚合该论文）
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {members.map((m) => {
                const checked = selectedMemberIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMember(m.id)}
                    className={`rounded border px-3 py-1 text-xs font-medium transition ${
                      checked
                        ? "border-brand-800 bg-brand-800 text-white"
                        : "border-paper-border bg-white text-ink-muted hover:border-brand-600/40"
                    }`}
                  >
                    {m.name}
                    {m.englishName ? ` (${m.englishName})` : ""}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">摘要 (Abstract)</label>
            <textarea
              rows={3}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 p-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted">
              自定义 BibTeX（可选，留空将按字段自动生成）
            </label>
            <textarea
              rows={3}
              value={bibtex}
              onChange={(e) => setBibtex(e.target.value)}
              className="mt-1 w-full rounded border border-paper-border bg-paper/30 p-3 font-mono text-xs"
            />
          </div>

          {isAdmin && (
            <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              在首页「代表性论文」优先展示
            </label>
          )}
        </div>

        {liveDuplicate && (
          <div className="mt-4 flex items-start gap-2 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                检测到可能重复的论文（匹配依据：相同{liveDuplicate.reason}）
              </p>
              <p className="mt-0.5">
                已有记录：《{liveDuplicate.item.title}》（{liveDuplicate.item.year} ·{" "}
                {STATUS_META[liveDuplicate.item.status]?.label}）。如需补传 PDF 或修改基金号，请直接在下方列表点击「PDF / 基金」。
              </p>
            </div>
          </div>
        )}

        {message && <p className="mt-4 text-sm text-emerald-700">{message}</p>}
        {error && <p className="mt-4 text-sm text-rose-700">{error}</p>}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={saving || Boolean(liveDuplicate)}
            onClick={() => handleCreate("DRAFT")}
            className="rounded border border-paper-border bg-white px-4 py-2 text-sm font-medium text-ink-muted hover:bg-paper-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            存为草稿
          </button>
          <button
            type="button"
            disabled={saving || Boolean(liveDuplicate)}
            onClick={() => handleCreate("PENDING_REVIEW")}
            className="rounded bg-gold-500 px-4 py-2 text-sm font-semibold text-brand-950 hover:bg-gold-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            提交管理员审核
          </button>
          {isAdmin && (
            <button
              type="button"
              disabled={saving || Boolean(liveDuplicate)}
              onClick={() => handleCreate("PUBLISHED")}
              className="rounded bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              直接发布上线
            </button>
          )}
        </div>
      </section>

      {/* Existing Publications */}
      <section id="existing-publications" className="scroll-mt-8 border border-paper-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">已有论文 ({items.length})</h2>
            <p className="mt-0.5 text-xs text-ink-subtle">
              所有成员均可一键将已有已发布论文关联或取消关联到自己的个人主页（免审核即时生效）；管理员可直接编辑作者名单与全部关联成员。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-subtle" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="筛选标题 / 作者 / 会议 / 年份..."
                className="w-56 rounded border border-paper-border bg-paper/40 py-1.5 pl-8 pr-2.5 text-xs focus:border-brand-600 focus:bg-white focus:outline-none"
              />
            </div>
            {isAdmin && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-paper-border bg-paper/40 px-2.5 py-1.5 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={onlyFeatured}
                  onChange={(e) => setOnlyFeatured(e.target.checked)}
                />
                只看首页代表作
              </label>
            )}
            {currentMember && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-paper-border bg-paper/40 px-2.5 py-1.5 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={onlyMyLinked}
                  onChange={(e) => setOnlyMyLinked(e.target.checked)}
                />
                只看我关联的
              </label>
            )}
          </div>
        </div>

        <div className="mt-4 divide-y divide-paper-border">
          {items
            .filter((item) => {
              if (onlyFeatured && !item.featured) return false;
              if (onlyMyLinked && currentMember) {
                const mine = item.linkedAuthors.some((a) => a.memberId === currentMember.id);
                if (!mine) return false;
              }
              const q = listSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                item.title.toLowerCase().includes(q) ||
                item.authorsText.toLowerCase().includes(q) ||
                getDisplayVenue(item).toLowerCase().includes(q) ||
                item.venue.toLowerCase().includes(q) ||
                String(item.year).includes(q)
              );
            })
            .map((item) => {
            const canModify =
              isAdmin || (item.submittedById === currentUserId && item.status !== "PUBLISHED");
            const canResubmit =
              canModify && (item.status === "DRAFT" || item.status === "REJECTED");
            const canClaim =
              Boolean(currentMember) &&
              (item.status === "PUBLISHED" || isAdmin || item.submittedById === currentUserId);
            const isClaimedByMe = Boolean(
              currentMember && item.linkedAuthors.some((a) => a.memberId === currentMember.id)
            );
            return (
              <div key={item.id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span
                        className={`rounded px-2 py-0.5 font-medium ${STATUS_META[item.status].className}`}
                      >
                        {STATUS_META[item.status].label}
                      </span>
                      {item.featured && (
                        <span className="inline-flex items-center gap-1 rounded border border-gold-200 bg-gold-50 px-2 py-0.5 font-semibold text-gold-700">
                          <Star className="h-3 w-3 fill-gold-500 text-gold-600" />
                          首页代表作
                        </span>
                      )}
                      <span className="font-semibold text-brand-700">
                        {getDisplayVenue(item)}
                      </span>
                      <span className="text-ink-subtle">{item.year}</span>
                      <span className="text-ink-subtle">提交人：{item.submitterName}</span>
                      {item.pdfPath && <span className="text-emerald-700">已附 PDF</span>}
                      {item.fundingGrants.length > 0 && (
                        <span className="text-gold-700">
                          {item.fundingGrants.length} 个基金号
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{item.authorsText}</p>
                    {item.linkedAuthors.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-ink-subtle">已关联成员：</span>
                        {item.linkedAuthors.map((a) => (
                          <span
                            key={a.memberId}
                            className={`rounded border px-2 py-0.5 font-medium ${
                              currentMember && a.memberId === currentMember.id
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-paper-border bg-paper text-ink-muted"
                            }`}
                          >
                            {a.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {item.reviewNote && (
                      <p className="mt-1 text-xs text-rose-700">审核意见：{item.reviewNote}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={togglingFeaturedId === item.id}
                        onClick={() => handleToggleFeatured(item)}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                          item.featured
                            ? "border-gold-300 bg-gold-50 text-gold-800 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                            : "border-paper-border bg-white text-ink-muted hover:border-gold-300 hover:bg-gold-50/50 hover:text-gold-800"
                        }`}
                        title={item.featured ? "点击移出首页代表性论文" : "点击设为首页代表性论文"}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            item.featured ? "fill-gold-500 text-gold-600" : ""
                          }`}
                        />
                        {item.featured ? "取消首页展示" : "设为首页代表作"}
                      </button>
                    )}
                    {canClaim && (
                      <button
                        type="button"
                        disabled={claimingId === item.id}
                        onClick={() => handleToggleSelfClaim(item, isClaimedByMe)}
                        className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                          isClaimedByMe
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                            : "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
                        }`}
                      >
                        {isClaimedByMe ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5" />
                            已关联我的主页
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            关联到我的主页
                          </>
                        )}
                      </button>
                    )}
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => openQuickEdit(item)}
                        className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-brand-600/40 hover:text-brand-700"
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                        {editingId === item.id ? "收起" : "编辑作者 / 成员 / PDF"}
                      </button>
                    )}
                    {canResubmit && (
                      <button
                        type="button"
                        onClick={() => handleResubmit(item.id)}
                        className="inline-flex items-center gap-1 rounded border border-gold-200 bg-gold-50 px-2.5 py-1 text-xs font-medium text-gold-700 hover:bg-gold-100"
                      >
                        <Send className="h-3 w-3" />
                        提交审核
                      </button>
                    )}
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded p-1.5 text-ink-subtle hover:bg-rose-50 hover:text-rose-700"
                        title="删除"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {editingId === item.id && (
                  <div className="mt-3 space-y-3 border border-paper-border bg-paper/60 p-4">
                    <div>
                      <label className="block text-xs font-medium text-ink-muted">
                        作者名单（authorsText）*
                      </label>
                      <input
                        type="text"
                        value={editAuthorsText}
                        onChange={(e) => setEditAuthorsText(e.target.value)}
                        className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-1.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-muted">
                        含单位作者列表（括号含单位，仅论文详情页展示）
                      </label>
                      <textarea
                        rows={2}
                        value={editAuthorsWithAff}
                        onChange={(e) => setEditAuthorsWithAff(e.target.value)}
                        placeholder="Shenghao Ao (Shanghai Jiao Tong University), ..."
                        className="mt-1 w-full rounded border border-paper-border bg-white p-2 text-xs"
                      />
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-4">
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted">发表日期</label>
                        <input
                          type="text"
                          value={editPublishedDate}
                          onChange={(e) => setEditPublishedDate(e.target.value)}
                          placeholder="2026-11-14"
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted">会议日期</label>
                        <input
                          type="text"
                          value={editConferenceDate}
                          onChange={(e) => setEditConferenceDate(e.target.value)}
                          placeholder="2026-11-15 ~ 2026-11-18"
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted">开会地点</label>
                        <input
                          type="text"
                          value={editConferenceLocation}
                          onChange={(e) => setEditConferenceLocation(e.target.value)}
                          placeholder="Hong Kong"
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted">国家/地区</label>
                        <input
                          type="text"
                          value={editConferenceCountry}
                          onChange={(e) => setEditConferenceCountry(e.target.value)}
                          placeholder="China"
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted">卷号</label>
                        <input
                          type="text"
                          value={editVolume}
                          onChange={(e) => setEditVolume(e.target.value)}
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted">期号</label>
                        <input
                          type="text"
                          value={editIssue}
                          onChange={(e) => setEditIssue(e.target.value)}
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-ink-muted">页码</label>
                        <input
                          type="text"
                          value={editPages}
                          onChange={(e) => setEditPages(e.target.value)}
                          placeholder="1243-1258"
                          className="mt-1 w-full rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-ink-muted">
                          关联研究组成员（成员主页将自动聚合该论文，已选 {editMemberIds.length} 人）
                        </label>
                        <button
                          type="button"
                          onClick={handleAutoMatchEditMembers}
                          className="rounded border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
                        >
                          按作者名单自动匹配
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {members.map((m) => {
                          const checked = editMemberIds.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => toggleEditMember(m.id)}
                              className={`rounded border px-2.5 py-1 text-xs font-medium transition ${
                                checked
                                  ? "border-brand-800 bg-brand-800 text-white"
                                  : "border-paper-border bg-white text-ink-muted hover:border-brand-600/40"
                              }`}
                            >
                              {m.name}
                              {m.englishName ? ` (${m.englishName})` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-ink-muted">
                          会议 / 期刊简称
                        </label>
                        <input
                          type="text"
                          value={editVenueShort}
                          onChange={(e) => setEditVenueShort(e.target.value)}
                          className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-muted">
                          补传 / 替换论文 PDF（自动提取致谢基金号）
                        </label>
                        <div className="mt-1 flex items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-paper-border bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper-subtle">
                            <FileUp className="h-3.5 w-3.5 text-brand-700" />
                            <span>{editBusy ? "处理中..." : "上传 PDF"}</span>
                            <input
                              type="file"
                              accept="application/pdf"
                              className="hidden"
                              disabled={editBusy}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleQuickEditPdf(f);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {editPdfPath && (
                            <span className="truncate font-mono text-[11px] text-emerald-700">
                              {editPdfPath}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-muted">
                        粘贴致谢文本提取基金号（可选）
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={editAckInput}
                          onChange={(e) => setEditAckInput(e.target.value)}
                          placeholder="粘贴 Acknowledgement 原文，按先后顺序抽基金号..."
                          className="flex-1 rounded border border-paper-border bg-white px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={editBusy}
                          onClick={handleQuickEditParseAck}
                          className="rounded border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
                        >
                          解析 Ack
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-muted">
                        资助基金号（按先后顺序，逗号分隔）
                      </label>
                      <input
                        type="text"
                        value={editGrantsText}
                        onChange={(e) => setEditGrantsText(e.target.value)}
                        className="mt-1 w-full rounded border border-paper-border bg-white px-3 py-1.5 font-mono text-xs"
                      />
                    </div>

                    {editNotice && <p className="text-xs text-emerald-700">{editNotice}</p>}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-paper-border bg-white px-3 py-1.5 text-xs text-ink-muted hover:bg-paper-subtle"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        disabled={editBusy}
                        onClick={() => saveQuickEdit(item.id)}
                        className="rounded bg-brand-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                      >
                        保存更新
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
