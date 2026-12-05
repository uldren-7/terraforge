import { Bot, Cog, FileCheck2, Satellite } from 'lucide-react'
import { Panel } from '../../ui'

const STEPS = [
  {
    icon: Bot,
    title: 'Specify',
    body: 'The Requirements Agent turns the request into a schema-validated specification. Unsupported asks are rejected, not guessed.',
  },
  {
    icon: Cog,
    title: 'Generate',
    body: 'A deterministic generator renders the app configuration and an executable alert rule from a trusted template.',
  },
  {
    icon: FileCheck2,
    title: 'Verify',
    body: 'The QA Agent proposes acceptance cases; the Test Runner executes them with fixed baseline checks against the generated rule.',
  },
  {
    icon: Satellite,
    title: 'Ship',
    body: 'Only a build whose checks all pass opens as TerraWatch, applying its own rule to cached Sentinel-2 NDVI observations.',
  },
] as const

export function FactoryIntro() {
  return (
    <Panel title="How a build works" description="Submit a request to start. Every result below comes from the build API.">
      <ol className="grid gap-4 sm:grid-cols-2">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="rounded-md border border-line bg-ink-950/60 p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md border border-line bg-ink-850 text-accent-400">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="font-mono text-[11px] text-ink-500">0{i + 1}</span>
              <span className="text-sm font-medium text-ink-100">{title}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-ink-400">{body}</p>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
