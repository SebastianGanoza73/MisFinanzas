import {createPipoCloud} from '../../server/pipoCloud.mjs'
const handler=createPipoCloud({
 supabaseUrl:process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,
 anonKey:process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY,
 geminiKey:process.env.GEMINI_API_KEY,
 geminiPreview:process.env.VERCEL_ENV==='preview',
 geminiModel:process.env.GEMINI_MODEL||undefined,
 allowedOrigins:(process.env.PIPO_ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)
})
export default {fetch:handler}
