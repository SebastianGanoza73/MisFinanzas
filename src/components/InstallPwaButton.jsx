import { usePwaInstall } from '../hooks/usePwaInstall'
import InstallSuccessToast from './InstallSuccessToast'

export default function InstallPwaButton() {
  const { canInstall, promptInstall, isInstalled, justInstalled, dismissJustInstalled } = usePwaInstall()
  if (justInstalled) return <InstallSuccessToast onClose={dismissJustInstalled} />
  if (isInstalled) return <p className="text-sm">MisFinanzas ya está instalada.</p>
  if (canInstall) {
    return <button className="min-h-11 rounded-xl bg-brand-700 px-4 font-semibold text-white" onClick={promptInstall}>Instalar aplicación web</button>
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer py-2 font-semibold">Cómo instalar la aplicación web</summary>
      <p>En iPhone, abre esta página en Safari y elige Compartir → Agregar a inicio. En Android o PC, busca la opción de instalación en el menú del navegador.</p>
    </details>
  )
}
