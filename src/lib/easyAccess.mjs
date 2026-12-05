export const validPin=pin=>typeof pin==='string'&&/^\d{6}$/.test(pin)
export function weakPin(pin){
 if(!validPin(pin)||/^(\d)\1{5}$/.test(pin)||/^(\d{2})\1{2}$/.test(pin))return true
 const values=[...pin].map(Number)
 return values.slice(1).every((v,i)=>v===(values[i]+1)%10)||values.slice(1).every((v,i)=>v===(values[i]+9)%10)
}
export function initialAccess({configured,bio,skipped}){return configured||bio?'unlock':skipped?'none':'setup'}
export const pinError=result=>result?.retrySeconds>0?`Demasiados intentos. Vuelve a intentar en ${result.retrySeconds} s.`:'PIN incorrecto. Inténtalo de nuevo.'
export const bioKey=id=>`mf-bio-v214:${id}`
export const skipKey=id=>`glacio:pin-offer:v1:${id}`

export const lockDelayKey=id=>`glacio:lock-delay:v1:${id}`
export const LOCK_DELAYS=[0,60,300]
export const SCAN_GRACE_MS=120000
export function normalizeLockDelay(value){const n=Number(value);return LOCK_DELAYS.includes(n)?n:0}
export function mayResume({elapsed,delay,scan,screenUnchanged,interactive}){
 if(!screenUnchanged||!interactive||!Number.isFinite(elapsed)||elapsed<0)return false
 return (scan&&elapsed<SCAN_GRACE_MS)||(normalizeLockDelay(delay)>0&&elapsed<normalizeLockDelay(delay)*1000)
}
export const formatCooldown=seconds=>`${String(Math.floor(Math.max(0,seconds)/60)).padStart(2,'0')}:${String(Math.max(0,seconds)%60).padStart(2,'0')}`
