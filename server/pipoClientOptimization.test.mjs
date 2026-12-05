import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=path=>
 readFileSync(new URL('../'+path,import.meta.url),'utf8')

test('PIPO navigation does not import the full conversation engine',()=>{
 for(const file of ['BottomNav','Sidebar']){
  const source=read('src/components/'+file+'.jsx')
  assert.match(source,/from '\.\/PipoAvatar'/)
  assert.doesNotMatch(source,/from '\.\/PipoPanel'/)
 }

 assert.match(
  read('src/components/PipoAvatar.jsx'),
  /pipo-avatar\.webp/
 )
})

test('heavy secondary routes load on demand',()=>{
 const app=read('src/App.jsx')

 assert.ok(app.includes(
  "const PipoPanel = lazy(() => import('./components/PipoPanel'))"
 ))

 for(const name of [
  'MiDinero',
  'Recordatorios',
  'Historial',
  'Ajustes'
 ]){
  assert.ok(app.includes(
   `const ${name} = lazy(() => import('./pages/${name}'))`
  ))

  assert.ok(!app.includes(`import ${name} from`))
 }

 assert.match(app,/Suspense fallback=/)
})

test('application shell is scoped to authenticated account',()=>{
 const app=read('src/App.jsx')

 assert.ok(app.includes(
  "<AppShell key={user?.id||'guest'}/>"
 ))
})