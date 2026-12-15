import { join } from "node:path"
import { Font } from "@react-pdf/renderer"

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
