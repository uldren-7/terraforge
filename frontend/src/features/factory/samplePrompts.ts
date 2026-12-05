export interface SamplePrompt {
  label: string
  prompt: string
}

/**
 * Canonical demo requests. Each one is self-contained: the Requirements Agent
 * does not see earlier builds, so the revision repeats the region and
 * features rather than saying "keep the same area". The region must match the
 * backend dataset's `region` or `region_aliases` (currently "Ganmaru").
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
]
