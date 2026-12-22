import crypto from "crypto";

export function makeSlug(input: string, fallbackPrefix = "item"): string {
  const ascii = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  const suffix = crypto.randomBytes(3).toString("hex");
  return ascii ? `${ascii}-${suffix}` : `${fallbackPrefix}-${suffix}`;
}
