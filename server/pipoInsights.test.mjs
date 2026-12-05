import test from 'node:test'
import assert from 'node:assert/strict'
import {parseInsights,progress,insightOpinion} from '../src/lib/pipoInsights.mjs'
import {financialAnswer} from './pipoFinance.mjs'
import {actionReceipt} from '../src/lib/pipoActions.mjs'
const data={movimientos:[{tipo:'ingreso',monto:100},{tipo:'egreso',monto:150,categoria_id:'a'},{tipo:'egreso',monto:20,categoria_id:'b'}],categorias:[{id:'a',nombre:'Tecnología'},{id:'b',nombre:'Comida'}],metas_ahorro:[{id:'g',nombre:'Viaje',monto_objetivo:200}],metas_progreso_v2:[{id:'g',reservado:50}],presupuestos_config:[],presupuestos_mensuales:[{monto:100}],presupuestos_categorias:[]}
const report=intent=>financialAnswer({intent,text:'este mes',userId:'u',supabaseUrl:'https://example.invalid',anonKey:'public',authorization:'Bearer test',now:new Date('2026-12-02T12:00:00Z'),fetchImpl:async url=>new Response(JSON.stringify(data[new URL(url).pathname.split('/').at(-1)]))})
test('monthly and category charts match backend totals',async()=>{const m=parseInsights(await report('monthly'));assert.equal(m.balance,-70);assert.equal(m.spent,170);assert.equal(m.categories[0].value,150);const c=parseInsights(await report('categories'));assert.equal(c.spent,170);assert.equal(c.categories.length,2)})
test('budget and goals meters are bounded',async()=>{const b=parseInsights(await report('budget'));assert.equal(b.limit,100);assert.equal(b.spent,170);assert.equal(progress(b.spent,b.limit),100);const g=parseInsights(await report('goals'));assert.equal(progress(g.goals[0].saved,g.goals[0].target),25);assert.equal(progress(0,0),0)})
test('individual totals and empty reports',async()=>{assert.equal(parseInsights(await report('expenses')).value,170);assert.equal(parseInsights(await report('income')).value,100);assert.equal(parseInsights('No tienes gastos registrados en diciembre de 2026. El total registrado es **S/ 0.00**.').value,0);assert.equal(parseInsights('Hola, soy PIPO'),null)})
test('new movement receipts preserve category and account',()=>{const text=actionReceipt({kind:'movement',tipo:'egreso'},{descripcion:'KFC',monto:20,fecha:'2026-12-02',categoryName:'Restaurantes',accountName:'Yape'});assert.match(text,/Categoría: Restaurantes\nCuenta: Yape$/)})


test('opinions summarize the snapshot in natural language',async()=>{
 const monthly=parseInsights(await report('monthly'))
 const budget=parseInsights(await report('budget'))
 const goals=parseInsights(await report('goals'))
 assert.match(insightOpinion(monthly),/positivo|ajustado|equilibrio/)
 assert.match(insightOpinion(budget),/presupuesto|disponibles|pasaste|justo/)
 assert.match(insightOpinion(goals),/meta|metas/)
})
