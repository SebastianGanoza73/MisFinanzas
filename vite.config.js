import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { pipoLocalPlugin } from './server/pipoGateway.mjs'
export default defineConfig(({ mode }) => ({plugins:[pipoLocalPlugin(loadEnv(mode, process.cwd(), 'VITE_')),react(),tailwindcss(),process.env.MF_NATIVE_BUILD !== '1' && VitePWA({
 registerType:'autoUpdate',devOptions:{enabled:true},
 workbox:{importScripts:['/push-handler.js']},
 manifest:{name:'Glacio',short_name:'Glacio',description:'Controla tus ingresos, egresos y metas de ahorro',theme_color:'#075B46',background_color:'#0B2028',display:'standalone',start_url:'/',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'}]}
})]}))
