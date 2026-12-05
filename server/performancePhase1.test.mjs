import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')
const app=read('src/App.jsx'), exp=read('src/pages/ExportarExcel.jsx')
test('secondary pages load on demand and navigation retains a Suspense fallback',()=>{
 for(const name of ['Cuentas','Categorias','Presupuestos','ResumenSemanal','BalanceMensual','MetasAhorro','ExportarExcel']){
  assert.ok(app.includes(`const ${name} = lazy(() => import('./pages/${name}'))`))
  assert.ok(!app.includes(`import ${name} from`))
  assert.ok(app.includes(`element={<${name}/>`))
 }
 assert.ok(app.includes('<MainLayout><Suspense fallback={<RouteLoading/>}>'))
 assert.ok(app.includes('</Routes></Suspense></MainLayout>'))
})
test('ExcelJS is requested only from export handlers, never a static import',()=>{
 for(const f of readdirSync(new URL('../src/pages',import.meta.url))){if(f.endsWith('.jsx'))assert.doesNotMatch(read('src/pages/'+f),/from\s+['"]exceljs['"]/)}
 assert.match(exp,/handleExportar = async[\s\S]*await import\('exceljs'\)/)
 assert.match(read('src/pages/Historial.jsx'),/await import\('exceljs'\)/)
})
test('export prevents duplicate actions, releases busy state and preserves download',()=>{
 assert.match(exp,/if \(exportandoRef.current\) return/)
 assert.match(exp,/finally \{\s*exportandoRef.current = false\s*setExportando\(false\)/)
 assert.match(exp,/disabled=\{exportando\}/)
 assert.match(exp,/wb.xlsx.writeBuffer\(\)/)
 assert.match(exp,/setTimeout\(\(\) => URL.revokeObjectURL\(url\), 1000\)/)
})
