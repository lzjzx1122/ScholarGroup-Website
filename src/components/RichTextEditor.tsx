"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Italic, Heading2, List, ListOrdered, ImagePlus, Link2 } from "lucide-react";
import { useRef, useState } from "react";

interface RichTextEditorProps {
  initialHtml?: string;
  onChange: (payload: { html: string; json: unknown }) => void;
}

export function RichTextEditor({ initialHtml = "", onChange }: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      Image,
      Placeholder.configure({ placeholder: "在此输入新闻正文，支持排版与插图..." }),
    ],
    content: initialHtml,
    onUpdate({ editor: ed }) {
      onChange({ html: ed.getHTML(), json: ed.getJSON() });
    },
  });

  if (!editor) return null;

  async function handleImageUpload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "news");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "图片上传失败");
      editor?.chain().focus().setImage({ src: data.publicUrl }).run();
    } catch (err) {
      alert(err instanceof Error ? err.message : "图片上传失败");
    } finally {
      setUploading(false);
    }
  }

  function handleSetLink() {
    const url = window.prompt("请输入链接地址（https://...）");
    if (!url) return;
    editor?.chain().focus().setLink({ href: url }).run();
  }

  return (
    <div className="overflow-hidden rounded border border-paper-border bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b border-paper-border bg-paper px-2 py-1.5">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive("bold") ? "bg-slate-200 text-brand-700" : "text-slate-700"}`}
          title="加粗"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive("italic") ? "bg-slate-200 text-brand-700" : "text-slate-700"}`}
          title="斜体"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive("heading", { level: 2 }) ? "bg-slate-200 text-brand-700" : "text-slate-700"}`}
          title="小标题"
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive("bulletList") ? "bg-slate-200 text-brand-700" : "text-slate-700"}`}
          title="无序列表"
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive("orderedList") ? "bg-slate-200 text-brand-700" : "text-slate-700"}`}
          title="有序列表"
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleSetLink}
          className="rounded p-1.5 text-slate-700 hover:bg-slate-200"
          title="插入链接"
        >
          <Link2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-700 hover:bg-slate-200 disabled:opacity-50"
          title="上传并插入图片"
        >
          <ImagePlus className="h-4 w-4" />
          <span>{uploading ? "上传中..." : "插图"}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImageUpload(f);
            e.target.value = "";
          }}
        />
      </div>
      <div className="prose prose-slate max-w-none p-4 text-sm">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
