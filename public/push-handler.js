self.addEventListener('push', event => {
  // V1 only delivers a generic test, never account details on the lock screen.
  event.waitUntil(self.registration.showNotification('MisFinanzas', {
    body: '¡Todo listo! Las notificaciones de prueba funcionan.', icon: '/icon-192.png', tag: 'mf-test'
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(new URL('/recordatorios', self.location.origin).href))
})
