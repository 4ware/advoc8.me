const format = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 })

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${format.format(Math.max(bytes / 1024, 0.1))} KB`
    : `${format.format(bytes / 1024 / 1024)} MB`
