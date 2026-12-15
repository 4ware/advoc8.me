import { join } from "node:path"
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer"
import {
  AlignmentType,
  Document as WordDocument,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx"
import { parseMarkup, type Run } from "@/features/documents/lib/markup"
import type { GeneratedFormat } from "@/features/documents/types/document"

type Letter = { title: string; organizationName: string; content: string }

// Our own font: the ones built into PDF lack many letters, as in "Łukasz".
const fontFile = (name: string) =>
  join(process.cwd(), "features/documents/assets", `NotoSerif-${name}.ttf`)
Font.register({
  family: "Noto Serif",
  fonts: [
    { src: fontFile("Regular"), fontWeight: 400 },
    { src: fontFile("Bold"), fontWeight: 700 },
  ],
})
// It would hyphenate by English rules.
Font.registerHyphenationCallback((word) => [word])

const styles = StyleSheet.create({
  page: {
    fontFamily: "Noto Serif",
    fontSize: 11,
    lineHeight: 1.5,
    paddingTop: 70,
    paddingBottom: 70,
    paddingLeft: 70,
    paddingRight: 57,
  },
  header: { position: "absolute", top: 34, left: 70, right: 57, fontSize: 9, textAlign: "right" },
  footer: { position: "absolute", bottom: 34, left: 70, right: 57, fontSize: 9, textAlign: "center" },
  heading: { fontSize: 14, fontWeight: 700, marginTop: 8, marginBottom: 4 },
  item: { flexDirection: "row", paddingLeft: 10 },
  bullet: { width: 14 },
  itemText: { flex: 1 },
  bold: { fontWeight: 700 },
})

const PdfRuns = ({ runs }: { runs: Run[] }) =>
  runs.map(({ text, bold }, index) => (
    <Text key={index} style={bold ? styles.bold : undefined}>
      {text}
    </Text>
  ))

async function renderPdf({ title, organizationName, content }: Letter) {
  return renderToBuffer(
    <Document title={title} author={organizationName} language="de">
      <Page size="A4" style={styles.page}>
        <Text fixed style={styles.header}>
          {organizationName}
        </Text>
        {parseMarkup(content).map(({ type, runs }, index) =>
          type === "item" ? (
            <View key={index} style={styles.item}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.itemText}>
                <PdfRuns runs={runs} />
              </Text>
            </View>
          ) : (
            <Text
              key={index}
              style={type === "heading" ? styles.heading : undefined}
              // Headings stay with the text below them.
              minPresenceAhead={type === "heading" ? 40 : undefined}
            >
              {runs.length ? <PdfRuns runs={runs} /> : " "}
            </Text>
          )
        )}
        <Text
          fixed
          style={styles.footer}
          render={({ pageNumber, totalPages }) => `Seite ${pageNumber} von ${totalPages}`}
        />
      </Page>
    </Document>
  )
}

function renderWord({ title, organizationName, content }: Letter) {
  const small = 18
  return Packer.toBuffer(
    new WordDocument({
      title,
      creator: organizationName,
      styles: { default: { document: { run: { font: "Times New Roman", size: 24 } } } },
      sections: [
        {
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: organizationName, size: small })],
                }),
              ],
            }),
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      size: small,
                      children: ["Seite ", PageNumber.CURRENT, " von ", PageNumber.TOTAL_PAGES],
                    }),
                  ],
                }),
              ],
            }),
          },
          children: parseMarkup(content).map(
            ({ type, runs }) =>
              new Paragraph({
                heading: type === "heading" ? HeadingLevel.HEADING_1 : undefined,
                bullet: type === "item" ? { level: 0 } : undefined,
                children: runs.map(({ text, bold }) => new TextRun({ text, bold })),
              })
          ),
        },
      ],
    })
  )
}

/** Turns a text with markup into a file with letterhead and page numbers. */
export async function renderDocument(format: GeneratedFormat, letter: Letter) {
  return new Uint8Array(await (format === "pdf" ? renderPdf(letter) : renderWord(letter)))
}
