import NotificacionesBoton from '../components/NotificacionesBoton'
import {Tags} from 'lucide-react'
import {GestorCategorias} from '../components/CategoriasModal'
export default function Categorias(){return <div className="space-y-5"><header className="gl-themed-hero flex items-center justify-between rounded-[24px] bg-[#12634D] px-6 py-5 text-white"><div><h1 className="text-xl font-bold">Categorías</h1><p className="mt-1 text-sm text-white/80">Organiza tus ingresos y gastos.</p></div><NotificacionesBoton/></header><GestorCategorias/></div>}
