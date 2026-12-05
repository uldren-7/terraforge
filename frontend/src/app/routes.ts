/** Route paths. Use `routes.terraWatch(id)` instead of building URLs by hand. */
export const routes = {
  factory: '/',
  terraWatch: (buildId: string) => `/app/${encodeURIComponent(buildId)}`,
} as const
