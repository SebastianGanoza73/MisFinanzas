// Scoped to RadarPage: unregister on exit, leave other screens untouched.
export function bindRadarBack(target, goHome) {
  const handle = event => {
    if (!event.cancelable) return
    event.preventDefault()
    goHome()
  }
  target.addEventListener('glacio:android-back', handle)
  return () => target.removeEventListener('glacio:android-back', handle)
}
