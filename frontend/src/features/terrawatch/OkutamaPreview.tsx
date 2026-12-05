import { useState } from 'react'
import { Archive, ChevronDown, ImageOff, TriangleAlert } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/format'
import statistics from '../../data/okutama-statistics.json'

/**
 * Real Sentinel-2 archive preview from the satellite-data teammate (Okutama
 * forest). It is NOT this build's analysis: different region, land cover and
 * dates, and none of its numbers feed TerraWatch's alerts. Kept collapsed and
 * visually separate on purpose.
 */
const IMAGES = [
  { file: 'before_rgb.png', label: 'True colour · before', date: statistics.before_date },
  { file: 'after_rgb.png', label: 'True colour · after', date: statistics.after_date },
  { file: 'before_ndvi.png', label: 'NDVI · before', date: statistics.before_date },
  { file: 'after_ndvi.png', label: 'NDVI · after', date: statistics.after_date },
  { file: 'ndvi_change.png', label: 'NDVI change', date: `${statistics.before_date} → ${statistics.after_date}` },
] as const

function PreviewImage({ file, label, date }: (typeof IMAGES)[number]) {
  const [failed, setFailed] = useState(false)
  return (
    <figure className="overflow-hidden rounded-md border border-line bg-ink-950">
      {failed ? (
        <div className="flex aspect-square items-center justify-center gap-2 text-xs text-ink-400">
          <ImageOff className="size-4" aria-hidden /> Image unavailable
        </div>
      ) : (
        <img
          src={`/okutama/${file}`}
          alt={`Okutama archive: ${label}, ${date}`}
          onError={() => setFailed(true)}
          loading="lazy"
          className="aspect-square w-full object-cover"
        />
      )}
      <figcaption className="border-t border-line px-2.5 py-1.5">
        <span className="block text-[11px] font-medium text-ink-200">{label}</span>
        <span className="block font-mono text-[10px] text-ink-500">{date}</span>
      </figcaption>
    </figure>
  )
}

export function OkutamaPreview() {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <section
      aria-labelledby="okutama-heading"
      className="rounded-panel border border-dashed border-line-strong bg-ink-950/60"
    >
      <h2 id="okutama-heading">
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls="okutama-content"
          className="flex w-full items-center gap-3 px-5 py-3.5 text-left"
        >
          <Archive className="size-4 shrink-0 text-ink-400" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink-100">
              Reference archive · {statistics.location}
            </span>
            <span className="block text-xs font-normal text-ink-400">
              Separate Sentinel-2 processing sample from the satellite pipeline. Not part of this build's analysis.
            </span>
          </span>
          <ChevronDown className={cn('size-4 shrink-0 text-ink-400 transition-transform', isOpen && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      {isOpen && (
        <div id="okutama-content" className="space-y-4 border-t border-line px-5 py-4">
          <p className="flex gap-2 rounded-md border border-warning-400/30 bg-warning-900/60 px-3 py-2.5 text-xs leading-5 text-warning-400">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              Different region, land cover and dates from this build. It does not affect any inspection alert above.{' '}
              {statistics.important_limitation}
            </span>
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {IMAGES.map((image) => (
              <PreviewImage key={image.file} {...image} />
            ))}
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-ink-500">Source</dt>
              <dd className="text-ink-200">{statistics.data_source}</dd>
            </div>
            <div>
              <dt className="text-ink-500">Tile</dt>
              <dd className="font-mono text-ink-200">{statistics.tile}</dd>
            </div>
            <div>
              <dt className="text-ink-500">Acquisitions</dt>
              <dd className="text-ink-200">
                {formatDate(statistics.before_date)} → {formatDate(statistics.after_date)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-500">Masking</dt>
              <dd className="text-ink-200">{statistics.masking_method}</dd>
            </div>
          </dl>
          <p className="text-[11px] text-ink-500">Contains modified Copernicus Sentinel data (2026).</p>
        </div>
      )}
    </section>
  )
}
