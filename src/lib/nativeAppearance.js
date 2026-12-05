import { Capacitor, registerPlugin } from '@capacitor/core'

if (Capacitor.getPlatform() === 'android') {
  const appearance = registerPlugin('NativeAppearance')
  let last = '', frame = 0
  const update = () => {
    frame = 0
    const dark = !!document.querySelector('html.dark, body.dark, #root.dark, #root .dark')
    const hero = !!document.querySelector('.mf-standard-main .mf-premium-heading') && !document.querySelector('dialog[open], .mf-bank-page')
    const key = `${dark}:${hero}`
    if (key === last) return
    last = key
    appearance.update({ dark, hero }).catch(() => { last = '' })
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
  const start = () => {
    new MutationObserver(schedule).observe(document.documentElement, {subtree:true, childList:true, attributes:true, attributeFilter:['class','open']})
    window.addEventListener('hashchange', schedule)
    document.addEventListener('visibilitychange', schedule)
    schedule()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true})
  else start()
}
