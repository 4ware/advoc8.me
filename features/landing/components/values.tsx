import { CodeXmlIcon, GitBranchIcon, LockKeyholeIcon, ShieldCheckIcon } from "lucide-react"
import { landingValues } from "@/features/landing/lib/content"

const valueIcons = [CodeXmlIcon, ShieldCheckIcon, LockKeyholeIcon, GitBranchIcon]

/** Single-row strip of principles under the hero. */
export function Values() {
  return (
    <section
      aria-label="Unsere Prinzipien"
      className="mx-[5.2%] flex items-center justify-between gap-[18px] border-y py-[27px] max-[760px]:mx-[6%] max-[760px]:py-[25px]"
    >
      <p className="text-[11px] leading-[1.7] text-muted-foreground max-[760px]:hidden">
        Ein neuer Standard.
        <br />
        <span className="font-medium text-heading">Mit guten Gründen.</span>
      </p>
      <ul className="contents max-[760px]:grid max-[760px]:w-full max-[760px]:grid-cols-2 max-[760px]:gap-5">
        {landingValues.map((value, index) => {
          const Icon = valueIcons[index] ?? CodeXmlIcon
          return (
            <li
              key={value}
              className="flex items-center gap-2.5 text-[11px] text-heading max-[1100px]:gap-[7px] max-[1100px]:text-[9px]"
            >
              <Icon
                aria-hidden="true"
                className="size-[18px] shrink-0 stroke-[1.4px] text-secondary-foreground max-[760px]:size-[17px]"
              />
              {value}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
