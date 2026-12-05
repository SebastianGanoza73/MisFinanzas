import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
import { timingSafeEqual, createHash } from 'node:crypto'

const CONCURRENCY = 8

const paths = new Set([
  '/',
  '/recordatorios',
  '/recordatorios?tab=aprobaciones',
  '/presupuestos',
  '/metas-ahorro',
  '/mi-dinero'
])

const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  })

function authorized(received: string, secret: string) {
  if (!secret || secret.length < 32 || !received) {
    return false
  }

  const hash = (value: string) =>
    createHash('sha256').update(value).digest()

  return timingSafeEqual(hash(received), hash(secret))
}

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

async function sendPush(
  subscription: any,
  payload: unknown
) {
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
    JSON.stringify(payload),
    {
      TTL: 300
    }
  )

  const headers = new Headers(details.headers)
  headers.delete('content-length')

  const result = await fetch(details.endpoint, {
    method: 'POST',
    headers,
    body: new Uint8Array(details.body),
    redirect: 'error',
    signal: AbortSignal.timeout(8000)
  })

  const status = result.status

  void result.body?.cancel().catch(() => {})

  return status
}

Deno.serve(async req => {

  if (req.method !== 'POST') {
    return response({
      error: 'Método no permitido'
    }, 405)
  }

  const secret = Deno.env.get('PUSH_CRON_SECRET') || ''

  if (!authorized(
    req.headers.get('x-cron-secret') || '',
    secret
  )) {
    return response({
      error: 'No autorizado'
    }, 401)
  }

  try {
    webpush.setVapidDetails(
      Deno.env.get('VAPID_SUBJECT')!,
      Deno.env.get('VAPID_PUBLIC_KEY')!,
      Deno.env.get('VAPID_PRIVATE_KEY')!
    )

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

    const generated = await db.rpc(
      'generar_push_v11'
    )

    if (generated.error) {
      console.error('generar', generated.error.code)

      return response({
        error: 'Error generando eventos'
      }, 500)
    }

    const claimed = await db.rpc(
      'reclamar_push_v11'
    )

    if (claimed.error) {
      console.error('reclamar', claimed.error.code)

      return response({
        error: 'Error reclamando eventos'
      }, 500)
    }

    const groups = new Map<string, any[]>()

    for (const e of claimed.data || []) {
      const approval =
        e.titulo === 'Movimiento por revisar'

      const key = approval
        ? `approval:${e.user_id}:${e.dispositivo}`
        : `event:${e.id}`

      groups.set(
        key,
        [...(groups.get(key) || []), e]
      )
    }

    async function processGroup(group: any[]) {

      const e = group[0]
      const ids = group.map(x => x.id)

      const approval =
        e.titulo === 'Movimiento por revisar'

      let estado = 'fallido'

      try {

        // Confirmar que la suscripción sigue perteneciendo
        // al usuario antes de realizar el envío.

        const current = await db
          .from('push_subscriptions')
          .select('id,endpoint,p256dh,auth')
          .eq('id', e.dispositivo)
          .eq('user_id', e.user_id)
          .maybeSingle()

        if (current.error) {

          estado = 'incierto'

        } else if (
          current.data &&
          allowed(current.data.endpoint) &&
          group.every(x =>
            x.user_id === e.user_id &&
            x.dispositivo === e.dispositivo &&
            x.endpoint === current.data.endpoint &&
            x.p256dh === current.data.p256dh &&
            x.auth === current.data.auth
          )
        ) {

          const subscription = current.data

          const status = await sendPush(
            subscription,
            {
              type: 'event',

              // No exponer datos financieros
              // en la pantalla bloqueada.

              title: 'Tienes un nuevo aviso',

              body:
                'Abre Glacio para consultar los detalles.',

              path: approval
                ? '/recordatorios?tab=aprobaciones'
                : paths.has(e.ruta)
                  ? e.ruta
                  : '/recordatorios',

              tag: approval
                ? 'mf-aprobaciones'
                : 'mf-event-' + e.id
            }
          )

          if (status >= 200 && status < 300) {

            estado = 'enviado'

          } else if (
            status === 404 ||
            status === 410
          ) {

            // No eliminar una suscripción que haya
            // cambiado desde el comienzo del envío.

            const deleted = await db
              .from('push_subscriptions')
              .delete()
              .eq('id', e.dispositivo)
              .eq('user_id', e.user_id)
              .eq('endpoint', subscription.endpoint)
              .eq('p256dh', subscription.p256dh)
              .eq('auth', subscription.auth)
              .select('id')

            if (
              !deleted.error &&
              deleted.data?.length === 1
            ) {
              return group.map(() => 'vencido')
            }

            estado = 'incierto'

          } else if (status >= 500) {

            estado = 'incierto'

          }

          if (estado !== 'enviado') {
            console.warn('push provider status', status)
          }
        }

      } catch {
        // Un error de red no demuestra que el
        // proveedor no haya recibido la solicitud.

        estado = 'incierto'
        console.warn('push delivery uncertain')
      }

      const updated = await db
        .from('push_eventos')
        .update({
          estado,
          procesado_at: new Date().toISOString()
        })
        .in('id', ids)
        .eq('user_id', e.user_id)
        .eq('estado', 'procesando')
        .select('id')

      if (
        updated.error ||
        updated.data?.length !== ids.length
      ) {
        console.error(
          'actualizar',
          updated.error?.code || 'incomplete'
        )

        return group.map(() => 'incierto')
      }

      return group.map(() => estado)
    }

    // Procesamiento por lotes para evitar
    // demasiadas conexiones simultáneas.

    const work = [...groups.values()]
    const results: string[] = []

    for (
      let offset = 0;
      offset < work.length;
      offset += CONCURRENCY
    ) {
      const batch = work.slice(
        offset,
        offset + CONCURRENCY
      )

      const settled = await Promise.allSettled(
        batch.map(processGroup)
      )

      settled.forEach((item, index) => {
        if (item.status === 'fulfilled') {
          results.push(...item.value)
        } else {
          results.push(
            ...batch[index].map(() => 'incierto')
          )
        }
      })
    }

    const sent = results.filter(
      x => x === 'enviado'
    ).length

    return response({
      generados: generated.data,
      procesados: results.length,
      enviados: sent,
      otros: results.length - sent
    })

  } catch {
    console.error('push-auto internal error')

    return response({
      error: 'Error interno'
    }, 500)
  }
})