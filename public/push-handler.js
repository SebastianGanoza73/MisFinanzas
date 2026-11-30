const mfPaths = new Set(['/','/recordatorios','/recordatorios?tab=aprobaciones','/presupuestos','/metas-ahorro','/mi-dinero'])
self.addEventListener('push', event => {
  let p; try { p = event.data?.json() } catch { p = null }
  const isEvent = p?.type === 'event'
  const path = isEvent && mfPaths.has(p.path) ? p.path : '/recordatorios'
  event.waitUntil(self.registration.showNotification(isEvent ? String(p.title || 'MisFinanzas').slice(0,100) : 'MisFinanzas', {
    body: isEvent ? String(p.body || 'Tienes un aviso nuevo.').slice(0,200) : '¡Todo listo! Las notificaciones de prueba funcionan.',
    icon: '/icon-192.png', tag: isEvent ? String(p.tag || 'mf-event').slice(0,100) : 'mf-test', data: {path}
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const path=mfPaths.has(event.notification.data?.path)?event.notification.data.path:'/recordatorios'
  event.waitUntil(self.clients.openWindow(new URL(path,self.location.origin).href))
})
