/** "Dr. Anna Schmidt" or the company's name. */
export function getClientName(client: {
  type: "person" | "company"
  firstName: string
  lastName: string
  companyName: string
}) {
  return client.type === "company"
    ? client.companyName
    : [client.firstName, client.lastName].filter(Boolean).join(" ")
}
