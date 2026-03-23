import * as React from 'react'

export type AirportIcao = 'HRYR' | 'HRZA' | 'HRYG' | 'HRYH' | 'NYAB'
export type ThemeMode = 'dark' | 'light'

type Preferences = {
  airport: AirportIcao
  setAirport: (airport: AirportIcao) => void
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
}

const PreferencesContext = React.createContext<Preferences | null>(null)

const STORAGE_KEY = 'weatherai.preferences.v1'

function applyThemeClass(theme: ThemeMode) {
  const root = document.documentElement
  root.classList.remove('theme-dark', 'theme-light')
  root.classList.add(theme === 'light' ? 'theme-light' : 'theme-dark')
}

function loadPreferences(): { airport: AirportIcao; theme: ThemeMode } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = (raw ? (JSON.parse(raw) as { airport?: AirportIcao; theme?: ThemeMode }) : {}) ?? {}

    const airport: AirportIcao =
      parsed.airport && ['HRYR', 'HRZA', 'HRYG', 'HRYH', 'NYAB'].includes(parsed.airport) ? parsed.airport : 'HRYR'

    const theme: ThemeMode =
      parsed.theme === 'dark' || parsed.theme === 'light'
        ? parsed.theme
        : window.matchMedia?.('(prefers-color-scheme: light)')?.matches
          ? 'light'
          : 'dark'

    return { airport, theme }
  } catch {
    // ignore
  }
  return { airport: 'HRYR', theme: 'dark' }
}

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [initial] = React.useState(() => loadPreferences())
  const [airport, setAirportState] = React.useState<AirportIcao>(initial.airport)
  const [theme, setThemeState] = React.useState<ThemeMode>(initial.theme)

  React.useEffect(() => {
    applyThemeClass(theme)
  }, [theme])

  const setAirport = React.useCallback((next: AirportIcao) => {
    setAirportState(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ airport: next, theme }))
    } catch {
      // ignore
    }
  }, [theme])

  const setTheme = React.useCallback((next: ThemeMode) => {
    setThemeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ airport, theme: next }))
    } catch {
      // ignore
    }
  }, [airport])

  const value = React.useMemo(() => ({ airport, setAirport, theme, setTheme }), [airport, setAirport, theme, setTheme])
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function useAppPreferences() {
  const ctx = React.useContext(PreferencesContext)
  if (!ctx) throw new Error('useAppPreferences must be used within AppPreferencesProvider')
  return ctx
}
