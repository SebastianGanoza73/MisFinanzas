import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({plugins:[react(),tailwindcss(),process.env.MF_NATIVE_BUILD !== '1' && VitePWA({
 registerType:'autoUpdate',devOptions:{enabled:true},
 workbox:{importScripts:['/push-handler.js']},
 manifest:{name:'MisFinanzas',short_name:'MisFinanzas',description:'Controla tus ingresos, egresos y metas de ahorro',theme_color:'#166650',background_color:'#082720',display:'standalone',start_url:'/',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'}]}
})]})
