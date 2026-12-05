import {supabase} from './supabase'
export async function readMemory(owner){
 const [s,r,c]=await Promise.all([supabase.from('pipo_chat_state').select('memory_enabled,revision').eq('user_id',owner).single(),supabase.from('pipo_memory_rules').select('term,category_id').eq('user_id',owner).order('term').limit(100),supabase.from('categorias').select('id,nombre,tipo,activa,parent_id').eq('user_id',owner)]);
 if(s.error||r.error||c.error)throw Error('No pude consultar la memoria. Comprueba la migración SQL.');
 return {enabled:s.data.memory_enabled,revision:s.data.revision,rules:r.data||[],categories:c.data||[]};
}
async function rpc(name,args){const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
export const changeMemory=(revision,enabled=null,term=null)=>rpc('pipo_memory_change',{p_revision:revision,p_enabled:enabled,p_delete:term});
export const learnMemory=(revision,request,command,category,question)=>rpc('pipo_memory_learn',{p_revision:revision,p_request:request,p_term:command.term,p_category:category,p_question:question});
