import GlacioSelect,{accountOption} from './GlacioSelect'
import CategorySelect from './CategorySelect'
import {useSessionAccess} from './SessionGate'
import {useVisibleMotion} from '../hooks/useVisibleMotion'
import { useEffect, useRef, useState } from 'react'
import { X,CheckCircle2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { bankNative, syncBank } from '../lib/bankSync'
import { avisosActualizados } from '../hooks/useAvisos'
import './pipo-notification-review.css'
import {readPipoRules,validPipoRule} from '../lib/pipoRules'

function formatReviewDate(value){
  const day=String(value||'').slice(0,10)
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return value||''
  const date=new Date(day+'T12:00:00Z')
  return Number.isNaN(date.getTime())?day:date.toLocaleDateString('es-PE',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
}
export default function PipoNotificationReview() {
  const motionAllowed=useVisibleMotion()
  const { user, loading, necesitaPassword } = useAuth()
  const {locked,canAccess}=useSessionAccess()
  const owner = user?.id
  const [action, setAction] = useState(null)
  const [view, setView] = useState('quick'), [ready, setReady] = useState(false)
  const [row, setRow] = useState(null), [cats, setCats] = useState([]), [accounts, setAccounts] = useState([])
  const [cat, setCat] = useState(''), [account, setAccount] = useState(''), [amount, setAmount] = useState(''), [merchant, setMerchant] = useState('')
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState(''), [retry, setRetry] = useState(0)
  const dialog = useRef(null), processing = useRef(false), activeOwner = useRef(owner)
  const quickAttempts = useRef(new Set())
  activeOwner.current = owner
  useEffect(() => { setAction(null); setRow(null); setCats([]); setAccounts([]); setError(''); setMessage(''); setCat(''); setAccount('') }, [owner])
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || loading || necesitaPassword || !owner || action || locked) return
    let alive = true, reading = false
    async function poll() {
      if (!alive || reading || document.hidden || !canAccess()) return
      reading = true
      try { const next = await bankNative.takePipoAction({owner}); if (activeOwner.current===owner && next?.id) { setRow(null); setError(''); setMessage(''); setCat(''); setAccount(''); setReady(false); setView(next.choice==='reject'?'reject':next.choice==='review'?'edit':'quick'); setAction({...next, owner}) } } catch { /* no financial data logged */ } finally { reading = false }
    }
    const t = setInterval(poll, 1200); document.addEventListener('visibilitychange', poll)
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', poll) }
  }, [owner, loading, necesitaPassword, action, locked, canAccess])
  useEffect(() => {
    if (!action || action.owner !== owner || locked) return
    let alive = true, timer
    const started=Date.now()
    setMessage('Buscando el movimiento en Avisos…'); setError(''); setReady(false)
    async function load() {
      try {
        await syncBank()
        const {data, error} = await supabase.from('movimientos_pendientes').select('id,origen,tipo,monto,comercio,estado,fecha').eq('user_id', owner).eq('clave_origen', 'yape:v2:' + action.id).maybeSingle()
        if (!alive || !canAccess()) return
        if (error) throw error
        if (!data) { if(Date.now()-started>=20000){setMessage('');setError('El movimiento aún no está disponible. Puedes reintentar o abrir Avisos cuando termine la sincronización.');return} setMessage('Sincronizando tu movimiento…'); timer = setTimeout(load, 2500); return }
        setRow(data); setAmount(String(data.monto)); setMerchant(data.comercio); setMessage('')
        if (data.estado !== 'pendiente') return
        const [a,b] = await Promise.all([supabase.from('categorias').select('id,nombre,tipo,activa,parent_id,icono,icono_ui,color').eq('user_id',owner),supabase.from('cuentas').select('id,nombre,activa,moneda,clase_tarjeta,tipo,color').eq('user_id',owner)])
        if (!alive || !canAccess()) return
        if (a.error || b.error) throw a.error || b.error
        setCats(a.data||[]); setAccounts(b.data||[]); setReady(true)
        const rule=readPipoRules(owner)
        if(data.origen==='Yape' && data.tipo==='ingreso' && validPipoRule(rule,a.data||[],b.data||[])) {
          setCat(rule.category); setAccount(rule.account)
          if(action.choice==='accept' && rule.quick===true && !quickAttempts.current.has(action.id)) {
            quickAttempts.current.add(action.id)
            await resolve(true, {row:data, cat:rule.category, account:rule.account, amount:String(data.monto), merchant:data.comercio})
          }
        }
      } catch { if (alive) setError('No se pudo consultar el movimiento. Puedes reintentar o revisarlo desde Avisos.') }
    }
    load(); return () => { alive=false; clearTimeout(timer) }
  }, [action, owner, retry, locked, canAccess])
  useEffect(() => {
    if (!action || action.owner !== owner || !dialog.current || locked) return
    const d=dialog.current, root=document.documentElement, body=document.body, h=root.style.overflow, b=body.style.overflow
    root.style.overflow='hidden'; body.style.overflow='hidden'; if(!d.open)d.showModal()
    return ()=>{if(d.open)d.close();root.style.overflow=h;body.style.overflow=b}
  }, [action, owner, locked])
  async function resolve(accept, values = {row, cat, account, amount, merchant}) {
    const {row, cat, account, amount, merchant} = values
    if (!canAccess() || processing.current || !row || row.estado!=='pendiente' || action?.owner!==owner) return
    if (accept && (!cat || !merchant.trim() || !Number.isFinite(Number(amount)) || Number(amount)<=0)) { setError('Completa categoría, comercio e importe.'); return }
    processing.current=true; setBusy(true); setError('')
    try {
      const {data:{session}}=await supabase.auth.getSession()
      if(!canAccess() || session?.user?.id!==owner || activeOwner.current!==owner) throw Error('session')
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/resolver_pendiente`,{method:'POST',headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({p_id:row.id,p_aceptar:accept,p_categoria:accept?cat:null,p_cuenta:accept?(account||null):null,p_monto:accept?Number(amount):null,p_comercio:accept?merchant.trim():null})})
      if(!response.ok)throw Error('rpc')
      if(activeOwner.current!==owner)return
      setRow({...row,estado:accept?'aceptada':'rechazada'}); setMessage(accept?'Movimiento registrado.':'Movimiento rechazado.'); avisosActualizados(); await bankNative.cancelPipoNotice({owner,id:action.id}).catch(()=>{})
    } catch { if(activeOwner.current===owner)setError('No se pudo confirmar la decisión. Reintenta o consulta Avisos.') }
    finally {processing.current=false;setBusy(false)}
  }
  if(!action || action.owner!==owner || loading || necesitaPassword || locked)return null
  const movementLabel = row?.tipo==='egreso'?'gasto':row?.tipo==='ingreso'?'ingreso':'movimiento'
  const reject=view==='reject', pending=row?.estado==='pendiente'
  const quick=view==='quick', rule=readPipoRules(owner)
  const canQuick=ready && rule.quick===true && row?.origen==='Yape' && row?.tipo==='ingreso' && validPipoRule(rule,cats,accounts)
  const catName=cats.find(c=>c.id===rule.category)?.nombre, accountName=accounts.find(c=>c.id===rule.account)?.nombre
  const options=cats.filter(c=>c.activa&&c.tipo===row?.tipo&&(!c.parent_id||cats.some(p=>p.id===c.parent_id&&p.activa)))
  return <dialog ref={dialog} className="mf-pipo-review" onCancel={e=>{e.preventDefault();if(!busy)setAction(null)}}>
    <div className="mf-pipo-review-inner"><header><div><small>PIPO{row?.origen ? ` · ${row.origen}` : ""}</small><h2>{reject?`Rechazar ${movementLabel}`:quick?(row?.tipo==='ingreso'?'¡Recibiste dinero!':row?.tipo==='egreso'?'Gasto detectado':'Movimiento detectado'):`Revisar ${movementLabel}`}</h2></div><button type="button" className="mf-pipo-review-close" aria-label="Cerrar" disabled={busy} onClick={()=>setAction(null)}><X size={19}/></button></header>
    {row&&<div className={`mf-pipo-review-amount ${row.tipo==='egreso'?'mf-pipo-expense':''}`}>{row.tipo==='egreso'?'−':'+'} S/ {Number(row.monto).toFixed(2)}<small>{formatReviewDate(row.fecha)} · {row.estado==='pendiente'?'Por aprobar':row.estado==='aceptada'?'Aceptado':row.estado==='rechazada'?'Rechazado':row.estado}</small></div>}
    {!row&&!error&&<div className="mf-pipo-review-loading" role="status"><picture><source media="(prefers-reduced-motion: reduce)" srcSet="/glacio/pipo/animations/pipo-thinking-poster.webp"/><img src={motionAllowed?"/glacio/pipo/animations/pipo-thinking.webp":"/glacio/pipo/animations/pipo-thinking-poster.webp"} alt=""/></picture><span>{message||'Buscando tu movimiento…'}</span></div>}{row&&message&&<p role="status" className="mf-pipo-review-result">{row.estado==='aceptada'&&<CheckCircle2 size={21}/>} {message}</p>}{error&&<p role="alert">{error} <button type="button" disabled={busy} onClick={()=>setRetry(n=>n+1)}>Reintentar consulta</button></p>}
    {pending&&ready&&(reject?<><p>¿Descartar este {movementLabel}? No modificará tu saldo.</p><button className="mf-pipo-reject" disabled={busy} onClick={()=>resolve(false)}>Confirmar rechazo</button><button disabled={busy} onClick={()=>setView('quick')}>Regresar a opciones</button></>:quick?<><div className="mf-pipo-quick-details"><div><span>Cuenta</span><strong>{canQuick?accountName:'Por seleccionar'}</strong></div><div><span>Categoría</span><strong>{canQuick?catName:'Por seleccionar'}</strong></div></div><button className="mf-pipo-accept" disabled={busy} onClick={()=>canQuick?resolve(true,{row,cat:rule.category,account:rule.account,amount:String(row.monto),merchant:row.comercio}):setView('edit')}>{busy?'Procesando…':`Aceptar ${movementLabel}`}</button><div className="mf-pipo-review-options"><button disabled={busy} onClick={()=>setView('edit')}>Revisar movimiento</button><button className="mf-pipo-quick-reject" disabled={busy} onClick={()=>setView('reject')}>Rechazar</button></div></>:<>
      {action.choice==='accept'&&<p>Comprueba la categoría y cuenta antes de aceptar. Puedes configurar la aprobación rápida en Automatización.</p>}
      <label>Comercio<input value={merchant} maxLength={120} onChange={e=>setMerchant(e.target.value)}/></label><label>Importe (S/)<input type="number" min="0.01" step="0.01" max="999999999999.99" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <label>Categoría<CategorySelect categories={options} value={cat} onChange={setCat}/></label>
      <label>Cuenta (opcional)<GlacioSelect value={account} onChange={setAccount} label="Cuenta" options={[{value:'',label:'Sin cuenta'},...accounts.filter(c=>c.activa&&c.moneda==='PEN').map(accountOption)]}/></label>
      <button type="button" disabled={busy} onClick={()=>setView('quick')}>Regresar a opciones</button><button className="mf-pipo-accept" disabled={busy||!cat} onClick={()=>resolve(true)}>{busy?'Procesando…':`Aceptar ${movementLabel}`}</button>
    </>)}
    {row&&!pending&&<button disabled={busy} onClick={()=>setAction(null)}>Cerrar</button>}</div>
  </dialog>
}
