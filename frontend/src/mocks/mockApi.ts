import type { Analysis, AppConfig, Build, BuildCreated, Health } from '../lib/types'
import { ApiError } from '../lib/errors'
import { MOCK_ANALYSES, MOCK_BUILD_IDS, MOCK_BUILDS } from './fixtures'

/**
 * Mock implementation of the API adapter. Only used when VITE_USE_MOCK=true.
 *
 * Builds return their final state immediately: we deliberately do not fake
 * stage-by-stage agent progress with timers.
 *
 * Routing of prompts to fixtures (development convenience):
 * - prompt contains "[mock:fail]"          → failed build with a failing QA case
 * - prompt mentions 0.2 / 0.20             → 0.20 threshold build
 * - anything else                          → 0.10 threshold build
 */

const tick = () => new Promise((resolve) => setTimeout(resolve, 150))

function pickBuildId(prompt: string): string {
  if (prompt.includes('[mock:fail]')) return MOCK_BUILD_IDS.failed
  if (/0?\.20?\b/.test(prompt) && !/0?\.10?\b/.test(prompt)) return MOCK_BUILD_IDS.threshold020
  return MOCK_BUILD_IDS.threshold010
}

function findBuild(id: string): Build {
  const build = MOCK_BUILDS[id]
  if (!build) throw new ApiError('Build not found.', 404)
  return build
}

export const mockApi = {
  async listBuilds(offset: number) {
    const items = Object.values(MOCK_BUILDS).map(b => ({
      id: b.id, status: b.status, app_name: b.specification?.app_name ?? null,
      region: b.specification?.region ?? null, decline_threshold: b.specification?.analysis_type === 'ndvi_change' ? b.specification.decline_threshold : null,
    }))
    return { total: items.length, items: items.slice(offset, offset + 30) }
  },
  async health(): Promise<Health> {
    await tick()
    return { status: 'ok', openai_configured: false, dataset_present: false }
  },

  async createBuild(prompt: string): Promise<BuildCreated> {
    await tick()
    if (!prompt.trim()) throw new ApiError('String should have at least 1 character', 422)
    return { id: pickBuildId(prompt), status: 'pending' }
  },

  async getBuild(id: string): Promise<Build> {
    await tick()
    return findBuild(id)
  },

  async getApp(id: string): Promise<AppConfig> {
    await tick()
    const build = findBuild(id)
    const config = build.artifacts['app_config.json']
    if (build.status !== 'completed' || !config) {
      throw new ApiError('The build has not completed successfully.', 409)
    }
    return config
  },

  async getAnalysis(id: string): Promise<Analysis> {
    await tick()
    const build = findBuild(id)
    if (build.status !== 'completed') {
      throw new ApiError('The build has not completed successfully.', 409)
    }
    const analysis = MOCK_ANALYSES[id]
    if (!analysis) throw new ApiError('The cached satellite dataset is unavailable.', 503)
    return analysis
  },
}
