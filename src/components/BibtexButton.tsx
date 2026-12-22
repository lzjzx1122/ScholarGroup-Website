"use client";

import { useState } from "react";
import { Check, Copy, Quote } from "lucide-react";

export function BibtexButton({ bibtex }: { bibtex: string }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setOpen(true);
    }
  }

  return (
    <div className="inline-flex flex-col items-start">
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded border border-paper-border bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-ink-muted transition hover:border-brand-600/40 hover:text-brand-700"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-700" />
              <span className="text-emerald-700">已复制</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>BibTeX</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] text-ink-subtle transition hover:bg-paper-subtle hover:text-ink"
        >
          <Quote className="h-3 w-3" />
          <span>{open ? "收起" : "展开"}</span>
        </button>
      </div>
      {open && (
        <pre className="mt-3 w-full max-w-2xl overflow-x-auto rounded border border-brand-800 bg-brand-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
          {bibtex}
        </pre>
      )}
    </div>
  );
}
