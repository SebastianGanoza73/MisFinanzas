import { useState } from 'react'
import { Banknote, Briefcase, Car, Check, ChevronRight, Coffee, Gamepad2, Gift, GraduationCap, HeartPulse, House, Laptop, Package, PawPrint, PiggyBank, Plane, Repeat, Shirt, ShoppingBag, ShoppingCart, Tag, Utensils, Wallet, X } from 'lucide-react'
import { estiloCategoria, normalizar } from './fluentCategorias'
import { formatMoney } from '../lib/formatters'
import './category-breakdown.css'

const ICONS = { utensils: Utensils, car: Car, house: House, shoppingCart: ShoppingCart, shoppingBag: ShoppingBag, gamepad: Gamepad2, health: HeartPulse, education: GraduationCap, shirt: Shirt, smartphone: Laptop, pet: PawPrint, repeat: Repeat, work: Briefcase, wallet: Wallet, savings: PiggyBank, travel: Plane, gift: Gift, coffee: Coffee, money: Banknote }
const NAMED_ICONS = [[/restaurante|cafe|cafeter/, Coffee], [/comida|aliment|hamburg/, Utensils], [/tecnolog|software|electron|comput/, Laptop], [/otros gastos|delivery|envio/, Package], [/sueldo|freelance|trabajo/, Briefcase], [/deporte|fitness|salud/, HeartPulse], [/supermercado/, ShoppingCart], [/transporte/, Car], [/hogar|vivienda/, House], [/ahorro/, PiggyBank]]
const PALETTE_SIZE = 12
function CategoryIcon({ group }) {
  const { key } = estiloCategoria(group.cat || {})
  const Icon = ICONS[key] || NAMED_ICONS.find(([pattern]) => pattern.test(normalizar(group.nombre)))?.[1] || Tag
  return <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
}
const countLabel = count => `${count} ${count === 1 ? 'movimiento' : 'movimientos'}`

export default function CategoryBreakdown({ groups, total, label = 'Total' }) {
  const [active, setActive] = useState(null)
  const items = groups.filter(g => Number.isFinite(Number(g.monto)) && Number(g.monto) >= 0)
  const base = Number(total)
  const arcTotal = items.reduce((sum, g) => sum + Number(g.monto), 0)
  const pct = g => base > 0 ? Number(g.monto) / base * 100 : 0
  const chosen = items.find(g => g.id === active)
  const selected = chosen?.id
  const toggle = id => setActive(previous => previous === id ? null : id)
  const countKnown = items.every(g => Number.isFinite(g.count))
  const count = items.reduce((sum, g) => sum + (Number(g.count) || 0), 0)
  const amount = formatMoney(chosen ? chosen.monto : base)
  const positiveCount = items.filter(g => Number(g.monto) > 0).length
  let offset = 0
  const segments = items.map((g, i) => {
    const share = arcTotal > 0 ? Number(g.monto) / arcTotal * 100 : 0
    const start = offset
    offset += share
    // Reduce the gap for tiny slices; preserve a full ring for a single category.
    const gap = positiveCount > 1 ? Math.min(4.4, share * .36) : 0
    return { ...g, share, start, gap, tone: `var(--ga-color-${i % PALETTE_SIZE})` }
  })
  const selectedTone = segments.find(g => g.id === selected)?.tone
  return <div className="ga-breakdown">
    <div className="ga-chart-wrap">
      <div className="ga-ring">
        <svg viewBox="0 0 240 240" className="ga-ring-svg" aria-hidden="true" focusable="false">
          <circle cx="120" cy="120" r="99" fill="none" stroke="var(--ga-track)" strokeWidth="19" />
          {segments.filter(g => g.share > 0).map(g => <circle key={g.id} cx="120" cy="120" r="99" pathLength="100" fill="none" stroke={g.tone} strokeWidth={selected === g.id ? 24 : 19} strokeDasharray={`${Math.max(0, g.share - g.gap)} ${100 - Math.max(0, g.share - g.gap)}`} strokeDashoffset={-(g.start + g.gap / 2)} transform="rotate(-90 120 120)" strokeLinecap={g.gap >= 4.2 ? 'round' : 'butt'} className="ga-slice" data-dim={selected != null && selected !== g.id} data-active={selected === g.id} onClick={() => toggle(g.id)} />)}
        </svg>
        <div className="ga-ring-center" aria-live="polite" aria-atomic="true">
          <span className="ga-center-label" title={chosen?.nombre || label}>{chosen ? chosen.nombre : label === 'Gastos' ? 'Gastos totales' : label === 'Ingresos' ? 'Ingresos totales' : label}</span>
          <strong className="ga-center-amount" data-long={amount.length > 13} title={amount}>{amount}</strong>
          <span className="ga-center-detail" style={selectedTone ? { color: selectedTone } : undefined}>{chosen ? `${pct(chosen).toFixed(1)}% del total` : countKnown ? countLabel(count) : `${items.length} categorías`}</span>
        </div>
      </div>
    </div>
    <div className="ga-list-heading">
      <strong>Por categoría</strong>
      {chosen ? <button type="button" className="ga-reset" onClick={() => setActive(null)}><X size={14} aria-hidden="true" /> Ver todas</button> : <span>% del total</span>}
    </div>
    <div className="ga-list" role="group" aria-label="Seleccionar categoría para destacar">
      {segments.map(g => <button type="button" key={g.id} className="ga-category" style={{ '--ga-tone': g.tone }} aria-pressed={selected === g.id} data-dim={selected != null && selected !== g.id} onClick={() => toggle(g.id)}>
        <span className="ga-category-icon"><CategoryIcon group={g} /></span>
        <span className="ga-category-copy"><span className="ga-category-name" title={g.nombre}>{g.nombre}</span>{Number.isFinite(g.count) && <span className="ga-category-meta">{countLabel(g.count)}</span>}</span>
        <span className="ga-category-values"><strong>{formatMoney(g.monto)}</strong><span>{pct(g).toFixed(1)}%</span></span>
        <span className="ga-category-action">{selected === g.id ? <Check size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}</span>
      </button>)}
    </div>
  </div>
}
