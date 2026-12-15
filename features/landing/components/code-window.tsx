import { CodeXmlIcon, GitBranchIcon } from "lucide-react"
import { advoc8PrinciplesLines } from "@/features/landing/lib/content"

/** Decorative, tilted code window spelling out the advoc8 principles. */
export function CodeWindow() {
  return (
    <div aria-hidden="true" className="relative min-w-0 self-center">
      <div className="-rotate-3 rounded-[8px] border border-secondary-foreground/30 bg-[color-mix(in_srgb,var(--navy)_85%,oklch(22.4424%_.0073872_67.437))]">
        <div className="flex items-center gap-[5px] border-b border-secondary-foreground/25 p-[13px]">
          <span className="size-[5px] rounded-full bg-accent" />
          <span className="size-[5px] rounded-full bg-secondary-foreground/50" />
          <span className="size-[5px] rounded-full bg-secondary-foreground/50" />
          <span className="ml-3 text-[8px] text-[color-mix(in_srgb,var(--navy-foreground)_55%,var(--navy))]">
            advoc8 / unsere-prinzipien
          </span>
          <CodeXmlIcon className="ml-auto size-[15px] text-secondary-foreground" />
        </div>
        <div className="px-[22px] py-6 font-mono text-[11px] leading-[2.2] whitespace-pre max-[1100px]:px-3.5 max-[1100px]:py-5 max-[1100px]:text-[9px] max-[760px]:px-[17px] max-[760px]:py-[21px] max-[760px]:text-[10px]">
          {advoc8PrinciplesLines.map((line, index) => (
            <div key={index}>
              {line.map((token, tokenIndex) => (
                <span key={tokenIndex} className={token.className}>
                  {token.text}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-[5px] border-t border-secondary-foreground/25 px-3.5 py-2.5 font-mono text-[8px] text-secondary-foreground">
          <GitBranchIcon className="size-[13px]" />
          main
          <span className="ml-auto flex items-center gap-[5px]">
            <span className="size-[5px] rounded-full bg-secondary-foreground" />
            Open by design
          </span>
        </div>
      </div>
      <div className="absolute -right-5 -bottom-[17px] flex rotate-3 items-center gap-[11px] rounded-[6px] bg-navy-foreground px-[17px] py-[13px] text-[10px] leading-[1.6] text-navy shadow-float max-[760px]:-right-1.5 max-[760px]:-bottom-[15px] max-[760px]:px-3 max-[760px]:py-2.5 max-[760px]:text-[9px]">
        <CodeXmlIcon className="size-5 text-secondary-foreground" />
        <span>
          Offener Code.
          <br />
          <span className="font-semibold">Klare Haltung.</span>
        </span>
      </div>
    </div>
  )
}
