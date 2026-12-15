/** Letters use a tiny markup: `# Überschrift`, `- Punkt` and `**fett**`. */
export type Run = { text: string; bold: boolean }
export type Block = { type: "heading" | "paragraph" | "item"; runs: Run[] }

const toRuns = (text: string): Run[] =>
  text
    .split(/(\*\*.+?\*\*)/)
    .filter(Boolean)
    .map((part) =>
      /^\*\*.+\*\*$/.test(part)
        ? { text: part.slice(2, -2), bold: true }
        : { text: part, bold: false }
    )

/** One block per line; empty lines stay as distance. */
export const parseMarkup = (content: string): Block[] =>
  content.split(/\r?\n/).map((line) => {
    if (/^# \S/.test(line)) return { type: "heading", runs: toRuns(line.slice(2).trim()) }
    if (/^- \S/.test(line)) return { type: "item", runs: toRuns(line.slice(2).trim()) }
    return { type: "paragraph", runs: toRuns(line.trimEnd()) }
  })

export const toPlainText = (content: string) =>
  parseMarkup(content)
    .map(({ runs }) => runs.map(({ text }) => text).join(""))
    .join("\n")
