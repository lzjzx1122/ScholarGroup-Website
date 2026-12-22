"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Sparkles, Trash2, Upload } from "lucide-react";

interface AvatarCutoutValue {
  avatarUrl: string;
  avatarCutoutUrl: string;
  showInHero: boolean;
}

interface AvatarCutoutUploaderProps {
  name: string;
  value: AvatarCutoutValue;
  onChange: (next: AvatarCutoutValue) => void;
}

async function uploadImageToServer(fileOrBlob: File | Blob, fileName: string): Promise<string> {
  const fd = new FormData();
  const file =
    fileOrBlob instanceof File
      ? fileOrBlob
      : new File([fileOrBlob], fileName, { type: "image/png" });
  fd.append("file", file);
  fd.append("bucket", "avatars");
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "图片上传失败");
  return data.publicUrl as string;
}

/**
 * Tight-crop transparent portrait PNG around foreground pixels so every portrait
 * has consistent scale and anchors cleanly to the bottom of Hero banner rows.
 */
async function tightCropCutoutPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = bitmap.width;
    srcCanvas.height = bitmap.height;
    const srcCtx = srcCanvas.getContext("2d");
    if (!srcCtx) return blob;
    srcCtx.drawImage(bitmap, 0, 0);

    const { data, width, height } = srcCtx.getImageData(0, 0, bitmap.width, bitmap.height);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 16) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) return blob;

    const cropW = Math.max(1, maxX - minX + 1);
    const cropH = Math.max(1, maxY - minY + 1);
    const padX = Math.round(cropW * 0.05);
    const padTop = Math.round(cropH * 0.06);

    const sx = Math.max(0, minX - padX);
    const sy = Math.max(0, minY - padTop);
    const sw = Math.min(width - sx, cropW + padX * 2);
    const sh = Math.min(height - sy, maxY - sy + 1); // anchor bottom flush

    const maxOutHeight = 560;
    const scale = sh > maxOutHeight ? maxOutHeight / sh : 1;
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return blob;
    outCtx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

    const cropped = await new Promise<Blob | null>((resolve) =>
      outCanvas.toBlob((b) => resolve(b), "image/png")
    );
    return cropped || blob;
  } finally {
    bitmap.close();
  }
}

async function resolveImglyPublicPath(): Promise<string | undefined> {
  try {
    const res = await fetch("/imgly/resources.json", { method: "HEAD" });
    if (res.ok) {
      return `${window.location.origin}/imgly/`;
    }
  } catch {
    // Fallback to library default CDN in local dev
  }
  return undefined;
}

