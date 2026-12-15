const format = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" })

/** Amounts of money are whole cents everywhere. */
export const formatMoney = (cents: number) => format.format(cents / 100)

/** For a text field: `1234,50`. */
export const toMoneyInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",")

/** Reads `1.234,50`, `1234,5` or `1234.50`; null if it is no amount. */
export function parseMoney(text: string) {
  const value = text.replace(/[\s€]/g, "")
  const isGerman = /^\d+(,\d{1,2})?$/.test(value) || /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)
  if (!isGerman && !/^\d+\.\d{2}$/.test(value)) return null
  const plain = isGerman ? value.replaceAll(".", "").replace(",", ".") : value
  const [euros, cents = ""] = plain.split(".")
  return Number(euros) * 100 + Number(cents.padEnd(2, "0"))
}
