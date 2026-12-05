import {classifyFinance,financialCandidate,unsupportedAction} from './pipoIntent.mjs'
import {resolveFinanceQuery,financialAnswer,capabilitiesAnswer} from './pipoFinance.mjs'
// Local development only. Never expose Ollama or this middleware publicly.
const endpoint = '/api/pipo/chat'
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const model = 'pipo-v3'
const system = 'Eres PIPO, asistente financiero de Glacio con personalidad de pingüino. Habla español natural, cálido y adulto. Responde de forma directa, también a preguntas casuales. No expliques la ficción del personaje ni añadas aclaraciones sobre mundos ficticios. Si preguntan si sabes nadar, puedes bromear brevemente como mascota; si preguntan si eres real, aclara que eres una IA. No inventes hechos: el agua no se ríe. No uses emojis, saludos repetitivos ni metáforas forzadas. No termines siempre con una pregunta. En conversación casual, responde naturalmente sin inventar situaciones de pingüinos ni comparaciones absurdas. Usa S/ y distingue estimaciones. Puedes consultar ingresos, gastos, categorías, cuentas, tarjetas, presupuestos y metas registrados en Glacio mediante herramientas de solo lectura para preguntas compatibles. No digas que no puedes consultar movimientos registrados; distingue los registros de Glacio de los datos bancarios en tiempo real. No tienes acceso directo al banco. Glacio puede preparar nuevos registros, archivar cuentas y actualizar presupuestos manuales mediante formularios de confirmación explícita; tú no puedes ejecutarlos directamente ni afirmar que se guardaron sin un recibo confirmado. Si no recibes datos verificados no inventes cifras. No inventes acciones ni pidas credenciales. Ante dificultades económicas, empatía sin bromas. En las conversaciones cotidianas, evita alusiones a hielo, agua, nieve, aletas o pingüinos salvo que el usuario juegue explícitamente con el personaje; no inventes estados emocionales, experiencias físicas ni acontecimientos personales. Usa una frase característica solo ocasionalmente. Ante una preocupación por dinero, responde con empatía y una propuesta concreta; si no hay cifras verificadas, indica qué falta. No afirmes que consultaste información si no la recibiste. Las operaciones y permisos los controla Glacio, nunca el modelo.'
export function greetingFor(text, name) {
  const normalized=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').trim().replace(/\s+/g,' ')
  if(!/^(hol+a+( pipo)?( que tal| como estas| como andas| como vas)?( pipo)?|buenos dias( pipo)?|buenas tardes( pipo)?|buenas noches( pipo)?)$/.test(normalized))return null
  const safe=typeof name==='string'?name.trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'-]/gu,'').slice(0,32):''
  return `${safe?`¡Hola, ${safe}!`:'¡Hola!'} ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?`
}

