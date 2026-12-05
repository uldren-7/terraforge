import { useState } from 'react'
import { ImageOff, Satellite } from 'lucide-react'
import { API_BASE_URL } from '../../lib/config'
import { formatDate } from '../../lib/format'
import type { Analysis, Observation } from '../../lib/types'
import { Panel } from '../../ui'

interface DisplayOptions {
  showImages: boolean
  showWeather: boolean
}

function ObservationCard({ observation, label, showImages, showWeather }: DisplayOptions & { observation: Observation; label: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const isMissing = !observation.image_url || failedUrl === observation.image_url

  return (
    <figure className="overflow-hidden rounded-md border border-line bg-ink-950">
      <figcaption className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs">
        <span className="font-medium text-ink-100">{label}</span>
        <time dateTime={observation.acquired_on} className="font-mono text-ink-400">
          {formatDate(observation.acquired_on)}
        </time>
      </figcaption>
      {showImages && (isMissing ? (
        <div role="img" aria-label={`${label} image unavailable`} className="flex aspect-[16/9] flex-col items-center justify-center gap-2 bg-ink-850 px-4 text-center">
          <ImageOff className="size-5 text-ink-500" aria-hidden />
          <span className="text-xs font-medium text-ink-300">Imagery unavailable</span>
          <span className="max-w-full truncate font-mono text-[10px] text-ink-500" title={observation.image_url}>
            {observation.image_url || 'No image URL in the analysis'}
          </span>
        </div>
      ) : (
        <img
          src={observation.image_url.startsWith('/api/') ? API_BASE_URL + observation.image_url : observation.image_url}
          alt={`${label} Sentinel-2 observation, ${formatDate(observation.acquired_on)}`}
          onError={() => setFailedUrl(observation.image_url)}
          className="aspect-[16/9] w-full bg-ink-900 object-contain"
          loading="lazy"
        />
      ))}
      {showImages && <div className="truncate border-t border-line px-3 py-1.5 font-mono text-[10px] text-ink-500" title={observation.product_id}>
        {observation.product_id}
      </div>}
      {showWeather && (
        <div className="space-y-1 border-t border-line px-3 py-2 text-xs text-ink-300">
          <strong>Regional weather estimates</strong>
          {observation.weather ? (
            <>
              <p>Mean air temperature · {observation.weather.mean_temperature_c} °C</p>
              <p>Precipitation · {observation.weather.precipitation_7d_mm} mm over the 7 days ending on this date</p>
              <a className="text-accent-300 underline" href={observation.weather.source_url} target="_blank" rel="noopener noreferrer">Open-Meteo historical data</a>
            </>
          ) : <p>Weather unavailable for this observation.</p>}
        </div>
      )}
    </figure>
  )
}

export function ObservationImages({ analysis, ...options }: DisplayOptions & { analysis: Analysis }) {
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Satellite className="size-4 text-accent-400" aria-hidden /> {options.showImages ? 'Imagery comparison' : 'Weather by observation date'}
        </span>
      }
      description="The two Sentinel-2 observations this build compares, as provided by the analysis."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <ObservationCard {...options} observation={analysis.earlier} label="Before" />
        <ObservationCard {...options} observation={analysis.later} label="After" />
      </div>
    </Panel>
  )
}
