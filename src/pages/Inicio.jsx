import CategoryBreakdown from '../components/CategoryBreakdown'
import PipoProactive from '../components/PipoProactive'
import ModalOverlayPortal from '../components/ModalOverlayPortal'
import PremiumHeading from '../components/PremiumHeading'
import PresupuestoMensual from '../components/PresupuestoMensual'
import { useAuth } from '../context/AuthContext'
import { currentDisplayName } from '../lib/pipoGreeting.mjs'
import { supabase } from '../lib/supabase'
import BorderBeam from '../components/BorderBeam'
import { estiloCategoria } from '../components/fluentCategorias'
import { fechaLocal, fechaObj, sumarDias, distancia } from '../lib/recordatorios'
import { rangoRapido, filtrar, suma } from '../lib/dinero'
import './mi-dinero.css'
import './inicio-premium.css'
import { ArrowDownLeft, ArrowUpRight, List, ChartColumn, Download, CalendarDays, Wallet, Target, Utensils, Car, ShoppingBag, Home, HeartPulse, GraduationCap, Briefcase, Sparkles, ArrowRight, Receipt, TrendingUp, ChevronDown, PieChart, SlidersHorizontal, ChevronLeft, ChevronRight, Search, X, RefreshCw } from 'lucide-react'
import { useState, useMemo, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMetas } from '../hooks/useMetas'
import { useMovimientos } from '../hooks/useMovimientos'
import MovimientoModal from '../components/MovimientoModal'
import MovimientoAcciones from '../components/MovimientoAcciones'
import ConfirmModal from '../components/ConfirmModal'
import { isPullRefresh } from '../lib/financeRefresh.mjs'
import { formatFecha, formatMoney } from '../lib/formatters'

