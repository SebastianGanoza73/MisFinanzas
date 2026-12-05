// Read-only grouping. The full radar retains all original alerts and links.
export function radarPreview(alerts, limit=4) {
  const groups=new Map()
  for(const a of alerts) {
    const key=['payment','reminder'].includes(a.kind)?'payments':a.kind
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(a)
  }
  return [...groups.entries()].map(([key,items])=>{
    const first=items[0]
    if(items.length===1)return first
    if(key==='payments')return {...first,id:'group:payments',title:`${items.length} pagos y recordatorios`,detail:`${items.filter(x=>x.priority>=90).length} urgentes · ${items.length} avisos en total`,progress:null,href:'/radar-financiero?tipo=payments'}
    if(key==='goal') {
      const done=items.filter(x=>x.progress>=100).length
      return {...first,id:'group:goals',title:'Tus metas de ahorro',detail:`${done} ${done===1?'completada':'completadas'} · ${items.length-done} cerca de completarse`,progress:null,href:'/radar-financiero?tipo=goal'}
    }
    if(key==='budget')return {...first,id:'group:budget',title:`${items.length} alertas de presupuesto`,detail:`${items.filter(x=>x.priority>=100).length} con límite alcanzado o superado`,progress:null,href:'/radar-financiero?tipo=budget'}
    return first
  }).slice(0,limit)
}
export function radarFilter(alerts, kind) {
  if(kind==='payments')return alerts.filter(a=>['payment','reminder'].includes(a.kind))
  if(['goal','budget','weekly','trend'].includes(kind))return alerts.filter(a=>a.kind===kind)
  return alerts
}
