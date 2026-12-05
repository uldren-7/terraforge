import { Bot, Check, ShieldCheck, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatDelta, formatNdvi } from '../../lib/format'
import type { Build, MonitorQaResult, QaResult } from '../../lib/types'
import { Badge, EmptyState, Panel } from '../../ui'

function AlertValue({ value }: { value: boolean }) {
  return <span className={value ? 'text-warning-400' : 'text-ink-300'}>{value ? 'Alert' : 'No alert'}</span>
}

function ResultRow({ result }: { result: QaResult | MonitorQaResult }) {
  const isAgent = result.source === 'agent'
  if ('losses' in result) return (
    <tr className="border-t border-line text-ink-200">
      <td className="px-4 py-2">{result.description} · {result.source}</td>
      <td>{JSON.stringify(result.losses)}</td><td>{result.expected}</td><td>{result.actual}</td>
      <td className="text-right pr-5">{result.passed ? 'Pass' : 'Fail'}</td>
    </tr>
  )
  return (
    <tr className={cn('border-t border-line align-top', !result.passed && 'bg-danger-900/40')}>
      <td className="py-2.5 pr-3 pl-5">
        <div className="text-ink-100">{result.description}</div>
        <div className="mt-1">
          <Badge tone={isAgent ? 'agent' : 'neutral'} icon={isAgent ? <Bot aria-hidden /> : <ShieldCheck aria-hidden />}>
            {isAgent ? 'QA Agent case' : 'Baseline case'}
          </Badge>
        </div>
      </td>
      <td className="px-3 py-2.5 font-mono whitespace-nowrap text-ink-300">
        {formatNdvi(result.earlier)} → {formatNdvi(result.later)}
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <div>
          <AlertValue value={result.expected_alert} />
        </div>
        <div className="font-mono text-[11px] text-ink-500">Δ {formatDelta(result.expected_delta, 3)}</div>
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <div>
          <AlertValue value={result.actual_alert} />
        </div>
        <div className="font-mono text-[11px] text-ink-500">Δ {formatDelta(result.actual_delta, 3)}</div>
      </td>
      <td className="py-2.5 pr-5 pl-3 text-right">
        {result.passed ? (
          <Badge tone="success" icon={<Check aria-hidden />}>
            Pass
          </Badge>
        ) : (
          <Badge tone="danger" icon={<X aria-hidden />}>
            Fail
          </Badge>
        )}
      </td>
    </tr>
  )
}

export function QaResultsPanel({ build }: { build: Build }) {
  const qa = build.qa_results
  const proposed = build.artifacts['test_cases.json']

  if (!qa) {
    return (
      <Panel title="QA evidence" description="Executed checks against the generated rule.">
        <EmptyState title="No tests executed yet" icon={<ShieldCheck />}>
          {proposed
            ? `The QA Agent proposed ${proposed.length} case${proposed.length === 1 ? '' : 's'}. They have not been executed yet.`
            : 'Results appear after the QA Agent proposes cases and the Test Runner executes them.'}
        </EmptyState>
      </Panel>
    )
  }

  const total = qa.summary?.total ?? qa.results.length
  const passed = qa.summary?.passed ?? qa.results.filter((r) => r.passed).length
  const failed = qa.summary?.failed ?? total - passed
  const agentCount = qa.results.filter((r) => r.source === 'agent').length

  return (
    <Panel
      title="QA evidence"
      description={`${total} checks executed by the Test Runner against the generated rule: ${total - agentCount} baseline + ${agentCount} from the QA Agent.`}
      actions={
        qa.passed ? (
          <Badge tone="success" icon={<Check aria-hidden />}>
            {passed}/{total} passed
          </Badge>
        ) : (
          <Badge tone="danger" icon={<X aria-hidden />}>
            {failed} failed
          </Badge>
        )
      }
      flush
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Executed QA checks with expected and actual results</caption>
          <thead className="bg-ink-850 text-[11px] text-ink-400">
            <tr>
              <th scope="col" className="py-2 pr-3 pl-5 font-medium">Check</th>
              <th scope="col" className="px-3 py-2 font-medium">{build.specification?.analysis_type === 'ndvi_change' ? 'NDVI earlier → later' : 'Measured losses'}</th>
              <th scope="col" className="px-3 py-2 font-medium">Expected</th>
              <th scope="col" className="px-3 py-2 font-medium">Actual</th>
              <th scope="col" className="py-2 pr-5 pl-3 text-right font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {qa.results.map((result, i) => (
              <ResultRow key={`${result.source}-${i}`} result={result} />
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
