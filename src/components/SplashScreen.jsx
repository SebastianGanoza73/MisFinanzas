import { useTheme } from '../context/ThemeContext'
import './glacio-brand.css'

export default function SplashScreen() {
  const { theme } = useTheme()
  const mode = theme === 'dark' || theme === 'light' ? theme : 'system'
  const path = (t, poster = false) => `/glacio/splash/glacio-splash-${t}${poster ? '-poster.png' : '.webp'}`
  return (
    <div className="glacio-splash" data-splash-theme={mode} role="status" aria-label="Cargando Glacio">
      <picture>
        {mode === 'system' ? <>
          <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcSet={path('dark', true)} />
          <source media="(prefers-reduced-motion: reduce)" srcSet={path('light', true)} />
          <source media="(prefers-color-scheme: dark)" srcSet={path('dark')} />
        </> : <source media="(prefers-reduced-motion: reduce)" srcSet={path(mode, true)} />}
        <img src={path(mode === 'dark' ? 'dark' : 'light')} alt="" fetchPriority="high" />
      </picture>
    </div>
  )
}
