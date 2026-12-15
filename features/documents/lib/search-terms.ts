/** The words of a search in lower case, without any punctuation. */
export const getSearchTerms = (search: string) =>
  (search.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 10)

/** Put around words that Postgres found, such as other inflections. */
export const MATCH_START = "\u0002"
export const MATCH_END = "\u0003"

/** Splits a text into parts that match the search and parts that don't. */
export function markTerms(text: string, search: string) {
  const terms = getSearchTerms(search)
  if (!terms.length) return [{ text, isMatch: false }]
  const found = `${MATCH_START}[^${MATCH_END}]*${MATCH_END}`
  return text
    .split(new RegExp(`(${[found, ...terms].join("|")})`, "giu"))
    .map((part, index) => ({
      text: part.replaceAll(MATCH_START, "").replaceAll(MATCH_END, ""),
      isMatch: index % 2 === 1,
    }))
    .filter((part) => part.text)
}
