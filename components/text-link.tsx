import Link from "next/link"

export function TextLink(props: React.ComponentProps<typeof Link>) {
  return (
    <Link
      className="rounded-sm font-medium text-heading underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      {...props}
    />
  )
}
