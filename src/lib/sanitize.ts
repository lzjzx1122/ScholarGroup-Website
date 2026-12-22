/**
 * Lightweight HTML sanitizer for Tiptap rich-text content:
 * strips script/style/iframe/object/embed tags, inline on* handlers, and javascript: URIs.
 */
export function sanitizeNewsHtml(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed|form|meta|link)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|form|meta|link)\b[^>]*\/?>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}
