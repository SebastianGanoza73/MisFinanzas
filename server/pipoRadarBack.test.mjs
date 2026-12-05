import test from 'node:test'
import assert from 'node:assert/strict'
import {bindRadarBack} from '../src/lib/radarBack.mjs'
test('Radar consumes native back and returns to Inicio',()=>{
  const target=new EventTarget();let calls=0
  const dispose=bindRadarBack(target,()=>calls++)
  assert.equal(target.dispatchEvent(new Event('glacio:android-back',{cancelable:true})),false)
  assert.equal(calls,1)
  dispose()
  assert.equal(target.dispatchEvent(new Event('glacio:android-back',{cancelable:true})),true)
  assert.equal(calls,1)
})
test('ignores noncancelable and unrelated events',()=>{
  const target=new EventTarget();let calls=0
  const dispose=bindRadarBack(target,()=>calls++)
  target.dispatchEvent(new Event('glacio:android-back'))
  target.dispatchEvent(new Event('other',{cancelable:true}))
  assert.equal(calls,0);dispose()
})
