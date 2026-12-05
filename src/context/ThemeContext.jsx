import { createContext, useContext, useEffect, useState } from 'react'
const ThemeContext = createContext()
const modes = ['light', 'dark', 'system']
function savedTheme() {
  try { const value = localStorage.getItem('themePreference'); return modes.includes(value) ? value : 'system' } catch { return 'system' }
}
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(savedTheme)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
      delete document.documentElement.dataset.glacioPalette
    }
    apply()
    try { localStorage.setItem('themePreference', theme); localStorage.removeItem('glacioPalette') } catch { /* Storage may be blocked. */ }
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  return <ThemeContext.Provider value={{theme, changeTheme: value => { if (modes.includes(value)) setTheme(value) }}}>{children}</ThemeContext.Provider>
}
export function useTheme() { return useContext(ThemeContext) }
