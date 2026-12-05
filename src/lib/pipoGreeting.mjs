// The current Auth display_name is the same source used by Inicio and Ajustes.
// A legacy profiles row must never override a user's latest chosen name.
export function currentDisplayName(user) {
  const metadata=user?.user_metadata
  for(const candidate of [metadata?.display_name,metadata?.full_name]) {
    if(typeof candidate==='string'&&candidate.trim())return candidate.trim().slice(0,60)
  }
  return ''
}

// Local, deterministic greeting; never requires a language model.
export function greetingFor(text, name) {
  const normalized=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').trim().replace(/\s+/g,' ')
  if(!/^(hol+a+( pipo)?( que tal| como estas| como andas| como vas)?( pipo)?|buenos dias( pipo)?|buenas tardes( pipo)?|buenas noches( pipo)?)$/.test(normalized))return null
  const safe=typeof name==='string'?name.trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'-]/gu,'').slice(0,32):''
  return `${safe?`¡Hola, ${safe}!`:'¡Hola!'} ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?`
}
