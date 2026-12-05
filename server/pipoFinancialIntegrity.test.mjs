import test from 'node:test'
import assert from 'node:assert/strict'
import {financialAnswer} from './pipoFinance.mjs'

const now=new Date('2026-12-05T15:00:00Z')
const db='https://db.example'
const owner='12345678-1234-1234-1234-123456789abc'

function movement(monto,tipo='egreso'){
 return {
  tipo,
  monto,
  categoria_id:'food',
  fecha:'2026-12-05'
 }
}

function fixture(moves,overrides={}){
 return {
  intent:'expenses',
  text:'Mis gastos este mes',
  userId:owner,
  supabaseUrl:db,
  anonKey:'sb_publishable_glacio_test_only',
  authorization:'Bearer test.token',
  now,

  fetchImpl:async(url,options)=>{
   const target=new URL(url)

   assert.equal(target.origin,db)

   assert.equal(
    target.searchParams.get('user_id'),
    'eq.'+owner
   )

   assert.equal(
    options.headers.Authorization,
    'Bearer test.token'
   )

   assert.equal(options.method,undefined)

   const table=target.pathname.split('/').at(-1)

   if(table==='movimientos'){
    return Response.json(moves)
   }

   if(table==='categorias'){
    return Response.json([
     {id:'food',nombre:'Comida'}
    ])
   }

   throw Error('Unexpected financial request')
  },

  ...overrides
 }
}

test('decimal amounts are added as exact integer cents',async()=>{
 const answer=await financialAnswer(
  fixture([
   movement('0.10'),
   movement(0.20),
   movement('0.01')
  ])
 )

 assert.match(answer,/S\/ 0\.31/)
})

test('invalid monetary values are rejected without rounding',async()=>{
 for(const value of [
  '',
  ' ',
  null,
  true,
  false,
  [],
  {},
  'NaN',
  'Infinity',
  '-Infinity',
  '0x10',
  '1e2',
  '1.001',
  10.999
 ]){
  await assert.rejects(
   financialAnswer(
    fixture([movement(value)])
   ),
   /Importe invalido/
  )
 }
})

test('negative and zero movement amounts are rejected',async()=>{
 for(const value of [
  -10,
  '-1.00',
  0,
  '0.00'
 ]){
  await assert.rejects(
   financialAnswer(
    fixture([movement(value)])
   ),
   /Importe invalido|Movimiento invalido/
  )
 }
})

test('unknown movement types cannot silently disappear from totals',async()=>{
 await assert.rejects(
  financialAnswer(
   fixture([
    movement('10.00'),
    movement('500.00','unknown')
   ])
  ),
  /Movimiento invalido/
 )
})

test('negative financial balance remains correctly formatted',async()=>{
 const answer=await financialAnswer(
  fixture([
   movement('100.00','ingreso'),
   movement('135.25','egreso')
  ],{
   intent:'monthly',
   text:'Resumen financiero'
  })
 )

 assert.match(
  answer,
  /Resultado: \*\*S\/ -35\.25\*\*/
 )
})

test('large safe totals preserve their final decimal digits',async()=>{
 // Synthetic boundary values to test JavaScript precision.
 const answer=await financialAnswer(
  fixture([
   movement('45035996273704.95'),
   movement('45035996273704.96')
  ])
 )

 assert.match(
  answer,
  /S\/ 90,071,992,547,409\.91/
 )
})

test('totals outside the safe integer range fail closed',async()=>{
 await assert.rejects(
  financialAnswer(
   fixture([
    movement('45035996273704.96'),
    movement('45035996273704.96')
   ])
  ),
  /Importe excesivo/
 )
})

test('empty financial history remains a legitimate zero result',async()=>{
 const answer=await financialAnswer(
  fixture([])
 )

 assert.match(answer,/S\/ 0\.00/)
 assert.match(answer,/No tienes gastos registrados/)
})