function HomeFold({title,Icon,summary,children,tone="budget"}){return <details className="group min-w-0 rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900"><summary className="flex cursor-pointer list-none items-center gap-3 p-4 focus-visible:outline-2 [&::-webkit-details-marker]:hidden"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone==="goal"?"gl-brand-icon":tone==="analysis"?"gl-analysis-icon":"gl-brand-icon"}`}><Icon size={18}/></span><span className="min-w-0 flex-1 text-sm font-semibold">{title}</span><span className="text-right text-xs text-gray-500 dark:text-gray-400">{summary}</span><ChevronDown size={15} className="shrink-0 text-gray-500 group-open:rotate-180"/></summary><div className="space-y-3 border-t border-gray-100 p-4 dark:border-gray-800">{children}</div></details>}
function Emoji({cat={}}){const {key,item,color}=estiloCategoria(cat||{});const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[key]);return <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{backgroundColor:color+'20'}}>{failed?<span>{item.emoji}</span>:<img src={`/fluent-emoji/${key}.png`} alt="" className="size-6 object-contain" onError={()=>setFailed(true)}/>}</span>}
function Dialog({title,onClose,children}){useEffect(()=>{const cb=e=>{if(e.key==='Escape')onClose()};document.addEventListener('keydown',cb);return()=>document.removeEventListener('keydown',cb)},[onClose]);return <ModalOverlayPortal onBack={onClose} confirmBack><div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section role="dialog" aria-modal="true" aria-label={title} className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl dark:bg-gray-900 sm:rounded-3xl"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button aria-label="Cerrar" onClick={onClose} className="rounded-full bg-gray-100 p-2 dark:bg-gray-800"><X size={18}/></button></div>{children}</section></div></ModalOverlayPortal>}

export default function Inicio() {
  const navigate=useNavigate()
  const [pipoDraft,setPipoDraft]=useState('')
  const openPipo=(draft='')=>navigate('/pipo',{state:{pipoDraft:draft.trim().slice(0,2000),pipoAutoSend:!!draft.trim()}})
  const { movimientos, loading, error, addMovimiento, updateMovimiento, deleteMovimiento, refetch, refreshing } = useMovimientos()
  const { metas, loading: loadingMetas } = useMetas()
  const {user}=useAuth(), uid=user?.id
  const nombre=currentDisplayName(user).split(/\s+/)[0]
  const today=fechaLocal(new Date())
  const [range,setRange]=useState(()=>rangoRapido('Este mes')), [label,setLabel]=useState('Este mes'), [menu,setMenu]=useState(''), [modal,setModal]=useState(''), [active,setActive]=useState('gastos')
  const [catalog,setCatalog]=useState({cats:[],accounts:[]}),[dataError,setDataError]=useState(''),[catalogLoading,setCatalogLoading]=useState(true)
  const [cats,setCats]=useState([]),[accounts,setAccounts]=useState([]),[draftCats,setDraftCats]=useState([]),[draftAccounts,setDraftAccounts]=useState([]),[search,setSearch]=useState(''),[calendar,setCalendar]=useState(today.slice(0,7)),[start,setStart]=useState(null)
  const [filtro,setFiltro]=useState('todos')
  const [radarRevision,setRadarRevision]=useState(0)
  const pull=useRef(null)
  const refreshHome=()=>{if(refreshing)return;void refetch();setRadarRevision(x=>x+1)}
  function startPull(e){pull.current=null;if(e.touches.length!==1||window.scrollY>2||document.querySelector('dialog[open]')||e.target.closest('button,input,select,textarea,[role=dialog]'))return;for(let el=e.target;el;el=el.parentElement){if(el.scrollTop>2)return}const t=e.touches[0];pull.current={x:t.clientX,y:t.clientY}}
  function endPull(e){const t=e.changedTouches[0],start=pull.current;pull.current=null;if(t&&window.scrollY<=2&&isPullRefresh(start,{x:t.clientX,y:t.clientY}))refreshHome()}

  const [budgetSummary,setBudgetSummary]=useState(null)
  useEffect(()=>{let live=true;setCatalogLoading(true);setCatalog({cats:[],accounts:[]});setDataError('');if(!uid){setCatalogLoading(false);return}Promise.all(['categorias','cuentas'].map(t=>supabase.from(t).select('*').eq('user_id',uid))).then(rs=>{if(!live)return;setCatalog({cats:rs[0].data||[],accounts:rs[1].data||[]});setDataError(rs.filter(r=>r.error).map(r=>r.error.message).join(' · '));setCatalogLoading(false)}).catch(e=>{if(live){setDataError(e.message);setCatalogLoading(false)}});return()=>{live=false}},[uid])
  useEffect(()=>{if(!menu)return;const close=e=>{if(e.key==='Escape'){setMenu('');setStart(null)}};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[menu])
  const periodo=range[1].slice(0,7), filters=cats.length+accounts.length
  const filtered=useMemo(()=>filtrar(movimientos,range,cats,accounts,catalog.cats),[movimientos,range,cats,accounts,catalog.cats])
  const recientes=useMemo(()=>filtered.filter(m=>filtro==='todos'||m.tipo===filtro).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))||String(b.created_at||'').localeCompare(String(a.created_at||''))),[filtered,filtro])
  const catMap=new Map(catalog.cats.map(c=>[c.id,c]))
  const monthly=suma(movimientos.filter(m=>m.tipo==='egreso'&&m.fecha?.slice(0,7)===periodo))
  const toggle=(setter,id)=>setter(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])
  const [modalTipo, setModalTipo] = useState(null)
  const [seleccionado, setSeleccionado] = useState(null)
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)

  const ingresosMes=suma(filtered.filter(m=>m.tipo==='ingreso')), egresosMes=suma(filtered.filter(m=>m.tipo==='egreso'))
  const days=distancia(range[1],range[0])+1, prior=[sumarDias(range[0],-days),sumarDias(range[0],-1)]
  const prev=filtrar(movimientos,prior,cats,accounts,catalog.cats), prevGastos=suma(prev.filter(m=>m.tipo==='egreso')), prevIngresos=suma(prev.filter(m=>m.tipo==='ingreso'))
  const confirmarBorrado = async () => {
    await deleteMovimiento(borrando.id)
    setBorrando(null)
  }

  const panel = 'min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900'
  const linkStyle = 'inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300'
  const categoryGroups = useMemo(()=>{const groups=new Map();const catalogMap=new Map(catalog.cats.map(c=>[c.id,c]));for(const m of filtered){if(m.tipo!=='egreso')continue;const id=m.categoria_id||'sin';const cat=catalogMap.get(id)||m.categorias||{nombre:'Sin categoría'};const g=groups.get(id)||{id,cat,nombre:cat.nombre,color:estiloCategoria(cat).color,monto:0,count:0};g.monto+=Number(m.monto||0);g.count++;groups.set(id,g)}return [...groups.values()].sort((a,b)=>b.monto-a.monto)},[filtered,catalog.cats])
 const choose=p=>{setRange(rangoRapido(p,today));setLabel(p);setStart(null);setMenu('')};const [cy,cm]=calendar.split('-').map(Number);const changeMonth=n=>setCalendar(fechaLocal(new Date(cy,cm-1+n,1)).slice(0,7));function selectDay(s){if(!start){setStart(s);return}const next=[start,s].sort();if(distancia(next[1],next[0])>365){setStart(s);return;}setRange(next);setLabel('Personalizado');setStart(null);setMenu('')}
  const openFilters=()=>{setDraftCats(cats);setDraftAccounts(accounts);setSearch('');setMenu('');setModal('filters')}
  const pill='flex items-center justify-center gap-2 rounded-full bg-[#e4f3ec] px-3 py-2 text-xs font-medium text-[#123c30] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2'
  const muted='text-xs text-gray-500 dark:text-gray-400'
  const short=v=>fechaObj(v).toLocaleDateString('es-PE',{day:'2-digit',month:'2-digit'})
  return (
    <div className="space-y-5" onTouchStart={startPull} onTouchEnd={endPull} onTouchCancel={()=>{pull.current=null}}> 
      <section className="mf-money-hero mf-inicio-hero rounded-[24px] text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PremiumHeading home>{nombre?`¡Hola, ${nombre}!`:'¡Hola!'}</PremiumHeading>
          <div className="relative flex flex-wrap items-center gap-2">
            <button type="button" className={pill} aria-expanded={menu==='period'} onClick={()=>{setMenu(menu==='period'?'':'period');setStart(null);setCalendar(range[1].slice(0,7))}}><CalendarDays size={15}/>Periodo<ChevronDown size={14}/></button>
            <button type="button" className={pill} onClick={openFilters}><SlidersHorizontal size={15}/>Filtros{filters>0&&<span className="grid size-5 place-items-center rounded-full bg-[#12634D] text-white">{filters}</span>}</button>
            {menu==='period'&&<><button type="button" aria-label="Cerrar calendario" className="fixed inset-0 z-20 cursor-default" onClick={()=>setMenu('')}/><div className="absolute right-0 top-full z-30 mt-2 w-[min(330px,85vw)] rounded-2xl bg-white p-3 text-gray-900 shadow-xl dark:bg-gray-900 dark:text-gray-100"><><div className="grid grid-cols-2 gap-1">{['Hoy','Ayer','Últimos 7 días','Este mes','Mes pasado'].map(p=><button key={p} onClick={()=>choose(p)} className={'rounded-xl p-2 text-xs '+(label===p?'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100':'bg-gray-50 dark:bg-gray-800')}>{p}</button>)}</div><div className="my-3 flex items-center justify-between text-sm font-semibold"><button aria-label="Mes anterior" onClick={()=>changeMonth(-1)}><ChevronLeft size={18}/></button>{fechaObj(calendar+'-01').toLocaleDateString('es-PE',{month:'long',year:'numeric'})}<button aria-label="Mes siguiente" disabled={calendar>=today.slice(0,7)} onClick={()=>changeMonth(1)} className="disabled:opacity-30"><ChevronRight size={18}/></button></div><div className="grid grid-cols-7 gap-1">{['L','M','X','J','V','S','D'].map(d=><span key={d} className="text-center text-xs text-gray-500">{d}</span>)}{Array.from({length:(new Date(cy,cm-1,1).getDay()+6)%7},(_,i)=><span key={'blank'+i}/>)}{Array.from({length:new Date(cy,cm,0).getDate()},(_,i)=>{const s=calendar+'-'+String(i+1).padStart(2,'0');return <button key={s} disabled={s>today} onClick={()=>selectDay(s)} className={'aspect-square rounded-full text-xs disabled:opacity-25 '+(s===start?'bg-[#12634D] text-white':s>=range[0]&&s<=range[1]?'bg-emerald-100 text-emerald-900':'bg-gray-50 dark:bg-gray-800')}>{i+1}</button>})}</div><p className="mt-3 text-center text-xs text-gray-500">{start?'Elige la segunda fecha (máx. 366 días).':'Elige dos fechas para crear un rango.'}</p></></div></>}
          </div>
        </div>
        <div className="mf-inicio-grid">
          {[{id:'gastos',label:'Gastos del periodo',monto:egresosMes,Icon:ArrowUpRight,prev:prevGastos},{id:'ingresos',label:'Ingresos del periodo',monto:ingresosMes,Icon:ArrowDownLeft,prev:prevIngresos},{id:'resultado',label:'Resultado del periodo',monto:ingresosMes-egresosMes,Icon:Wallet}].map(({id,label:titulo,monto,Icon,prev})=>{
            const [whole,decimal]=`S/ ${Number(monto).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`.split('.')
            const delta=prev>0?(monto-prev)/prev*100:null
            return <article key={id} className="mf-hero-card mf-inicio-card relative" data-tone={id==='gastos'?'expense':id==='ingresos'?'income':monto<0?'expense':monto>0?'income':'neutral'} data-selected={active===id}>
              <button type="button" className="absolute inset-0 rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Destacar ${titulo}`} aria-pressed={active===id} onClick={()=>setActive(id)}/>{active===id&&<BorderBeam/>}
              <div className="pointer-events-none relative"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{titulo}</h2><span className="gl-hero-symbol grid size-8 shrink-0 place-items-center rounded-full"><Icon size={17}/></span></div>
              <p className="mt-1 text-xs text-white/80">{short(range[0])} – {short(range[1])} · {label}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><strong className="gl-hero-amount text-[clamp(1.65rem,3vw,2.2rem)] font-bold tracking-tight tabular-nums">{loading||catalogLoading?'…':<>{whole}<span className="opacity-100">.{decimal}</span></>}</strong>{!loading&&!catalogLoading&&delta!==null&&<span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-[#12634D]">{Math.abs(delta)>999?(delta>0?'Más de +999%':'Menos de −999%'):`${delta>0?'+':''}${delta.toFixed(0)}%`} vs. anterior</span>}</div>
              {id==='resultado'&&<p className="mt-1 text-xs text-white/75">No es saldo bancario.</p>}
              </div></article>
          })}
        </div>
      </section>
      {(dataError||error)&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{dataError||error?.message||String(error)}</p>}
      {filters>0&&<div className="flex justify-between text-xs"><span>{filters} filtros activos</span><button onClick={()=>{setCats([]);setAccounts([])}}>Limpiar filtros</button></div>}
      <section className="grid gap-3 sm:grid-cols-2">
        {[{tipo:'ingreso',label:'Nuevo ingreso',detalle:'Registra el dinero que recibes.',Icon:ArrowDownLeft},{tipo:'egreso',label:'Nuevo egreso',detalle:'Registra tus gastos diarios.',Icon:ArrowUpRight}].map(({tipo,label,detalle,Icon}) => (
          <button key={tipo} onClick={()=>setModalTipo(tipo)} className={panel+' flex items-center gap-3 text-left transition hover:border-brand-400 focus-visible:outline-2 focus-visible:outline-brand-500'}>
            <span className={'grid size-10 shrink-0 place-items-center rounded-xl '+(tipo==='ingreso'?'gl-income-icon':'gl-expense-icon')}><Icon size={20}/></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-gray-500 dark:text-gray-400">{detalle}</span></span><ArrowRight size={17} className="shrink-0 text-gray-400"/>
          </button>
        ))}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-5 min-w-0">
          <section className={panel}>
            <div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-bold">Actividad reciente</h2><button type="button" aria-label="Actualizar actividad reciente" title="Actualizar" disabled={refreshing} onClick={refreshHome} className="ml-auto grid size-9 shrink-0 place-items-center rounded-xl border border-gray-200 text-brand-700 dark:border-gray-700 dark:text-brand-300"><RefreshCw size={17} className={refreshing?'animate-spin':''}/></button><Link to="/historial" className={linkStyle}>Ver todos <ArrowRight size={15}/></Link></div>
            <div className="mb-3 flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">{[['todos','Todos'],['ingreso','Ingresos'],['egreso','Gastos']].map(([v,l])=><button key={v} onClick={()=>setFiltro(v)} aria-pressed={filtro===v} className={'rounded-lg px-3 py-1.5 text-xs font-medium '+(filtro===v?'bg-white shadow-sm dark:bg-gray-700':'text-gray-500 dark:text-gray-300')}>{l}</button>)}</div>
            {loading ? <p className="text-sm text-gray-500">Cargando movimientos…</p> : !recientes.length ? <p className="text-sm text-gray-500">No hay movimientos con este filtro.</p> : <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {recientes.slice(0,4).map(m => {return <button key={m.id} onClick={()=>setSeleccionado(m)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800">
                <Emoji cat={catMap.get(m.categoria_id)||m.categorias}/>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{m.comercio || m.categorias?.nombre || 'Sin categoría'}</span><span className="block truncate text-xs text-gray-500 dark:text-gray-400">{m.descripcion || (m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto')}{m.cuentas?.nombre ? ` · ${m.cuentas.nombre}` : ''}</span></span>
                <span className={'shrink-0 text-right text-sm font-bold tabular-nums '+(m.tipo==='ingreso'?'gl-income':'gl-expense')}>{m.tipo==='ingreso'?'+':'−'} {formatMoney(Number(m.monto))}<span className="block text-xs font-normal text-gray-500 dark:text-gray-400">{formatFecha(m.fecha)}</span></span>
              </button>})}
            </div>}
          </section>
          <h2 className="px-1 text-sm font-semibold">Tus finanzas</h2>
          <HomeFold title="Presupuesto mensual" Icon={Wallet} summary={loading||budgetSummary?.periodo!==periodo||budgetSummary.loading?'Cargando…':budgetSummary.error?'No disponible':budgetSummary.monto>0?`${(monthly/budgetSummary.monto*100).toFixed(1)}% utilizado`:'Sin límite definido'}>
            <PresupuestoMensual compacto key={periodo} periodo={periodo} gastos={monthly} loadingGastos={loading} onSummary={setBudgetSummary} onSaved={()=>setRadarRevision(x=>x+1)}/><p className={muted}>Mes completo · independiente de los filtros.</p><Link to="/presupuestos" className={linkStyle}>Ver presupuestos <ArrowRight size={15}/></Link>
          </HomeFold>
          <HomeFold title="Metas de ahorro" Icon={Target} tone="goal" summary={loadingMetas?"Cargando…":`${metas.length} metas`}>
            <div className="mb-4 flex items-center justify-between gap-2"><span className="text-xs text-gray-500">Progreso de tus objetivos</span><Link to="/metas-ahorro" className={linkStyle}>Ver metas <ArrowRight size={15}/></Link></div>
            {loadingMetas || loading ? <p className="text-sm text-gray-500">Cargando metas…</p> : !metas.length ? <><p className="text-sm text-gray-500 dark:text-gray-400">Define tu próximo objetivo de ahorro.</p><Link to="/metas-ahorro" className={linkStyle+' mt-3'}>Crear una meta <ArrowRight size={15}/></Link></> : <div className="space-y-3">{metas.slice(0,3).map(meta=><div key={meta.id} className="space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">{meta.nombre}</span><strong className="text-xs">{formatMoney(Number(meta.monto_actual||0))} / {formatMoney(Number(meta.monto_objetivo))}</strong></div><div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"><div className="h-full rounded-full gl-goal-progress" data-complete={Number(meta.monto_actual||0)>=Number(meta.monto_objetivo)&&Number(meta.monto_objetivo)>0} style={{width:`${Math.max(0,Math.min(100,Number(meta.monto_actual||0)/Math.max(0.01,Number(meta.monto_objetivo)||0)*100))}%`}}/></div></div>)}<p className="text-xs text-gray-500 dark:text-gray-400">Las aportaciones se registran individualmente en Metas.</p></div>}

          </HomeFold>
          <HomeFold title="Análisis de gastos" Icon={PieChart} tone="analysis" summary={loading?"Cargando…":formatMoney(egresosMes)}>
            <div className="flex items-center justify-between gap-2 mb-4"><span className="text-xs text-gray-500">Distribución por categoría</span><Link to="/mi-dinero" className={linkStyle}>Análisis <ArrowRight size={15}/></Link></div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Gastos por categoría · Periodo seleccionado</p>
            {loading?<p className="text-sm text-gray-500">Cargando…</p>:!categoryGroups.length||egresosMes<=0?<p className="text-sm text-gray-500">No hay gastos en este periodo.</p>:<CategoryBreakdown groups={categoryGroups} total={egresosMes} label="Gastos"/>}
          </HomeFold>
        </div>
        <div className="min-w-0 space-y-4 ">
          <section className={panel+' space-y-4'}>
            <div className="flex items-center gap-3"><img src="/glacio/pipo/avatars/pipo-avatar.webp" alt="" className="size-12 object-contain"/><div><h2 className="font-bold">PIPO</h2><p className={muted}>Tu compañero financiero</p></div></div>
            <div className="rounded-xl bg-brand-50 p-3 dark:bg-gray-800"><p className="text-sm font-semibold">¡Choca esa aleta!</p><p className="mt-1 text-xs text-gray-600 dark:text-gray-300">¿Qué quieres hacer con tus finanzas hoy?</p></div>
            <form onSubmit={e=>{e.preventDefault();openPipo(pipoDraft)}} className="mf-pipo-home-input flex items-center gap-2 rounded-full border border-gray-200 p-1.5 dark:border-gray-700"><input aria-label="Pregunta para PIPO" maxLength={2000} value={pipoDraft} onChange={e=>setPipoDraft(e.target.value)} placeholder="Pregúntale a PIPO…" className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none"/><button aria-label="Abrir chat con pregunta" className="grid size-9 shrink-0 place-items-center rounded-full gl-primary"><ArrowRight size={18}/></button></form>
            <div className="flex flex-wrap gap-2">{['Analiza mis gastos','¿Cómo van mis metas?'].map(q=><button key={q} type="button" onClick={()=>openPipo(q)} className="rounded-full border border-gray-200 px-3 py-1.5 text-xs dark:border-gray-700">{q}</button>)}</div>
            <Link to="/pipo" className={linkStyle}>Abrir conversación <ArrowRight size={15}/></Link>
          </section>
          {uid&&<PipoProactive key={uid} uid={uid} revision={radarRevision+":"+movimientos.length+":"+monthly+":"+ingresosMes+":"+egresosMes}/>}
        </div>
      </div>

      {modal==='filters'&&<Dialog title="Filtros" onClose={()=>setModal('')}><div className="flex justify-between"><p className={muted}>Personaliza la información de Inicio.</p><button className="text-xs text-emerald-700 dark:text-emerald-300" onClick={()=>{setDraftCats([]);setDraftAccounts([])}}>Limpiar todo</button></div><h3 className="mt-5 text-sm font-semibold">Categorías</h3><div className="my-2 flex items-center gap-2 rounded-xl border border-gray-200 px-3 dark:border-gray-700"><Search size={15}/><input className="w-full bg-transparent py-2 text-sm outline-none" placeholder="Buscar categoría" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="flex max-h-48 flex-wrap gap-2 overflow-auto">{catalog.cats.filter(c=>c.nombre.toLowerCase().includes(search.toLowerCase())).map(c=><button key={c.id} aria-pressed={draftCats.includes(c.id)} onClick={()=>toggle(setDraftCats,c.id)} className={'rounded-full border px-3 py-2 text-xs '+(draftCats.includes(c.id)?'border-emerald-500 bg-emerald-100 text-emerald-900':'border-gray-200 dark:border-gray-700')}><span className="inline-flex items-center gap-1"><Emoji cat={c}/>{c.nombre}</span></button>)}</div><h3 className="mt-5 text-sm font-semibold">Tarjetas, cuentas y billeteras</h3><div className="mt-2 space-y-2">{[...catalog.accounts,{id:'sin',nombre:'Sin cuenta asignada'}].map(a=><label key={a.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draftAccounts.includes(a.id)} onChange={()=>toggle(setDraftAccounts,a.id)} className="accent-emerald-700"/>{a.nombre}</label>)}</div><button className="mt-5 w-full rounded-full bg-[#12634D] py-3 text-sm font-semibold text-white" onClick={()=>{setCats(draftCats);setAccounts(draftAccounts);setModal('')}}>Aplicar filtros</button></Dialog>}
      {modalTipo && (
        <MovimientoModal
          tipo={modalTipo}
          onClose={() => setModalTipo(null)}
          onSave={addMovimiento}
        />
      )}

      {seleccionado && (
        <MovimientoAcciones
          movimiento={seleccionado}
          onClose={() => setSeleccionado(null)}
          onEdit={() => {
            setEditando(seleccionado)
            setSeleccionado(null)
          }}
          onDelete={() => {
            setBorrando(seleccionado)
            setSeleccionado(null)
          }}
        />
      )}

      {editando && (
        <MovimientoModal
          tipo={editando.tipo}
          movimiento={editando}
          onClose={() => setEditando(null)}
          onSave={(cambios) => updateMovimiento(editando.id, cambios)}
        />
      )}

      {borrando && (
        <ConfirmModal
          title="Eliminar movimiento"
          message={`¿Seguro que quieres eliminar "${borrando.categorias?.nombre ?? 'este movimiento'}" por ${formatMoney(borrando.monto)}?`}
          onConfirm={confirmarBorrado}
          onCancel={() => setBorrando(null)}
        />
      )}
    </div>
  )
}
