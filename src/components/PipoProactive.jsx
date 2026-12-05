import {useFinancialRefresh} from '../hooks/useFinancialRefresh'
import {GlacioField} from './GlacioSelect'
import './pipo-proactive.css'
import {useEffect,useState,useCallback,useRef} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {radarPreview,radarFilter} from '../lib/radarPreview.mjs'
import {useAuth} from '../context/AuthContext'
import {BellRing,ChartPie,Target,CreditCard,CalendarDays,TrendingUp,ArrowRight,RefreshCw,ChevronDown,ChevronUp,ArrowLeft} from 'lucide-react'
import {supabase} from '../lib/supabase'
import {buildProactive,limaDay,shiftDay} from '../lib/pipoProactive.mjs'
const icons={budget:ChartPie,payment:CreditCard,reminder:CalendarDays,goal:Target,weekly:ChartPie,trend:TrendingUp}
async function allRows(query,order='id'){const rows=[];for(let offset=0;offset<10000;offset+=200){const r=await query().order(order).range(offset,offset+199);if(r.error)throw r.error;rows.push(...r.data);if(r.data.length<200)return rows}throw Error('Demasiados registros para esta consulta')}
async function readInsights(uid,today){const period=today.slice(0,7)+'-01',start=[period,shiftDay(today,-13)].sort()[0];const q=(table,fields='*')=>supabase.from(table).select(fields).eq('user_id',uid);const list=(table,fields)=>allRows(()=>q(table,fields));const one=async query=>{const r=await query;if(r.error)throw r.error;return r.data};const groups=await Promise.allSettled([
 allRows(()=>q('movimientos','id,tipo,monto,fecha,categoria_id').gte('fecha',start).lte('fecha',today)),
 Promise.all([one(q('presupuestos_mensuales','monto').eq('periodo',period).maybeSingle()),one(q('presupuestos_config','dinamico').eq('periodo',period).maybeSingle()),allRows(()=>q('presupuestos_categorias','categoria_id,monto').eq('periodo',period),'categoria_id'),list('categorias','id,nombre,parent_id,activa')]).then(([manual,config,limits,categories])=>({manual,config,limits,categories})),
 Promise.all([list('metas_ahorro','id,nombre,monto_objetivo,archivada'),list('metas_progreso_v2','id,reservado')]).then(([goals,progress])=>{const map=new Map(progress.map(g=>[g.id,g.reservado]));return goals.map(g=>({...g,reservado:map.get(g.id)??null}))}),
 list('cuentas','id,nombre,activa,clase_tarjeta,aviso_pago,dia_pago'),list('recordatorios','id,nombre,activo,completado,vencimiento,aviso_dias')]);const keys=['movements','budget','goals','accounts','reminders'];return {alerts:buildProactive({today,...Object.fromEntries(groups.map((g,i)=>[keys[i],g.status==='fulfilled'?g.value:null]))}),partial:groups.some(g=>g.status==='rejected')}}
function WeeklySummary({ weekly }) {
  return <dl className="gl-radar-weekly" aria-label="Resumen de los últimos siete días">
    <div><dt>Ingresos</dt><dd className="gl-income">{weekly.income}</dd></div>
    <div><dt>Gastos</dt><dd className="gl-expense">{weekly.spent}</dd></div>
    <div className="gl-radar-result"><dt>Resultado</dt><dd className={/^[−-]/.test(weekly.result)?'gl-expense':''}>{weekly.result}</dd></div>
  </dl>
}

