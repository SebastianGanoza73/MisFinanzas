// Preview-only smoke test. Never pass user messages, IDs, tokens or financial records.
export const GEMINI_DEMO_PROMPT='Responde en español, en una sola frase breve, como un pingüino amistoso llamado PIPO. Usa el saludo característico «¡Choca esa aleta! ¿En qué puedo ayudarte hoy?» con un usuario ficticio sin nombre. No menciones cifras ni datos personales.'
export const isGeminiDemo=text=>/^probar gemini[.!]?$/i.test(String(text).trim())
export function createGeminiDemo({apiKey,preview=false,model='gemini-3.1-flash-lite',fetchImpl=fetch,clock=Date.now}={}){
 let nextAt=0
 return async function demo(){
  if(!preview||!apiKey||!/^gemini-[a-z0-9.-]{1,80}$/.test(model))return 'La prueba de Gemini solo está disponible en Preview con una clave configurada.'
  if(clock()<nextAt)return 'La prueba de Gemini tiene una pausa de un minuto. Inténtalo más tarde.'
  nextAt=clock()+60000
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000)
  try{
   const response=await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts:[{text:GEMINI_DEMO_PROMPT}]}],generationConfig:{maxOutputTokens:160,temperature:0.4}}),redirect:'error',cache:'no-store',signal:ctrl.signal})
   if(!response.ok)return 'Gemini no respondió correctamente (HTTP '+response.status+'). Revisa la clave, el modelo y la cuota en Google AI Studio.'
   const data=await response.json();const text=data?.candidates?.[0]?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join(' ').trim()
   if(!text)return 'Gemini respondió sin texto. Revisa la disponibilidad del modelo.'
   return 'Prueba de Gemini correcta · ejemplo ficticio.\n\n'+text.slice(0,500).replace(/[<>]/g,'')
  }catch{return 'No pude conectar con Gemini. Revisa la conexión y vuelve a intentar.'}finally{clearTimeout(timer)}
 }
}
