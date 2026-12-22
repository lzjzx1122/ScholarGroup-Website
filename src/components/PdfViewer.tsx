"use client";

import { Download, ExternalLink, FileText } from "lucide-react";

export function PdfViewer({ pdfPath, title }: { pdfPath: string; title: string }) {
  const cleanPath = pdfPath.replace(/^\/+/, "");
  const viewUrl = cleanPath.startsWith("api/uploads/")
    ? `/${cleanPath}`
    : `/api/uploads/${cleanPath}`;
  const downloadUrl = `${viewUrl}?download=1`;

  return (
    <div className="overflow-hidden rounded-lg border border-paper-border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-800 bg-brand-900 px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <FileText className="h-4 w-4 text-gold-200" />
          <span>论文 PDF 全文阅读</span>
          <span className="hidden font-mono text-[11px] uppercase tracking-wider text-slate-400 sm:inline">
            · Embedded Viewer
          </span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/15"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            新窗口全屏
          </a>
          <a
            href={downloadUrl}
            className="inline-flex items-center gap-1.5 rounded bg-gold-500 px-3.5 py-1.5 text-xs font-semibold text-brand-950 transition hover:bg-gold-200"
          >
            <Download className="h-3.5 w-3.5" />
            下载 PDF
          </a>
        </div>
      </div>

      <div className="h-[80vh] min-h-[580px] w-full bg-[#1C232D]">
        <object
          data={`${viewUrl}#toolbar=1&navpanes=0&view=FitH`}
          type="application/pdf"
          className="h-full w-full"
          aria-label={title}
        >
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-sm text-slate-300">
            <p>当前浏览器不支持直接内嵌预览 PDF，请点击下方按钮打开或下载阅读。</p>
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1.5 rounded bg-gold-500 px-4 py-2 text-sm font-semibold text-brand-950 hover:bg-gold-200"
            >
              <Download className="h-4 w-4" />
              下载论文 PDF
            </a>
          </div>
        </object>
      </div>
    </div>
  );
}
