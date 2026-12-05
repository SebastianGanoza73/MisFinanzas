import {Link} from 'react-router-dom'
import {ArrowDownLeft,ArrowUpRight,ChartPie,Target,Wallet,ArrowRight,Car,Smartphone,Utensils,Coffee,ShoppingBag,House,Tag} from 'lucide-react'
import {parseInsights,progress,insightOpinion} from '../lib/pipoInsights.mjs'

const cash=n=>'S/ '+n.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2})

function Meter({value,total,tone='green'}){
 return <div className="mf-insight-meter" role="progressbar" aria-label="Proporción" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress(value,total))}><span className={tone} style={{width:`${progress(value,total)}%`}}/></div>
}

function Metric({label,value,tone=''}){
 return <div className="mf-insight-metric"><small>{label}</small><strong className={tone}>{cash(value)}</strong></div>
}

function categoryVisual(name,i){
 const n=name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 if(n.includes('delivery')||n.includes('transporte'))return [Car,'sky']
 if(n.includes('tecnologia'))return [Smartphone,'violet']
 if(n.includes('comida'))return [Utensils,'peach']
 if(n.includes('restaurante'))return [Coffee,'mint']
 if(n.includes('vivienda'))return [House,'sky']
 if(n==='otras categorias')return [Tag,'neutral']
 if(n.includes('otros gastos'))return [ShoppingBag,'rose']
 return [Tag,['sky','violet','peach','rose','mint'][i%5]]
}
function Categories({rows,total}){
 return <div className="mf-insight-breakdown"><div className="mf-breakdown-total"><small>Total de gastos</small><strong>{cash(total)}</strong></div>{rows.map((r,i)=>{const [Icon,tone]=categoryVisual(r.name,i);const pct=progress(r.value,total);return <div key={i} className="mf-breakdown-row" data-tone={tone}><div className="mf-breakdown-label"><Icon size={17} aria-hidden="true"/><span>{r.name}</span><strong>{cash(r.value)}</strong></div><div className="mf-breakdown-meter" role="progressbar" aria-label={r.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><span style={{width:`${pct}%`}}/></div><small>{pct.toFixed(1)} % del gasto registrado</small></div>})}</div>
}

export default function PipoInsights({value}){
 const d=parseInsights(value)
 if(!d)return null
 const Icon=d.kind==='goals'?Target:d.kind==='budget'?Wallet:d.kind==='income'?ArrowDownLeft:d.kind==='expenses'?ArrowUpRight:ChartPie
 const title={monthly:'Resumen financiero',categories:'Distribución de gastos',budget:d.label?.includes(' · ')?'Presupuesto por categoría':'Presupuesto mensual',goals:'Metas de ahorro',expenses:'Gastos registrados',income:'Ingresos registrados'}[d.kind]
 const path=d.kind==='goals'?'/metas-ahorro':d.kind==='budget'?'/presupuestos':'/historial'
 const budgetContext=d.kind==='budget'?(value.match(/(?:^|\n\n)(Margen general del mes:[^\n]+|No hay un límite general registrado para comparar\.)$/)?.[1]||''):''
 const opinion=budgetContext.includes('restringe')?'Este límite de categoría tiene margen, pero debes considerar también el presupuesto general.':(d.kind==='monthly'&&value.includes('Entiendo tu preocupación.')?'Entiendo tu preocupación. ':'')+insightOpinion(d)
 const advice=budgetContext||(d.kind==='monthly'?(value.match(/(?:^|\n\n)(Si una reducción del 10 %[^\n]+)$/)?.[1]||''):'')
 const actionLabel=d.kind==='goals'?'Ver metas':d.kind==='budget'?'Ver presupuestos':'Ver movimientos'
 return <div className="mf-insight-wrap">{opinion&&<p className="mf-insight-opinion">{opinion}</p>}<section className="mf-insight-card" data-kind={d.kind} aria-label={title}><header><span className="mf-insight-icon"><Icon size={21}/></span><div><strong>{title}</strong><small>{d.label||'Progreso registrado en Glacio'}</small></div></header>{d.kind==='monthly'&&<><div className="mf-insight-grid"><Metric label="Ingresos" value={d.income} tone="positive"/><Metric label="Gastos" value={d.spent} tone="negative"/></div><Metric label="Resultado del periodo" value={d.balance} tone={d.balance<0?'negative':'positive'}/><div className="mf-insight-list"><small>Ingresos</small><Meter value={d.income} total={Math.max(d.income,d.spent)}/><small>Gastos</small><Meter value={d.spent} total={Math.max(d.income,d.spent)} tone="red"/></div></>}{d.categories?.length>0&&<Categories rows={d.categories} total={d.spent}/>}  {d.kind==='budget'&&<><div className="mf-insight-grid"><Metric label="Límite" value={d.limit}/><Metric label="Gastado" value={d.spent}/></div><Metric label={d.spent>d.limit?'Excedido por':'Disponible'} value={Math.abs(d.limit-d.spent)} tone={d.spent>d.limit?'negative':'positive'}/><Meter value={d.spent} total={d.limit||d.spent} tone={d.spent>d.limit?'red':'green'}/><small>{d.limit>0?`${(d.spent/d.limit*100).toFixed(1)} % utilizado`:'Límite cero'}</small></>}{d.kind==='goals'&&d.goals.map((g,i)=><div className="mf-insight-category" key={i}><div><strong>{g.name}</strong><small>{cash(g.saved)} / {cash(g.target)}</small></div><Meter value={g.saved} total={g.target}/><small>{g.saved>=g.target?'Completada':`${progress(g.saved,g.target).toFixed(1)} % · Faltan ${cash(Math.max(0,g.target-g.saved))}`}</small></div>)}{['income','expenses'].includes(d.kind)&&<Metric label="Total" value={d.value} tone={d.kind==='income'?'positive':'negative'}/>}<footer><small>{d.kind==='goals'?'Reservas registradas, no dinero transferido.':'Registros de Glacio; no son saldos bancarios.'}</small><Link to={path}>{actionLabel} <ArrowRight size={14}/></Link></footer></section>{advice&&<p className="mf-rich-text">{advice}</p>}</div>
}
