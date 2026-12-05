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
    label: 'Shoreline operations',
    liveOnly: true,
    prompt: 'Build Chennai Shoreline Monitor for a reservoir operations team at Chembarambakkam Lake, India, pin 13.015034, 80.078593. Monitor surface water loss in one-hectare shoreline sectors. Flag losses of at least 0.08 hectares. Show up to 5 priority checks, let me change dates and save follow-up decisions. Start as of February 28, 2026.',
  },
  {
    label: 'Seasonal field visits',
    liveOnly: true,
    prompt: 'Build Tirur Seasonal Visits for agricultural extension officers in Tirur, India, pin 13.1087, 79.9594. Compare recent NDVI against the same season in two previous years. Prioritize at most five sectors with a repeated decline of at least 0.10. Save our field decisions and allow later observation runs. Start as of February 28, 2026.',
  },
  {
    label: 'Kyoto field site',
    liveOnly: true,
    prompt: 'Build Kyoto Field Watch for the field site near Kyoto, Japan at pin 34.895, 135.704. Compare September and November 2026 Sentinel-2 imagery. Show a change map, image comparison, inspection alerts for NDVI declines of at least 0.15, and regional weather.',
  },
]
