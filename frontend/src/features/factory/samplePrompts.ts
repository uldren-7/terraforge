export interface SamplePrompt {
  liveOnly?: boolean
  label: string
  prompt: string
}

/**
 * Canonical demo requests. Each one is self-contained: the Requirements Agent
 * does not see earlier builds, so the revision repeats the region and
 * features rather than saying "keep the same area". New locations use live satellite acquisition.
 */
export const SAMPLE_PROMPTS: readonly SamplePrompt[] = [
  {
    label: 'Initial request · 0.10',
    prompt:
      'Build TerraWatch for our agricultural field team in Ganmaru. Compare the two available Sentinel-2 observations, flag monitoring zones whose average NDVI declined by at least 0.10, and include imagery comparison, a change map and inspection alerts.',
  },
  {
    label: 'Revision · 0.20',
    prompt:
      'Build TerraWatch for our agricultural field team in Ganmaru. Compare the same two Sentinel-2 observations, but flag only monitoring zones whose average NDVI declined by at least 0.20. Include imagery comparison, a change map and inspection alerts.',
  },
  {
    label: 'Kyoto field site',
    liveOnly: true,
    prompt: 'Build Kyoto Field Watch for the field site near Kyoto, Japan at pin 34.895, 135.704. Compare September and November 2026 Sentinel-2 imagery. Show a change map, image comparison, inspection alerts for NDVI declines of at least 0.15, and regional weather.',
  },
]
