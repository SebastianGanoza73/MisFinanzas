export const memoryNorm=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
export function parseMemory(text){
 const q=memoryNorm(text).replace(/^pipo /,'');
 const m=q.match(/^(?:recuerda que |recuerda |siempre que compre en )(.{2,60}?) (?:pertenece a|va en|ponlo en|clasificalo en) (.{2,60})$/);
 if(!m||/\b(no|nunca|quizas|ejemplo|hipotetico|o)\b/.test(q)||/\d{9,}/.test(q))return null;
 return {term:m[1],category:m[2]};
}
export function activeCategory(c,categories){return c.tipo==='egreso'&&c.activa!==false&&(!c.parent_id||categories.some(p=>String(p.id)===String(c.parent_id)&&p.activa!==false))}
export function resolveMemoryCategory(command,categories){const found=categories.filter(c=>activeCategory(c,categories)&&memoryNorm(c.nombre)===command.category);return found.length===1?String(found[0].id):''}
export function memorySuggestion(action,rules,categories){
 if(action.tipo!=='egreso')return {matched:false,id:''};
 const text=' '+memoryNorm(action.descripcion)+' ';
 const matches=rules.filter(r=>r.term&&text.includes(' '+r.term+' '));
 if(!matches.length)return {matched:false,id:''};
 const ids=[...new Set(matches.map(r=>String(r.category_id)))];
 return {matched:true,id:ids.length===1&&categories.some(c=>String(c.id)===ids[0]&&activeCategory(c,categories))?ids[0]:''};
}
