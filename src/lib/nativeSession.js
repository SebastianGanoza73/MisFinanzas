import { Capacitor, registerPlugin } from '@capacitor/core'
export const nativeAndroid = Capacitor.getPlatform() === 'android'
export const sessionSecurity = registerPlugin('SessionSecurity')
export const secureSessionStorage = {
  async getItem(key) {
    const result = await sessionSecurity.getItem({key})
    if (typeof result.value === 'string') { localStorage.removeItem(key); return result.value }
    const old = localStorage.getItem(key)
    if (old !== null) { await sessionSecurity.setItem({key,value:old}); localStorage.removeItem(key) }
    return old
  },
  async setItem(key,value) { await sessionSecurity.setItem({key,value}); localStorage.removeItem(key) },
  async removeItem(key) { localStorage.removeItem(key); await sessionSecurity.removeItem({key}) }
}
