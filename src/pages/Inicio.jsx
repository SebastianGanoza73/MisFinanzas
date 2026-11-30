import PresupuestoMensual from '../components/PresupuestoMensual'
import Header from '../components/Header'
import { ArrowDownLeft, ArrowUpRight, List, ChartColumn, Download, CalendarDays, Wallet, Target, Utensils, Car, ShoppingBag, Home, HeartPulse, GraduationCap, Briefcase, Sparkles, ArrowRight, Receipt, TrendingUp, ChevronDown, PieChart } from 'lucide-react'
import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useMetas } from '../hooks/useMetas'
import { useMovimientos } from '../hooks/useMovimientos'
import MovimientoModal from '../components/MovimientoModal'
import MovimientoAcciones from '../components/MovimientoAcciones'
import ConfirmModal from '../components/ConfirmModal'
import { formatFecha, formatMoney } from '../lib/formatters'

export default function Inicio() {
  const { movimientos, loading, addMovimiento, updateMovimiento, deleteMovimiento } = useMovimientos()
  const { metas, loading: loadingMetas } = useMetas()
  const ahora = new Date()
  const mesActual = `${ahora.getFullYear()}-${String(ahora.getMonth()+1).padStart(2,'0')}`
  const [periodo, setPeriodo] = useState(mesActual)
  const [filtro, setFiltro] = useState('todos')
  const periodos = useMemo(() => [...new Set([mesActual, ...movimientos.map(m=>m.fecha?.slice(0,7)).filter(Boolean)])].sort().reverse(), [movimientos, mesActual])
  const recientes = useMemo(() => movimientos.filter(m => m.fecha?.slice(0,7) === periodo && (filtro === 'todos' || m.tipo === filtro)).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))), [movimientos, periodo, filtro])
  const [modalTipo, setModalTipo] = useState(null)
  const [seleccionado, setSeleccionado] = useState(null)
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)

  const { balance, ingresosMes, egresosMes } = useMemo(() => {

    let ingresosMes = 0
    let egresosMes = 0
    let balance = 0

    movimientos.forEach((m) => {
      const esDelMes = m.fecha?.slice(0, 7) === periodo
      
      if (m.tipo === 'ingreso') {
        balance += Number(m.monto)
        if (esDelMes) ingresosMes += Number(m.monto)
      } else {
        balance -= Number(m.monto)
        if (esDelMes) egresosMes += Number(m.monto)
      }
    })

    return { balance, ingresosMes, egresosMes }
  }, [movimientos, periodo])

  const confirmarBorrado = async () => {
    await deleteMovimiento(borrando.id)
    setBorrando(null)
  }

  const panel = 'min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900'
  const linkStyle = 'inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300'
  const gastos = useMemo(() => {
    const grupos = {}
    movimientos.filter(m => m.tipo === 'egreso' && m.fecha?.slice(0,7) === periodo).forEach(m => {
      const nombre = m.categorias?.nombre || 'Sin categoría'
      grupos[nombre] = (grupos[nombre] || 0) + Number(m.monto)
    })
    return Object.entries(grupos).sort((a,b) => b[1]-a[1])
  }, [movimientos, periodo])
  const colores = ['#2FB481','#D99A28','#5785C5','#A47ACB','#D97768','#64748B']
  const segmentos = gastos.map(([nombre,monto],i)=>({nombre,monto,color:colores[i%colores.length]}))
  let acumulado = 0
  const gradiente = segmentos.map(({monto,color})=>{const inicio=acumulado; acumulado+=egresosMes>0?monto/egresosMes*100:0; return `${color} ${inicio}% ${acumulado}%`}).join(',')
  const categoriaIcono = (m) => {
    const n = (m.categorias?.nombre || '').toLowerCase()
    if (/comida|restaur|aliment/.test(n)) return Utensils
    if (/transporte|taxi|movilidad/.test(n)) return Car
    if (/sueldo|trabajo/.test(n)) return Briefcase
    if (/salud/.test(n)) return HeartPulse
    if (/educa/.test(n)) return GraduationCap
    if (/vivienda|alquiler/.test(n)) return Home
    if (/compra/.test(n)) return ShoppingBag
    return m.tipo === 'ingreso' ? Wallet : Receipt
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[24px] bg-[#12634D] p-4 text-white shadow-sm sm:p-6 lg:p-7 dark:bg-[#153E35]">
        <Header portada />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs font-medium"><CalendarDays size={15}/> Periodo <select aria-label="Periodo" value={periodo} onChange={e=>setPeriodo(e.target.value)} className="rounded bg-[#27765F] px-2 py-1 text-white">{periodos.map(p=><option key={p} value={p}>{new Date(Number(p.slice(0,4)),Number(p.slice(5,7))-1,1).toLocaleDateString('es-PE',{month:'long',year:'numeric'})}</option>)}</select></label>
          <span className="text-xs text-white/80">Saldo acumulado: todos los periodos</span>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[{label:'Saldo acumulado', monto:balance, Icon:Wallet, detalle:'Según tus movimientos registrados'}, {label:'Ingresos del periodo', monto:ingresosMes, Icon:ArrowDownLeft, detalle:'Total de ingresos'}, {label:'Gastos del periodo', monto:egresosMes, Icon:ArrowUpRight, detalle:'Total de egresos'}].map(({label,monto,Icon,detalle}) => (
            <div key={label} className="min-w-0 rounded-[18px] border border-white/25 bg-white/[0.09] p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{label}</span><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#DDF3E9] text-[#12634D]"><Icon size={19} strokeWidth={1.8}/></span></div>
              <p className="mt-4 break-words text-3xl font-bold tracking-tight tabular-nums">{loading ? '…' : formatMoney(monto)}</p>
              <p className="mt-2 text-xs text-[#D5EBE3]">{detalle}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        {[{tipo:'ingreso',label:'Nuevo ingreso',detalle:'Registra el dinero que recibes.',Icon:ArrowDownLeft},{tipo:'egreso',label:'Nuevo egreso',detalle:'Registra tus gastos diarios.',Icon:ArrowUpRight}].map(({tipo,label,detalle,Icon}) => (
          <button key={tipo} onClick={()=>setModalTipo(tipo)} className={panel+' flex items-center gap-3 text-left transition hover:border-brand-400 focus-visible:outline-2 focus-visible:outline-brand-500'}>
            <span className={'grid size-10 shrink-0 place-items-center rounded-xl '+(tipo==='ingreso'?'bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-300':'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-300')}><Icon size={20}/></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-gray-500 dark:text-gray-400">{detalle}</span></span><ArrowRight size={17} className="shrink-0 text-gray-400"/>
          </button>
        ))}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-5 min-w-0">
          <section className={panel}>
            <div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-bold">Actividad reciente</h2><Link to="/historial" className={linkStyle}>Ver todos <ArrowRight size={15}/></Link></div>
            <div className="mb-3 flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">{[['todos','Todos'],['ingreso','Ingresos'],['egreso','Gastos']].map(([v,l])=><button key={v} onClick={()=>setFiltro(v)} aria-pressed={filtro===v} className={'rounded-lg px-3 py-1.5 text-xs font-medium '+(filtro===v?'bg-white shadow-sm dark:bg-gray-700':'text-gray-500 dark:text-gray-300')}>{l}</button>)}</div>
            {loading ? <p className="text-sm text-gray-500">Cargando movimientos…</p> : !recientes.length ? <p className="text-sm text-gray-500">No hay movimientos con este filtro.</p> : <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {recientes.slice(0,6).map(m => {const Icon = categoriaIcono(m); return <button key={m.id} onClick={()=>setSeleccionado(m)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-gray-800 dark:text-brand-300"><Icon size={20}/></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{m.categorias?.nombre || 'Sin categoría'}</span><span className="block truncate text-xs text-gray-500 dark:text-gray-400">{m.descripcion || (m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto')}</span></span>
                <span className={'shrink-0 text-right text-sm font-bold tabular-nums '+(m.tipo==='ingreso'?'text-brand-600 dark:text-brand-400':'text-loss-600 dark:text-loss-400')}>{m.tipo==='ingreso'?'+':'−'} {formatMoney(Number(m.monto))}<span className="block text-xs font-normal text-gray-500 dark:text-gray-400">{formatFecha(m.fecha)}</span></span>
              </button>})}
            </div>}
          </section>
          <section className={panel}>
            <div className="flex items-center justify-between gap-2 mb-4"><h2 className="font-bold">¿A dónde va tu dinero?</h2><Link to="/balance-mensual" className={linkStyle}>Análisis <ArrowRight size={15}/></Link></div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Gastos por categoría · Periodo seleccionado</p>
            {!loading && egresosMes>0 && <div className="mb-5 flex justify-center"><div role="img" aria-label="Distribución de gastos por categoría" className="relative grid size-40 place-items-center rounded-full" style={{background:`conic-gradient(${gradiente})`}}><div className="grid size-28 place-content-center rounded-full bg-white text-center dark:bg-gray-900"><span className="text-xs text-gray-500">Gastos</span><strong className="text-lg">{formatMoney(egresosMes)}</strong></div></div></div>}
            {loading ? <p className="text-sm text-gray-500">Cargando…</p> : !gastos.length ? <p className="text-sm text-gray-500">No hay gastos en este periodo.</p> : gastos.map(([nombre,monto],i) => <div key={nombre} className="mb-4 last:mb-0"><div className="flex justify-between gap-2 text-sm mb-2"><span className="truncate">{nombre}</span><strong>{formatMoney(monto)}</strong></div><div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full" style={{backgroundColor:colores[i%colores.length],width:`${egresosMes>0?Math.min(100,monto/egresosMes*100):0}%`}}/></div></div>)}
          </section>
        </div>
        <div className="space-y-5 min-w-0">
          <div className="space-y-2"><PresupuestoMensual key={periodo} periodo={periodo} gastos={egresosMes} loadingGastos={loading} /><Link to="/presupuestos" className="block text-right text-sm font-semibold text-brand-700 dark:text-brand-300">Ver todos los presupuestos →</Link></div>
          <section className={panel}>
            <div className="flex items-center gap-3 mb-4"><span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-gray-800 dark:text-brand-300"><Sparkles size={22}/></span><div><h2 className="font-bold">PIPO</h2><p className="text-xs text-gray-500 dark:text-gray-400">Tu compañero financiero · Próximamente</p></div></div>
            <div className="rounded-xl bg-brand-50 p-4 dark:bg-gray-800"><p className="font-semibold text-sm">¡Choca esa aleta!</p><p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Puedes registrar un movimiento, revisar tus gastos o crear una meta. Mi chat inteligente estará disponible más adelante.</p></div>
            <div className="mt-4 grid grid-cols-2 gap-2"><button onClick={()=>setModalTipo('egreso')} className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 text-sm font-medium flex items-center gap-2"><Receipt size={17}/>Registrar gasto</button><Link to="/balance-mensual" className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 text-sm font-medium flex items-center gap-2"><TrendingUp size={17}/>Ver análisis</Link><Link to="/metas-ahorro" className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 text-sm font-medium flex items-center gap-2"><Target size={17}/>Crear meta</Link><button onClick={()=>setModalTipo('ingreso')} className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 text-sm font-medium flex items-center gap-2"><ArrowDownLeft size={17}/>Registrar ingreso</button></div>
          </section>
          <section className={panel}>
            <div className="mb-4 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold"><Target size={19}/>Metas de ahorro</h2><Link to="/metas-ahorro" className={linkStyle}>Ver metas <ArrowRight size={15}/></Link></div>
            {loadingMetas || loading ? <p className="text-sm text-gray-500">Cargando metas…</p> : !metas.length ? <><p className="text-sm text-gray-500 dark:text-gray-400">Define tu próximo objetivo de ahorro.</p><Link to="/metas-ahorro" className={linkStyle+' mt-3'}>Crear una meta <ArrowRight size={15}/></Link></> : <div className="space-y-3">{metas.slice(0,3).map(meta=><div key={meta.id} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><span className="text-sm font-medium">{meta.nombre}</span><strong className="text-sm">{formatMoney(Number(meta.monto_objetivo))}</strong></div>)}<p className="text-xs text-gray-500 dark:text-gray-400">Saldo registrado disponible: {formatMoney(Math.max(0,balance))}. Aún no se asignan fondos individuales a cada meta.</p></div>}

          </section>

        </div>
      </div>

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
