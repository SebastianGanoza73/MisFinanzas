// Conservative, deterministic conversational routes. Never forward real messages to Gemini.
const normalize=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').trim().replace(/\s+/g,' ').replace(/^pipo\s+/,'').replace(/\s+pipo$/,'')
export function conversationalReply(text){
 const q=normalize(text)
 if(/^(gracias|muchas gracias|mil gracias|gracias por (?:tu |la )?ayuda|te agradezco)$/.test(q))return '¡De nada! Me alegra ayudarte a organizar tus finanzas.'
 if(/^(como estas|como te va|que tal|como andas)$/.test(q))return '¡Todo listo por aquí! Podemos revisar tus finanzas o preparar un registro cuando quieras.'
 if(/^(quien eres|como te llamas|eres una ia|eres gemini)$/.test(q))return 'Soy PIPO, el asistente financiero de Glacio. Uso herramientas de la aplicación para consultar tus registros y ayudarte a organizarlos. Soy una IA, no una persona; la conversación libre con Gemini sigue en pruebas.'
 if(/^(adios|hasta luego|hasta pronto|nos vemos|chao|chau)$/.test(q))return '¡Hasta pronto! Una aletada a la vez.'
 if(/^(sabes nadar|puedes nadar)$/.test(q))return 'Como mascota pingüino, ¡claro que queda bien imaginarlo! En realidad soy un asistente virtual, y mi especialidad son tus finanzas.'
 if(/^(que es (?:un )?presupuesto|para que sirve (?:un )?presupuesto)$/.test(q))return 'Un presupuesto es un límite de gasto que planificas para un periodo. Sirve para priorizar tus necesidades, anticipar pagos y evitar gastar más de lo previsto. No representa el saldo real de tu banco.'
 if(/^(como (?:puedo |empiezo a )?ahorrar|dame consejos para ahorrar|quiero aprender a ahorrar)$/.test(q))return 'Empieza por registrar tus ingresos y gastos, separar lo esencial de lo opcional y definir una meta alcanzable. Si quieres revisar tus registros de Glacio, dime «Analiza mis gastos».'
 return null
}
export function clarificationReply(text){
 const q=normalize(text)
 if(/^(si|claro|dale|ok|okay|de acuerdo|perfecto)$/.test(q))return '¿Qué quieres revisar exactamente? Puedo consultar ingresos, gastos, presupuestos o metas. Si deseas guardar un movimiento, dime su importe y tipo.'
 return 'No identifiqué con certeza lo que necesitas. Puedo consultar tus ingresos, gastos, metas y presupuestos registrados o preparar movimientos para confirmar. Prueba con «¿Cómo van mis finanzas?» o «Gasté 12 soles en comida». La conversación libre con IA sigue en pruebas.'
}
