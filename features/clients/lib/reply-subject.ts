/** `AW:` once, and never longer than a subject may be. */
export const getReplySubject = (subject: string) =>
  (/^aw:/i.test(subject) ? subject : `AW: ${subject}`).slice(0, 200)
