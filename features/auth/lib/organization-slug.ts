const umlauts: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" }

/** URL-safe, unique slug: "Kanzlei Müller & Söhne" → "kanzlei-mueller-soehne-3f9a1c2b". */
export function createOrganizationSlug(
  name: string,
  suffix = crypto.randomUUID().slice(0, 8)
) {
  const base = name
    .toLowerCase()
    .replace(/[äöüß]/g, (char) => umlauts[char])
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "")
  return `${base || "kanzlei"}-${suffix}`
}
