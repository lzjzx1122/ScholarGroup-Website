/**
 * Strict URL validation helpers to prevent javascript:/data: XSS injection
 * and enforce safe local upload paths where required.
 */

const LOCAL_UPLOAD_RE = /^\/api\/uploads\/(avatars|papers|news|brand)\/[a-zA-Z0-9._-]+$/;

/**
 * Returns a safe http(s) URL string, or null if empty or using a disallowed protocol.
 */
export function sanitizeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates optional external link fields (homepage, GitHub, Google Scholar, codeUrl, projectUrl).
 */
export function isSafeExternalUrlOrEmpty(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  return sanitizeExternalUrl(raw) !== null;
}

/**
 * Validates optional site-local upload URLs (e.g. /api/uploads/avatars/<uuid>.png).
 */
export function isSafeLocalUploadPathOrEmpty(
  raw?: string | null,
  allowedBuckets?: Array<"avatars" | "papers" | "news" | "brand">
): boolean {
  if (!raw || !raw.trim()) return true;
  const trimmed = raw.trim();
  const match = trimmed.match(LOCAL_UPLOAD_RE);
  if (!match) return false;
  if (allowedBuckets && !allowedBuckets.includes(match[1] as "avatars" | "papers" | "news" | "brand")) {
    return false;
  }
  return !trimmed.includes("..");
}

/**
 * Validates optional image URLs that may be either local upload paths or external http(s) URLs.
 */
export function isSafeImageUrlOrEmpty(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  return isSafeLocalUploadPathOrEmpty(raw) || isSafeExternalUrlOrEmpty(raw);
}