export function RadarPage(){
  const {user}=useAuth()
  return <div className="gl-radar-page"><header className="gl-radar-page-header"><div className="gl-radar-page-top"><Link to="/" replace className="gl-radar-back" aria-label="Volver a Inicio"><ArrowLeft size={21} strokeWidth={1.8} aria-hidden="true"/></Link><div><h1>Radar financiero</h1><p>Todos tus avisos, por prioridad.</p></div></div></header>{user?.id&&<PipoProactive key={user.id} uid={user.id} full/>}</div>
}
export default function PipoProactive({uid,revision,full=false}) {
  const [state,setState]=useState({alerts:[],loading:true,partial:false})
  const [expanded,setExpanded]=useState(false)
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width:767px)').matches)
  const [params,setParams]=useSearchParams()
  const filter=params.get('tipo')||'all'
  const [page,setPage]=useState(1)
  useEffect(()=>{const media=window.matchMedia('(max-width:767px)');const change=()=>setMobile(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[])
  useEffect(()=>setPage(1),[filter])
  const seq=useRef(0), listRef=useRef(null)
  const refresh=useCallback(async()=>{
    if(!uid)return
    const ticket=++seq.current
    setState(s=>({...s,loading:true}))
    try{const data=await readInsights(uid,limaDay());if(ticket===seq.current)setState({...data,loading:false})}
    catch{if(ticket===seq.current)setState({alerts:[],loading:false,partial:true})}
  },[uid])
  useEffect(()=>{
    refresh()
    const focus=()=>{if(document.visibilityState==='visible')refresh()}
    const timer=setInterval(focus,120000)
    return()=>{seq.current++;clearInterval(timer)}
  },[refresh,revision])
  useFinancialRefresh(uid,refresh)
  const canExpand=state.alerts.length>3
  const showAll=expanded&&canExpand
  const filtered=radarFilter(state.alerts,filter)
  const pageCount=Math.max(1,Math.ceil(filtered.length/20)), currentPage=Math.min(page,pageCount)
  const shown=full?filtered.slice((currentPage-1)*20,currentPage*20):mobile?radarPreview(state.alerts):showAll?state.alerts:state.alerts.slice(0,3)
  function toggleExpanded(){
    if(showAll&&listRef.current)listRef.current.scrollTop=0
    setExpanded(!showAll)
  }
  return <section className={(full?"gl-radar gl-radar-full":"gl-radar")+" min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"} aria-label="Tu radar financiero">
    <div className="gl-radar-heading">
      <BellRing size={17} className="gl-radar-brand" aria-hidden="true"/>
      <h3>{full?'Avisos actuales':'Tu radar financiero'}</h3>
      <button type="button" aria-label="Actualizar radar" disabled={state.loading} onClick={refresh} className="gl-radar-refresh"><RefreshCw size={15}/></button>
    </div>
    {!full&&<p className="gl-radar-note">Información actual · independiente de los filtros de Inicio.</p>}
    {state.loading?<p role="status" className="gl-radar-note">Actualizando tus datos…</p>:<>
      {state.partial&&<p role="status" className="mb-2 text-xs text-amber-700 dark:text-amber-300">No se pudieron consultar todos los datos. Algunos avisos podrían faltar.</p>}
      {!state.alerts.length&&!state.partial&&<p className="py-2 text-sm text-gray-500">No hay alertas destacadas por ahora.</p>}
      {full&&<label className="gl-radar-filter">Filtrar avisos<GlacioField value={filter} onChange={e=>setParams(e.target.value==='all'?{}:{tipo:e.target.value},{replace:true})}><option value="all">Todos</option><option value="payments">Pagos y recordatorios</option><option value="budget">Presupuestos</option><option value="goal">Metas</option><option value="weekly">Resumen semanal</option><option value="trend">Tendencias</option></GlacioField></label>}
      {full&&!shown.length&&<p className="gl-radar-note">No hay avisos en este filtro.</p>}
      <div ref={listRef} id="gl-radar-alerts" className="gl-radar-list" data-expanded={showAll} tabIndex={!mobile&&!full?0:undefined} aria-label="Alertas financieras">
        {shown.map(a=>{
          const Icon=icons[a.kind]||BellRing
          const weekly=a.kind==='weekly'&&a.weekly
          return <Link key={a.id} to={a.href} className={'gl-radar-item'+(weekly?' gl-radar-item-weekly':'')}>
            <div className="gl-radar-item-head">
              <span className={'grid size-9 shrink-0 place-items-center rounded-xl '+(a.priority>=90?'gl-expense-icon':a.kind==='budget'?'gl-warning-icon':a.kind==='goal'?'gl-income-icon':'gl-brand-icon')}><Icon size={18}/></span>
              <div className="gl-radar-item-title"><p>{a.title}</p>{weekly&&<small>Resumen semanal</small>}</div>
              <ArrowRight size={14} className="gl-radar-arrow" aria-hidden="true"/>
            </div>
            {weekly?<WeeklySummary weekly={a.weekly}/>:<div className="gl-radar-detail">
              <p>{a.detail}</p>
              {a.progress!==null&&<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700"><div className={'h-full rounded-full '+(a.priority>=90?'gl-negative-bar':a.kind==='budget'?'gl-warning-bar':a.progress>=100?'gl-positive-bar':'gl-goal-progress')} style={{width:`${a.progress}%`}}/></div>}
            </div>}
          </Link>
        })}
      </div>
      {full&&pageCount>1&&<div className="gl-radar-pagination"><button type="button" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Anterior</button><span>{currentPage} / {pageCount}</span><button type="button" disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>Siguiente</button></div>}
      {!full&&mobile&&state.alerts.length>0&&<div className="gl-radar-footer"><Link className="gl-radar-toggle" to="/radar-financiero">Ver todos ({state.alerts.length}) <ArrowRight size={14}/></Link></div>}
      {!full&&!mobile&&canExpand&&<div className="gl-radar-footer"><button type="button" className="gl-radar-toggle" aria-expanded={showAll} aria-controls="gl-radar-alerts" onClick={toggleExpanded}>{showAll?'Mostrar menos':`Ver todos (${state.alerts.length})`}{showAll?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button></div>}
    </>}
  </section>
}
