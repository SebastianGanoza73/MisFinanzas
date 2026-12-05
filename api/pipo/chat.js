import {createPipoCloud} from '../../server/pipoCloud.mjs'
const handler=createPipoCloud({
 supabaseUrl:process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,
 anonKey:process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY,
 allowedOrigins:(process.env.PIPO_ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)
})
export default {fetch:handler}