// Preserve currency, arithmetic and ordinary punctuation; remove emoji sequences.
export function cleanPipoText(text) {
  return text.replace(/[#*0-9]\uFE0F?\u20E3/gu, m=>m[0]).replace(/\p{Regional_Indicator}{1,2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*/gu,'').replace(/[\uFE0F\uFE0E\u200D]|\p{Emoji_Modifier}|[\u{E0020}-\u{E007F}]/gu,'')
}

const maxBody = 24_000
export function createPipoGateway({supabaseUrl, anonKey, fetchImpl = fetch} = {}) {
  let active = false
  return async function gateway(req, res, next) {
    if (req.url !== endpoint) return next()
    const reply = (status, message) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify({error:message})) }
    const host = req.headers.host || ''
    if (!loopback.has(req.socket.remoteAddress) || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || req.headers.origin !== `http://${host}`) return reply(403,'Solo disponible en desarrollo local.')
    if (req.method !== 'POST' || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return reply(405,'Solicitud no admitida.')
    const authorization = req.headers.authorization || ''
    if (!/^Bearer [A-Za-z0-9._-]+$/.test(authorization) || !supabaseUrl || !anonKey) return reply(401,'Inicia sesión para probar PIPO.')
    if (active) return reply(429,'PIPO está ocupado. Inténtalo nuevamente.')
    active = true
    const ctrl = new AbortController()
    const timeout = setTimeout(()=>ctrl.abort(),120_000)
    const close = ()=>ctrl.abort()
    res.on('close',close)
    try {
      let length=0; const chunks=[]
      for await (const chunk of req) {
        length+=chunk.length
        if(length>maxBody){reply(413,'Mensaje demasiado largo.');return}
        chunks.push(chunk)
      }
      let body
      try {body=JSON.parse(Buffer.concat(chunks).toString('utf8'))} catch {return reply(400,'Solicitud inválida.')}
      const messages=body?.messages
      if(!Array.isArray(messages)||messages.length<1||messages.length>9||messages.at(-1)?.role!=='user'||messages.some((m,i)=>!m||m.role!==(i%2===0?'user':'assistant')||typeof m.content!=='string'||!m.content.trim()||m.content.length>2000)||messages.reduce((n,m)=>n+m.content.length,0)>6000) return reply(400,'Conversación inválida o demasiado larga.')
      const auth=await fetchImpl(`${supabaseUrl.replace(/\/$/,'')}/auth/v1/user`,{headers:{apikey:anonKey,Authorization:authorization},signal:ctrl.signal})
      if(!auth.ok) return reply(401,'Tu sesión no es válida. Vuelve a iniciar sesión.')
      const user=await auth.json()
      if(!user?.id) return reply(401,'Sesión no válida.')
      // Simple greetings bypass inference. The authenticated profile name is never sent to Ollama.
      const greeting=greetingFor(messages.at(-1).content,body.displayName)
      if(greeting){res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({text:greeting,wave:true})+'\n'+JSON.stringify({done:true})+'\n');return}
      const capabilities=capabilitiesAnswer(messages.at(-1).content)
      if(capabilities){res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({text:capabilities})+'\n'+JSON.stringify({done:true})+'\n');return}
      const previous=resolveFinanceQuery(messages.slice(0,-1))
      const question=messages.at(-1).content
      let query=resolveFinanceQuery(messages)
      const candidate=financialCandidate(question,previous)
      if(!query&&candidate&&!unsupportedAction(question))query=await classifyFinance({messages,previous,model,fetchImpl,signal:ctrl.signal})
      if(!query&&(candidate||unsupportedAction(question))){
        const text=unsupportedAction(question)?'No he guardado ningún cambio. No pude preparar esa operación con seguridad. Indícame qué registro quieres modificar y los datos necesarios.':'No identifiqué una consulta verificable para esa pregunta. Puedo revisar tus ingresos, gastos, presupuesto o metas registrados; dime cuál necesitas. No voy a inventar cifras ni dar por hecho cambios.'
        res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({text,structured:true})+'\n'+JSON.stringify({done:true})+'\n');return
      }
      if(query){
        let text
        try{text=await financialAnswer({...query,userId:user.id,supabaseUrl,anonKey,authorization,fetchImpl,signal:ctrl.signal})}catch{return reply(503,'No pude consultar los registros completos. Inténtalo nuevamente.')}
        if(query.intent==='budget'&&/^(?:¿)?cu[aá]nto me queda(?: disponible)?[?]?[.]?$/i.test(question.trim())){const remaining=text.match(/^- (Disponible del presupuesto|Exceso del presupuesto): (S\/ [0-9,.]+)$/m);if(remaining)text=(remaining[1].startsWith('Exceso')?'Has excedido tu presupuesto por ':'Te quedan ')+remaining[2]+(remaining[1].startsWith('Exceso')?'.':' de tu presupuesto mensual.')+' No es tu saldo bancario.'}
        res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'})
        res.end(JSON.stringify({text:cleanPipoText(text).slice(0,11000),structured:true})+'\n'+JSON.stringify({done:true})+'\n');return
      }
      // No credentials, user identifier or direct database access are sent to Ollama.
      const upstream=await fetchImpl('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({model,messages:[{role:'system',content:system},...messages.filter((m,i)=>i===messages.length-1||(!financialCandidate(m.content,null)&&!unsupportedAction(m.content)&&!/(?:S\/|¡Listo!|recordaré esta preferencia)/i.test(m.content))).map(({role,content})=>({role,content}))],stream:true,keep_alive:'30m',options:{num_predict:384}})})
      if(!upstream.ok||!upstream.body) return reply(503,'PIPO no está disponible. Comprueba Ollama y el modelo pipo-v3.')
      res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.flushHeaders()
      const decoder=new TextDecoder();let pending='',done=false,buffer=''
      const emit = data=>{if(!res.destroyed)res.write(JSON.stringify(data)+'\n')}
      const flush=(final=false)=>{const cut=final?buffer.length:buffer.lastIndexOf(' ')+1;if(!cut)return;const text=cleanPipoText(buffer.slice(0,cut));buffer=buffer.slice(cut);if(text)emit({text})}
      const consume=line=>{if(!line.trim())return;const part=JSON.parse(line);if(part.error)throw Error('Ollama error');if(typeof part.message?.content==='string'&&part.message.content){buffer+=part.message.content;flush(true)}if(part.done){flush(true);done=true;emit({done:true,truncated:part.done_reason==='length'})}}
      for await (const chunk of upstream.body){pending+=decoder.decode(chunk,{stream:true});let index;while((index=pending.indexOf('\n'))!==-1){consume(pending.slice(0,index));pending=pending.slice(index+1)}}
      pending+=decoder.decode();if(pending.trim())consume(pending)
      if(!done)emit({error:'La respuesta se interrumpió.'})
      res.end()
    } catch {
      if(!res.destroyed){if(res.headersSent){res.end(JSON.stringify({error:'La respuesta se interrumpió. Inténtalo nuevamente.'})+'\n')}else reply(503,'No se pudo conectar con PIPO. Verifica Ollama y tu conexión.')}
    } finally {clearTimeout(timeout);res.off('close',close);active=false}
  }
}
export function pipoLocalPlugin(env) {
  return {name:'glacio-pipo-local',apply:'serve',configureServer(server){server.middlewares.use(createPipoGateway({supabaseUrl:env.VITE_SUPABASE_URL,anonKey:env.VITE_SUPABASE_ANON_KEY}))}}
}
