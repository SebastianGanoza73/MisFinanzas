import {supabase} from './supabase'
const PAGE=30
async function rpc(name,args){const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
async function page(owner,before){let q=supabase.from('pipo_chat_turns').select('turn_no,question,answer,created_at').eq('user_id',owner).order('turn_no',{ascending:false}).limit(PAGE+1);if(before!=null)q=q.lt('turn_no',before);const {data,error}=await q;if(error)throw error;return {turns:data.slice(0,PAGE).reverse(),more:data.length>PAGE}}
export async function openHistory(owner){for(let i=0;i<3;i++){const revision=await rpc('pipo_chat_open');const result=await page(owner);const {data,error}=await supabase.from('pipo_chat_state').select('revision').eq('user_id',owner).single();if(error)throw error;if(data.revision===revision)return {...result,revision}}throw Error('El chat cambió en otro dispositivo. Recarga el historial.')}
export async function olderHistory(owner,before,revision){const result=await page(owner,before);const {data,error}=await supabase.from('pipo_chat_state').select('revision').eq('user_id',owner).single();if(error)throw error;if(data.revision!==revision)throw Error('El historial cambió. Actualízalo.');return result}
export function saveTurn(revision,request,question,answer){return rpc('pipo_chat_append',{p_revision:revision,p_request:request,p_question:question,p_answer:answer})}
export function resetHistory(revision){return rpc('pipo_chat_reset',{p_revision:revision})}
export function flattenTurns(turns){return turns.flatMap(t=>[{role:'user',content:t.question,created_at:t.created_at},{role:'assistant',content:t.answer,created_at:t.created_at}])}
