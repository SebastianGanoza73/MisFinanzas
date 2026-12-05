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

export function memoryQuestion(text){const q=memoryNorm(text);return /^(?:pipo )?(?:que recuerdas de mi|que recuerdas|que tienes guardado|que sabes de mi|que reglas recuerdas)$/.test(q)?'list':/\b(?:en que categoria|como clasificarias|como categorizarias)\b/.test(q)?'category':null}
export function memoryAnswer(text,data){
 const kind=memoryQuestion(text);if(!kind)return null
 const rules=data.rules||[],cats=data.categories||[]
 if(kind==='list')return (data.enabled?'Tengo activadas tus reglas de categorías.':'Tu memoria está desactivada; conservo las reglas, pero no las aplico.')+(rules.length?'\n\n'+rules.map(r=>`- ${r.term}: ${cats.find(c=>String(c.id)===String(r.category_id))?.nombre||'Categoría no disponible'}`).join('\n'):' No tienes reglas guardadas. Reiniciar la conversación elimina las reglas aprendidas; puedes volver a enseñármelas.')+'\n\nEsto es la memoria de categorías; no equivale al historial completo de conversación.'
 if(!data.enabled)return 'La memoria de categorías está desactivada. Puedes activarla desde Preferencias de PIPO.'
 const suggestion=memorySuggestion({tipo:'egreso',descripcion:text},rules,cats)
 const category=cats.find(c=>String(c.id)===suggestion.id)
 return category?`Según tu regla guardada, lo clasificaría en **${category.nombre}**. No he registrado ningún gasto.`:'No encontré una regla activa e inequívoca para ese comercio. Puedes elegir la categoría cuando registres el gasto.'
}
