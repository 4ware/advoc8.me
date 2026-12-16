/** What an email may say: that there is something new, never what. */
export const noticeTexts = {
  message: {
    subject: "Neue Nachricht",
    heading: "Sie haben eine neue Nachricht.",
    action: "hat Ihnen eine Nachricht geschickt",
    button: "Nachricht lesen",
  },
  document: {
    subject: "Neues Dokument",
    heading: "Sie haben ein neues Dokument.",
    action: "hat Ihnen ein Dokument freigegeben",
    button: "Dokument öffnen",
  },
  invoice: {
    subject: "Neue Rechnung",
    heading: "Sie haben eine neue Rechnung.",
    action: "hat Ihnen eine Rechnung freigegeben",
    button: "Rechnung öffnen",
  },
  case: {
    subject: "Neuer Stand",
    heading: "Es gibt einen neuen Stand.",
    action: "hat den Stand Ihrer Angelegenheit aktualisiert",
    button: "Stand ansehen",
  },
  "intake-requested": {
    subject: "Bitte um Angaben",
    heading: "Ihre Kanzlei braucht einige Angaben.",
    action: "bittet Sie, die Mandatsaufnahme auszufüllen",
    button: "Mandatsaufnahme öffnen",
  },
  "intake-submitted": {
    subject: "Mandatsaufnahme",
    heading: "Eine Mandatsaufnahme ist ausgefüllt.",
    action: "hat die Mandatsaufnahme ausgefüllt",
    button: "Angaben prüfen",
  },
  upload: {
    subject: "Neue Unterlagen",
    heading: "Es gibt neue Unterlagen.",
    action: "hat Unterlagen hochgeladen",
    button: "Unterlagen ansehen",
  },
} as const
export type NoticeKind = keyof typeof noticeTexts
