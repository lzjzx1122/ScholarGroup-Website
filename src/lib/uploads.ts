import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

export type UploadBucket = "papers" | "avatars" | "news" | "brand";

const ALLOWED_CONFIG: Record<
  UploadBucket,
  { maxBytes: number; mimes: Set<string>; exts: Set<string> }
> = {
  papers: {
    maxBytes: 50 * 1024 * 1024, // 50 MB
    mimes: new Set(["application/pdf"]),
    exts: new Set([".pdf"]),
  },
  avatars: {
    maxBytes: 5 * 1024 * 1024, // 5 MB
    mimes: new Set(["image/jpeg", "image/png", "image/webp"]),
    exts: new Set([".jpg", ".jpeg", ".png", ".webp"]),
  },
  news: {
    maxBytes: 10 * 1024 * 1024, // 10 MB
    mimes: new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]),
    exts: new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]),
  },
  brand: {
    maxBytes: 5 * 1024 * 1024, // 5 MB
    mimes: new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]),
    exts: new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]),
  },
};

export function getUploadRoot(): string {
  return path.resolve(process.env.UPLOAD_DIR || "./uploads");
}

function validateMagicBytes(bucket: UploadBucket, ext: string, buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  if (bucket === "papers") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (bucket === "brand" && ext === ".svg") {
    const head = buffer.subarray(0, Math.min(buffer.length, 512)).toString("utf8").trim();
    return /<svg[\s>]/i.test(head);
  }
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isGif = buffer.subarray(0, 4).toString("ascii") === "GIF8";
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return isPng || isJpeg || isGif || isWebp;
}

function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  const cleaned = buffer
    .toString("utf8")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, "");
  return Buffer.from(cleaned, "utf8");
}

export async function saveUploadedFile(
  file: File,
  bucket: UploadBucket
): Promise<{ relativePath: string; fullPath: string; publicUrl: string; size: number }> {
  const cfg = ALLOWED_CONFIG[bucket];
  if (file.size === 0) {
    throw new Error("上传文件为空。");
  }
  if (file.size > cfg.maxBytes) {
    throw new Error(`文件超出大小限制（最大 ${Math.round(cfg.maxBytes / 1024 / 1024)}MB）。`);
  }

  const ext = path.extname(file.name).toLowerCase();
  if (!cfg.exts.has(ext) || (file.type && !cfg.mimes.has(file.type))) {
    throw new Error(`不支持的文件类型：${file.type || ext}`);
  }

  let buffer: Buffer = Buffer.from(await file.arrayBuffer());
  if (!validateMagicBytes(bucket, ext, buffer)) {
    throw new Error("文件内容与扩展名不匹配，已拒绝上传。");
  }
  if (bucket === "brand" && ext === ".svg") {
    buffer = sanitizeSvgBuffer(buffer);
  }

  const root = getUploadRoot();
  const targetDir = path.join(root, bucket);
  await fs.mkdir(targetDir, { recursive: true });

  const fileName = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await fs.writeFile(fullPath, buffer);

  const relativePath = `${bucket}/${fileName}`;
  return {
    relativePath,
    fullPath,
    publicUrl: `/api/uploads/${relativePath}`,
    size: buffer.length,
  };
}

export function resolveSafeUploadPath(segments: string[]): string | null {
  if (segments.length !== 2) return null;
  const [bucket, fileName] = segments;
  if (!["papers", "avatars", "news", "brand"].includes(bucket)) return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName) || fileName.includes("..")) return null;

  const root = getUploadRoot();
  const resolved = path.resolve(root, bucket, fileName);
  if (!resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

export async function deleteUploadedFileIfExists(urlOrRelPath?: string | null): Promise<void> {
  if (!urlOrRelPath) return;
  const cleaned = urlOrRelPath
    .trim()
    .replace(/^\/+/, "")
    .replace(/^api\/uploads\//, "");
  const segments = cleaned.split("/").filter(Boolean);
  const resolved = resolveSafeUploadPath(segments);
  if (!resolved) return;
  try {
    await fs.unlink(resolved);
  } catch {
    // Ignore already-deleted or external URLs
  }
}
