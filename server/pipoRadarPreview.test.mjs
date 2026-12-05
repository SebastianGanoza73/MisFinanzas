import {test} from 'node:test'
import assert from 'node:assert/strict'
import {radarPreview,radarFilter} from '../src/lib/radarPreview.mjs'
const make=(kind,id,priority,progress=null)=>({kind,id,priority,progress,href:'/'+kind,title:id,detail:id})
test('mobile radar caps rows, groups repeated alerts and keeps priority order',()=>{
 const rows=[...Array.from({length:15},(_,i)=>make('reminder','r'+i,90)),make('budget','b',75),...Array.from({length:10},(_,i)=>make('goal','g'+i,70,100)),make('trend','t',60),make('weekly','w',20)]
 const result=radarPreview(rows)
 assert.equal(result.length,4);assert.equal(result[0].id,'group:payments');assert.match(result[0].title,/15/);assert.equal(result[2].id,'group:goals');assert.match(result[2].detail,/10 completadas/);assert.equal(rows.length,28)
})
test('single alert keeps original details and destination',()=>{const alert=make('goal','one',70,100);assert.deepEqual(radarPreview([alert]),[alert])})
test('full radar filters payments and retains every matching original alert',()=>{const rows=[make('payment','p',80),make('reminder','r',90),make('goal','g',70)];assert.deepEqual(radarFilter(rows,'payments'),rows.slice(0,2));assert.deepEqual(radarFilter(rows,'all'),rows)})
test('grouped goals separate completed and near-completion; no synthetic progress',()=>{const [a]=radarPreview([make('goal','done',70,100),make('goal','near',50,94)]);assert.match(a.detail,/1 completada · 1 cerca/);assert.equal(a.progress,null);assert.equal(a.href,'/radar-financiero?tipo=goal')})
