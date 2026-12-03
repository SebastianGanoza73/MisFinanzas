import { createContext, useContext, useEffect, useState } from 'react'
const ThemeContext = createContext()
const modes = ['light', 'dark', 'system']
const palettes = ['arctic', 'aurora', 'obsidian']
function stored(key, choices, fallback) {
  try { const value = localStorage.getItem(key); return choices.includes(value) ? value : fallback } catch { return fallback }
}
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => stored('themePreference', modes, 'system'))
  const [palette, setPalette] = useState(() => stored('glacioPalette', palettes, 'arctic'))
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
      document.documentElement.dataset.glacioPalette = palette
    }
    apply()
    try { localStorage.setItem('themePreference', theme); localStorage.setItem('glacioPalette', palette) } catch { /* Storage may be blocked. */ }
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme, palette])
  return <ThemeContext.Provider value={{theme, changeTheme: value => { if (modes.includes(value)) setTheme(value) }, palette, changePalette: value => { if (palettes.includes(value)) setPalette(value) }}}>{children}</ThemeContext.Provider>
}
export function useTheme() { return useContext(ThemeContext) }
