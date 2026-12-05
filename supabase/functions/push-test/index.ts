import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const MAX_BODY = 2048

const cors = {
  'Access-Control-Allow-Origin': '*',

  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',

  'Access-Control-Allow-Methods':
    'POST, OPTIONS'
}

const respond = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  })

function allowed(endpoint: string) {
  try {
    if (
      typeof endpoint !== 'string' ||
      endpoint.length > 2048 ||
      /[\s\\]/.test(endpoint)
    ) return false

    const u = new URL(endpoint)

    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      !u.hash &&
      (
        [
          'fcm.googleapis.com',
          'updates.push.services.mozilla.com',
          'web.push.apple.com'
        ].includes(u.hostname) ||
        u.hostname.endsWith('.push.apple.com') ||
        u.hostname.endsWith('.notify.windows.com')
      )
    )
  } catch {
    return false
  }
}

async function readBody(req: Request) {

  const length = Number(
    req.headers.get('content-length') || 0
  )

  if (length > MAX_BODY) {
    throw new Error('size')
  }

  if (!req.body) {
    throw new Error('body')
  }

  const reader = req.body.getReader()

  const decoder = new TextDecoder(
    'utf-8',
    { fatal: true }
  )

  let total = 0
  let text = ''
  let expired = false

  const timer = setTimeout(() => {
    expired = true

    void reader.cancel().catch(() => {})
  }, 5000)

  try {
    while (true) {
      const { value, done } = await reader.read()

      if (expired) {
        throw new Error('timeout')
      }

      if (done) break

      total += value.byteLength

      if (total > MAX_BODY) {
        void reader.cancel().catch(() => {})

        throw new Error('size')
      }

      text += decoder.decode(value, {
        stream: true
      })
    }

    text += decoder.decode()

    return JSON.parse(text)

  } finally {
    clearTimeout(timer)
    reader.releaseLock()
  }
}

async function sendPush(subscription: any) {

  if (!allowed(subscription.endpoint)) {
    throw new Error('Endpoint rejected')
  }

  const details = webpush.generateRequestDetails(
    {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth
      }
    },
    JSON.stringify({
      type: 'test'
    }),
    {
      TTL: 60
    }
  )

  const headers = new Headers(details.headers)

  headers.delete('content-length')

  const result = await fetch(details.endpoint, {
    method: 'POST',
    headers,
    body: new Uint8Array(details.body),
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  })

  const status = result.status

  void result.body?.cancel().catch(() => {})

  return status
}

Deno.serve(async req => {

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: cors
    })
  }

  if (req.method !== 'POST') {
    return respond({
      error: 'Método no permitido'
    }, 405)
  }

  if (!/^application\/json(?:;|$)/i.test(
    req.headers.get('content-type') || ''
  )) {
    return respond({
      error: 'Solicitud no compatible'
    }, 415)
  }

  const token = req.headers
    .get('Authorization')
    ?.match(
      /^Bearer ([A-Za-z0-9._-]{1,8192})$/i
    )?.[1]

  if (!token) {
    return respond({
      error: 'Inicia sesión'
    }, 401)
  }

  let body: any

  try {
    body = await readBody(req)

  } catch (error) {

    const reason = (error as Error).message

    if (reason === 'size') {
      return respond({
        error: 'Solicitud demasiado grande'
      }, 413)
    }

    if (reason === 'timeout') {
      return respond({
        error: 'Tiempo de solicitud agotado'
      }, 408)
    }

    return respond({
      error: 'Solicitud inválida'
    }, 400)
  }

  const id = body?.id

  if (
    typeof id !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return respond({
      error: 'Dispositivo inválido'
    }, 400)
  }

  try {

    const db = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    )

    const {
      data: { user },
      error
    } = await db.auth.getUser(token)

    if (error || !user) {
      return respond({
        error: 'Sesión inválida'
      }, 401)
    }

    const {
      data: subscription,
      error: readError
    } = await db
      .from('push_subscriptions')
      .select('id,endpoint,p256dh,auth')
      .eq('user_id', user.id)
      .eq('id', id)
      .maybeSingle()

    if (readError) {
      return respond({
        error: 'No se pudo verificar el dispositivo'
      }, 503)
    }

    if (
      !subscription ||
      !allowed(subscription.endpoint)
    ) {
      return respond({
        error: 'Dispositivo no compatible o no registrado'
      }, 400)
    }

    webpush.setVapidDetails(
      Deno.env.get('VAPID_SUBJECT')!,
      Deno.env.get('VAPID_PUBLIC_KEY')!,
      Deno.env.get('VAPID_PRIVATE_KEY')!
    )

    // Conservar el límite persistente existente.

    const { error: limit } = await db
      .from('notification_logs')
      .insert({
        user_id: user.id,

        minute_bucket:
          Math.floor(Date.now() / 60000)
      })

    if (limit) {
      return respond({
        error: limit.code === '23505'
          ? 'Espera al siguiente minuto para otra prueba'
          : 'No se pudo registrar la prueba'
      }, limit.code === '23505' ? 429 : 503)
    }

    // Verificar que la suscripción no haya cambiado.

    const current = await db
      .from('push_subscriptions')
      .select('id')
      .eq('id', subscription.id)
      .eq('user_id', user.id)
      .eq('endpoint', subscription.endpoint)
      .eq('p256dh', subscription.p256dh)
      .eq('auth', subscription.auth)
      .maybeSingle()

    if (current.error) {
      return respond({
        error: 'No se pudo verificar la suscripción'
      }, 503)
    }

    if (!current.data) {
      return respond({
        error: 'La suscripción cambió. Actualiza Glacio.'
      }, 409)
    }

    let status: number

    try {
      status = await sendPush(subscription)

    } catch {
      return respond({
        error: 'No se confirmó el envío de la notificación'
      }, 502)
    }

    if (
      status === 404 ||
      status === 410
    ) {

      const deleted = await db
        .from('push_subscriptions')
        .delete()
        .eq('id', subscription.id)
        .eq('user_id', user.id)
        .eq('endpoint', subscription.endpoint)
        .eq('p256dh', subscription.p256dh)
        .eq('auth', subscription.auth)
        .select('id')

      if (
        deleted.error ||
        deleted.data?.length !== 1
      ) {
        return respond({
          error: 'No se pudo actualizar la suscripción'
        }, 503)
      }

      return respond({
        error: 'Suscripción vencida. Desactiva y vuelve a activar.'
      }, 410)
    }

    if (status < 200 || status >= 300) {
      return respond({
        error: 'El proveedor rechazó el envío'
      }, 502)
    }

    return respond({
      ok: true
    })

  } catch {
    console.error('push-test internal error')

    return respond({
      error: 'No se pudo enviar la prueba'
    }, 500)
  }
})