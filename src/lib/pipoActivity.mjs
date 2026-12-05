// Device-local activity; only records confirmed by existing action handlers.
const key=owner=>`glacio:pipo:activity:v1:${owner}`
const snapshotKeys=['id','tipo','fecha','monto','categoria_id','cuenta_id','descripcion','comercio','created_at']
export function categoryUndoSnapshot(movement,newCategory){
 if(!movement?.id||!movement.categoria_id||!newCategory||String(movement.categoria_id)===String(newCategory)||!movement.created_at)return null
 if(snapshotKeys.some(k=>!Object.hasOwn(movement,k)))return null
 return {beforeCategory:movement.categoria_id,after:Object.fromEntries(snapshotKeys.map(k=>[k,k==='categoria_id'?newCategory:movement[k]]))}
}
export function readActivity(storage,owner){if(!owner)throw Error('Sesión no disponible.');const raw=storage.getItem(key(owner));if(!raw)return [];const rows=JSON.parse(raw);if(!Array.isArray(rows))throw Error('Historial local no disponible.');return rows.filter(r=>r&&r.owner===owner&&typeof r.id==='string'&&typeof r.receipt==='string')}
export function recordActivity(storage,owner,action,data,receipt,now=new Date()){
 if(data?.noChange)return true
 if(!owner||!action?.id||!receipt)throw Error('No pude guardar el historial local.')
 const rows=readActivity(storage,owner)
 if(rows.some(r=>r.id===action.id))return true
 const entry={id:action.id,owner,kind:action.kind,receipt,at:now.toISOString(),undo:action.kind==='recategorize'?data?.undo||null:null,undone:false}
 storage.setItem(key(owner),JSON.stringify([entry,...rows].slice(0,100)));return true
}
export function canUndoCategory(entry,rows){
 if(!entry||entry.undone||entry.kind!=='recategorize'||!entry.undo?.after?.id||!entry.undo.beforeCategory)return false
 const index=rows.findIndex(r=>r.id===entry.id);return index>=0&&!rows.slice(0,index).some(r=>r.undo?.after?.id===entry.undo.after.id)
}
export async function undoCategory(db,storage,owner,id,isActive=()=>true){
 const rows=readActivity(storage,owner),entry=rows.find(r=>r.id===id)
 if(!canUndoCategory(entry,rows))throw Error('Esta acción ya no admite deshacer desde PIPO.')
 const {beforeCategory,after}=entry.undo
 if(snapshotKeys.some(k=>!Object.hasOwn(after,k))||!after.created_at||String(after.categoria_id)===String(beforeCategory))throw Error('No hay una versión anterior verificable.')
 const cats=await db.from('categorias').select('id,tipo,activa,parent_id').eq('user_id',owner).limit(1000)
 if(cats.error||!Array.isArray(cats.data)||cats.data.length>=1000)throw Error('No pude verificar la categoría anterior.')
 const cat=cats.data.find(c=>String(c.id)===String(beforeCategory)&&c.tipo===after.tipo&&c.activa!==false&&(!c.parent_id||cats.data.some(p=>String(p.id)===String(c.parent_id)&&p.activa!==false)))
 if(!cat)throw Error('La categoría anterior ya no está disponible.')
 const session=await db.auth.getSession();if(session.error||session.data?.session?.user?.id!==owner||!isActive())throw Error('La sesión cambió. No se deshizo la acción.')
 const latest=readActivity(storage,owner);if(!canUndoCategory(latest.find(r=>r.id===id),latest))throw Error('El historial cambió. Vuelve a abrirlo.')
 let q=db.from('movimientos').update({categoria_id:cat.id}).eq('user_id',owner)
 for(const k of snapshotKeys)q=after[k]==null?q.is(k,null):q.eq(k,after[k])
 const saved=await q.select('id,categoria_id').maybeSingle()
 if(saved.error||!saved.data||String(saved.data.id)!==String(after.id)||String(saved.data.categoria_id)!==String(cat.id))throw Error('El movimiento cambió o no pude confirmar la reversión. Revísalo en Movimientos.')
 try{const updated=readActivity(storage,owner).map(r=>r.id===id?{...r,undone:true,undoneAt:new Date().toISOString()}:r);storage.setItem(key(owner),JSON.stringify(updated))}catch{throw Error('La categoría anterior se restauró, pero no se pudo actualizar el historial local. No repitas la operación.')}
 return true
}
