/** TerraForge mark: an orbit ring over a field grid. */
export function LogoMark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <rect x="1" y="1" width="30" height="30" rx="8" className="fill-ink-850 stroke-ink-600" strokeWidth="1.5" />
      <path d="M8 20h16M8 24h16M12 16v12M20 16v12" className="stroke-accent-600" strokeWidth="1.5" />
      <ellipse cx="16" cy="13" rx="10" ry="4.5" className="stroke-accent-400" strokeWidth="1.75" />
      <circle cx="24.5" cy="10.5" r="2" className="fill-accent-300" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="hidden text-[15px] font-semibold tracking-tight text-ink-100 min-[420px]:inline">
        Terra<span className="text-accent-400">Forge</span>
      </span>
    </span>
  )
}
