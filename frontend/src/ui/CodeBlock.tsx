import { cn } from '../lib/cn'

interface CodeBlockProps {
  /** Rendered as plain text — never as HTML, never executed. */
  code: string
  /** Shown in the header, e.g. "vegetation_rule.py". */
  label?: string
  className?: string
  maxHeight?: string
}

/** Read-only code/JSON viewer for generated artifacts. */
export function CodeBlock({ code, label, className, maxHeight = '24rem' }: CodeBlockProps) {
  return (
    <figure className={cn('overflow-hidden rounded-md border border-line bg-ink-950', className)}>
      {label && (
        <figcaption className="border-b border-line bg-ink-850 px-3 py-1.5 font-mono text-[11px] text-ink-400">
          {label}
        </figcaption>
      )}
      <pre className="overflow-auto p-3 font-mono text-xs leading-5 text-ink-200" style={{ maxHeight }}>
        <code>{code}</code>
      </pre>
    </figure>
  )
}

/** Pretty-print a JSON artifact for CodeBlock. */
export function toPrettyJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
}
