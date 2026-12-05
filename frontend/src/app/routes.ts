/** Route paths. Use `routes.terraWatch(id)` instead of building URLs by hand. */
export const routes = {
  factory: '/',
  /** The factory with a specific build selected (`/?build=<id>`). */
  factoryBuild: (buildId: string) => `/?build=${encodeURIComponent(buildId)}`,
  terraWatch: (buildId: string) => `/app/${encodeURIComponent(buildId)}`,
} as const
