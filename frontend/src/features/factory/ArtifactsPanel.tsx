import { useState, type KeyboardEvent } from 'react'
import { FileCode2, FileJson } from 'lucide-react'
import { cn } from '../../lib/cn'
import { ARTIFACT_ORDER, type ArtifactName, type Build } from '../../lib/types'
import { CodeBlock, EmptyState, Panel, toPrettyJson } from '../../ui'

const DESCRIPTIONS: Record<ArtifactName, string> = {
  'monitor_rule.py': 'Generated rule for this monitoring workflow',
  'sources.json': 'Observation dates, acquisition source, location and paired coverage',
  'requirements.json': 'Validated specification from the Requirements Agent',
  'app_config.json': 'Application configuration consumed by TerraWatch',
  'vegetation_rule.py': 'Generated alert rule, rendered from a trusted template',
  'test_cases.json': 'Acceptance cases proposed by the QA Agent',
  'qa_results.json': 'Test Runner output for every executed check',
}

export function ArtifactsPanel({ build }: { build: Build }) {
  const available = ARTIFACT_ORDER.filter((name) => build.artifacts[name] !== undefined)
  const [selected, setSelected] = useState<ArtifactName>('vegetation_rule.py')
  const active = available.includes(selected) ? selected : available[0]

  if (!active) {
    return (
      <Panel title="Generated artifacts">
        <EmptyState title="No artifacts yet" icon={<FileCode2 />}>
          Files appear here as each pipeline stage writes them.
        </EmptyState>
      </Panel>
    )
  }

  const value = build.artifacts[active]
  const code = typeof value === 'string' ? value : toPrettyJson(value)

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const index = available.indexOf(active)
    const step = event.key === 'ArrowRight' ? 1 : -1
    const next = available[(index + step + available.length) % available.length]
    setSelected(next)
    document.getElementById(`artifact-tab-${next}`)?.focus()
  }

  return (
    <Panel
      title="Generated artifacts"
      description={`${available.length} file${available.length === 1 ? '' : 's'} written for this build. Read-only; never executed in the browser.`}
      flush
    >
      <div role="tablist" aria-label="Artifact files" onKeyDown={handleKeyDown} className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2">
        {available.map((name) => {
          const isActive = name === active
          const Icon = name.endsWith('.py') ? FileCode2 : FileJson
          return (
            <button
              key={name}
              id={`artifact-tab-${name}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="artifact-panel"
              tabIndex={isActive ? 0 : -1}
              onClick={() => setSelected(name)}
              className={cn(
                '-mb-px flex items-center gap-1.5 border-b-2 px-2.5 py-2 font-mono text-xs whitespace-nowrap transition-colors',
                isActive ? 'border-accent-400 text-ink-100' : 'border-transparent text-ink-400 hover:text-ink-200',
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {name}
            </button>
          )
        })}
      </div>
      <div id="artifact-panel" role="tabpanel" aria-labelledby={`artifact-tab-${active}`} className="p-4">
        <p className="mb-2 text-xs text-ink-400">{DESCRIPTIONS[active]}</p>
        <CodeBlock code={code} maxHeight="20rem" />
      </div>
    </Panel>
  )
}
