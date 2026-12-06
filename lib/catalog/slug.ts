export function slugifyProductName(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "product";
}

export function resolveUniqueSlug(baseSlug: string, existingSlugs: Set<string>): string {
  const normalized = slugifyProductName(baseSlug);
  if (!existingSlugs.has(normalized)) {
    return normalized;
  }
  let suffix = 2;
  while (existingSlugs.has(`${normalized}-${suffix}`)) {
    suffix += 1;
  }
  return `${normalized}-${suffix}`;
}
