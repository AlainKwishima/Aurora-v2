export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api'

// Mock data is opt-in. Set `VITE_USE_MOCK=true` for UI-only work.
export const USE_MOCK = ((import.meta.env.VITE_USE_MOCK as string | undefined) ?? '').toLowerCase() === 'true'