export function AvatarCutoutUploader({
  name,
  value,
  onChange,
}: AvatarCutoutUploaderProps) {
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");

  async function runCutoutAndUpload(
    source: File | Blob | string,
    uploadedAvatarUrl: string
  ): Promise<{ url: string; providerLabel: string }> {
    // 1. Try server-side Aliyun Aidge ImageMatting first (using the uploaded public avatar URL)
    if (uploadedAvatarUrl.startsWith("/api/uploads/avatars/")) {
      try {
        setStatusText("正在调用阿里云 Aidge 智能抠图...");
        const apiRes = await fetch("/api/cutout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageUrl: uploadedAvatarUrl }),
        });
        if (apiRes.ok) {
          const pngBlob = await apiRes.blob();
          setStatusText("正在自动裁切构图并上传透明人像...");
          const croppedBlob = await tightCropCutoutPng(pngBlob);
          const url = await uploadImageToServer(croppedBlob, "portrait-cutout.png");
          return {
            url,
            providerLabel: "阿里云 Aidge 智能抠图",
          };
        }
      } catch {
        // Fall through cleanly to local browser cutout
      }
    }

    // 2. Fallback to local browser-side AI cutout
    setStatusText("正在使用本地浏览器人像抠图引擎（兜底模式）...");
    const { removeBackground } = await import("@imgly/background-removal");
    const publicPath = await resolveImglyPublicPath();

    const cutoutBlob = await removeBackground(source, {
      model: "isnet_quint8",
      device: "cpu",
      ...(publicPath ? { publicPath } : {}),
      output: { format: "image/png", quality: 0.9 },
      progress: (key, current, total) => {
        if (total > 0) {
          const pct = Math.min(100, Math.round((current / total) * 100));
          if (key.includes("fetch")) {
            setStatusText(`首次加载本地抠图模型 ${pct}%（加载后浏览器自动缓存）...`);
          } else {
            setStatusText(`正在本地识别并抠出人像 ${pct}%...`);
          }
        }
      },
    });

    setStatusText("正在自动裁切构图并上传透明人像...");
    const croppedBlob = await tightCropCutoutPng(cutoutBlob);
    const url = await uploadImageToServer(croppedBlob, "portrait-cutout.png");
    return { url, providerLabel: "本地兜底抠图" };
  }

  async function handleAvatarSelect(file: File) {
    setBusy(true);
    setError("");
    try {
      setStatusText("正在上传原始头像...");
      const avatarUrl = await uploadImageToServer(file, file.name);
      onChange({ ...value, avatarUrl, showInHero: true });

      try {
        const { url: avatarCutoutUrl, providerLabel } = await runCutoutAndUpload(file, avatarUrl);
        onChange({ ...value, avatarUrl, avatarCutoutUrl, showInHero: true });
        setStatusText(
          `原始头像与人像抠图均已生成（引擎：${providerLabel}），记得点击底部「保存」生效。`
        );
      } catch (cutErr) {
        setStatusText("");
        setError(
          `原始头像已上传，但自动抠图失败（${
            cutErr instanceof Error ? cutErr.message : "浏览器兼容或网络原因"
          }），可重试或直接上传透明 PNG。`
        );
      }
    } catch (e) {
      setStatusText("");
      setError(e instanceof Error ? e.message : "头像上传失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecutExisting() {
    if (!value.avatarUrl) return;
    setBusy(true);
    setError("");
    try {
      const { url: avatarCutoutUrl, providerLabel } = await runCutoutAndUpload(
        value.avatarUrl,
        value.avatarUrl
      );
      onChange({ ...value, avatarCutoutUrl, showInHero: true });
      setStatusText(`人像抠图已重新生成（引擎：${providerLabel}），请点击保存按钮生效。`);
    } catch (e) {
      setStatusText("");
      setError(e instanceof Error ? e.message : "重新抠图失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleManualCutoutUpload(file: File) {
    setBusy(true);
    setError("");
    try {
      setStatusText("正在裁切并上传透明 PNG...");
      const cropped = await tightCropCutoutPng(file);
      const avatarCutoutUrl = await uploadImageToServer(cropped, "manual-cutout.png");
      onChange({ ...value, avatarCutoutUrl, showInHero: true });
      setStatusText("已替换自定义透明人像，请点击保存按钮生效。");
    } catch (e) {
      setStatusText("");
      setError(e instanceof Error ? e.message : "上传失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border border-paper-border bg-paper/60 p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-5">
        {/* Original Avatar Preview */}
        <div className="flex flex-col items-center gap-1.5">
          {value.avatarUrl ? (
            <img
              src={value.avatarUrl}
              alt={name || "头像"}
              className="h-24 w-20 rounded border border-paper-border object-cover bg-white"
            />
          ) : (
            <div className="flex h-24 w-20 items-center justify-center rounded bg-brand-800 font-serif text-2xl italic text-gold-100">
              {(name || "M").slice(0, 1)}
            </div>
          )}
          <span className="text-[11px] text-ink-subtle">成员页原图</span>
        </div>

        {/* Cutout Preview on Academic Navy Backdrop */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="hero-navy-surface relative flex h-24 w-24 items-end justify-center overflow-hidden rounded border border-brand-700">
            {value.avatarCutoutUrl ? (
              <img
                src={value.avatarCutoutUrl}
                alt="人像抠图预览"
                className="hero-portrait-fade h-[92%] w-auto max-w-none object-contain object-bottom"
              />
            ) : (
              <span className="mb-8 px-2 text-center text-[10px] text-slate-400">
                暂无抠图
              </span>
            )}
          </div>
          <span className="text-[11px] text-ink-subtle">首页藏青底预览</span>
        </div>

        {/* Controls */}
        <div className="flex-1 min-w-[220px] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded bg-brand-700 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-600 transition ${
                busy ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{busy ? "处理中..." : "上传头像并自动抠人像"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAvatarSelect(f);
                  e.target.value = "";
                }}
              />
            </label>

            {value.avatarUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={handleRecutExisting}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                重新抠图
              </button>
            )}

            <label
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 ${
                busy ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>手动传透明 PNG</span>
              <input
                type="file"
                accept="image/png,image/webp"
                className="hidden"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleManualCutoutUpload(f);
                  e.target.value = "";
                }}
              />
            </label>

            {value.avatarCutoutUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onChange({ ...value, avatarCutoutUrl: "" })}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                title="移除抠图（保留原始头像）"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-ink-subtle">
            在研成员生成人像抠图后将默认展示在首页蓝色 Banner 人像墙中（毕业校友会自动排除）。
          </p>

          {statusText && (
            <p className="text-xs text-brand-700">{statusText}</p>
          )}
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
