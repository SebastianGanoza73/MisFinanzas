import { Capacitor, registerPlugin } from '@capacitor/core'
import { supabase } from './supabase'
export const bankNative = registerPlugin('BankDiagnostic')
const android = Capacitor.getPlatform() === 'android'
let running = false, owner = null, authReady = false, revision = 0
let authWork = Promise.resolve()
export let bankSyncMessage = ''
if (android) {
  supabase.auth.onAuthStateChange((_event, session) => {
    const next = session?.user?.id ?? null
    if (authReady && next === owner) return
    owner = next; authReady = true; revision++
    authWork = authWork.catch(() => {}).then(() => bankNative.reconcile({ owner: next })).catch(() => { bankSyncMessage = 'No se pudo revisar la cuenta local' })
  })
  const tick = () => { if (!document.hidden) void syncBank() }
  setInterval(tick, 10000)
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('online', tick)
}
export async function syncBank() {
  if (!android || !authReady || !owner || running || document.hidden) return
  running = true
  const current = owner, rev = revision
  try {
    await authWork
    const { data: { session } } = await supabase.auth.getSession()
    if (!session || session.user.id !== current || rev !== revision) return
    const { events } = await bankNative.list({ owner: current })
    for (const event of events || []) {
      if (rev !== revision || document.hidden) break
      const { data: { session: latest } } = await supabase.auth.getSession()
      if (latest?.user?.id !== current || rev !== revision) break
      // Explicit token: a concurrent account switch cannot reassign an event to the new user.
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/registrar_movimiento_detectado`, {
        method: 'POST', headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${latest.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_evento: event.id, p_monto: Number(event.amount), p_fecha: event.date })
      })
      if (!response.ok) throw new Error('RPC')
      const id = await response.json()
      if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Respuesta inválida')
      await bankNative.ack({ owner: current, id: event.id })
      bankSyncMessage = 'Ingreso enviado a Avisos para aprobación'
    }
  } catch { bankSyncMessage = 'Sincronización pendiente; se reintentará con la app abierta' }
  finally { running = false }
}
