import test from 'node:test'
import assert from 'node:assert/strict'
import {backDestination,rememberRoute,bindAndroidBack,ANDROID_BACK_EVENT,dispatchAndroidBack,installBackBridge,registerBackHandler,BACK_BUILD} from '../src/lib/androidBack.mjs'
const history=(...paths)=>new Map(paths.map((p,i)=>[i,p]))
test('root exits, even if previous route exists',()=>assert.deepEqual(backDestination('/',2,history('/','/pipo','/'),true),{kind:'exit'}))
test('settings goes to actual previous route',()=>assert.deepEqual(backDestination('/ajustes',2,history('/','/cuentas','/ajustes'),true),{kind:'history',delta:-1}))
test('Radar opened from a fresh page goes home',()=>assert.deepEqual(backDestination('/radar-financiero',0,history('/radar-financiero'),true),{kind:'route',to:'/'}))
test('PIPO goes to actual previous screen',()=>assert.deepEqual(backDestination('/pipo',2,history('/','/historial','/pipo'),true),{kind:'history',delta:-1}))
test('does not cross auth boundary',()=>assert.deepEqual(backDestination('/cuentas',1,history('/login','/cuentas'),true),{kind:'route',to:'/'}))
test('unauthed route never enters protected history',()=>assert.deepEqual(backDestination('/cuentas',1,history('/','/cuentas'),false),{kind:'route',to:'/login'}))
test('login and recovery routes',()=>{assert.deepEqual(backDestination('/login',0,new Map(),false),{kind:'exit'});assert.deepEqual(backDestination('/forgot-password',0,new Map(),false),{kind:'route',to:'/login'})})
test('fallback parents for analysis and export',()=>{assert.equal(backDestination('/balance-mensual',0,new Map(),true).to,'/mi-dinero');assert.equal(backDestination('/exportar',0,new Map(),true).to,'/ajustes')})
test('skip repeated same-route history',()=>assert.deepEqual(backDestination('/pipo',3,history('/','/historial','/pipo','/pipo'),true),{kind:'history',delta:-2}))
test('unknown entries not traversed',()=>assert.deepEqual(backDestination('/pipo',3,new Map([[1,'/cuentas'],[3,'/pipo']]),true),{kind:'route',to:'/'}))
test('push removes abandoned forward history',()=>{const h=history('/','/cuentas','/ajustes');rememberRoute(h,1,'/pipo','PUSH');assert.deepEqual([...h],[[0,'/'],[1,'/pipo']])})
test('replace updates current route and pop retains forward history',()=>{const h=history('/','/cuentas','/ajustes');rememberRoute(h,1,'/pipo','REPLACE');rememberRoute(h,0,'/','POP');assert.equal(h.get(2),'/ajustes');assert.equal(h.get(1),'/pipo')})
test('native event consumed only if handled; cleanup works',()=>{const t=new EventTarget();let count=0;const off=bindAndroidBack(t,()=>{count++;return true});assert.equal(t.dispatchEvent(new Event(ANDROID_BACK_EVENT,{cancelable:true})),false);off();assert.equal(t.dispatchEvent(new Event(ANDROID_BACK_EVENT,{cancelable:true})),true);assert.equal(count,1)})
test('root exit leaves event unhandled; errors fail closed',()=>{const t=new EventTarget();const off=bindAndroidBack(t,()=>false);assert.equal(t.dispatchEvent(new Event(ANDROID_BACK_EVENT,{cancelable:true})),true);off();bindAndroidBack(t,()=>{throw Error('navigation')});assert.equal(t.dispatchEvent(new Event(ANDROID_BACK_EVENT,{cancelable:true})),false)})

test('native acknowledgement distinguishes ready, handled and exit',()=>{
 const t=new EventTarget();assert.equal(dispatchAndroidBack(t),'not-ready');t.__glacioGlobalBackReady=true;
 const off=bindAndroidBack(t,()=>true);assert.equal(dispatchAndroidBack(t),'handled');off();
 const exit=bindAndroidBack(t,()=>false);assert.equal(dispatchAndroidBack(t),'exit');exit();
 t.__glacioGlobalBackReady=false;assert.equal(dispatchAndroidBack(t),'not-ready');
})
test('native acknowledgement fails closed on handler exception',()=>{
 const t=new EventTarget();t.__glacioGlobalBackReady=true;bindAndroidBack(t,()=>{throw Error('test')});assert.equal(dispatchAndroidBack(t),'handled');
})

test('bridge exists before React and fails closed until handler registers',()=>{
 const t={};installBackBridge(t);assert.equal(t.__glacioBackBuild,BACK_BUILD);assert.equal(t.__glacioDispatchBackV2(),'not-ready')
 const off=registerBackHandler(t,()=>true);assert.equal(t.__glacioDispatchBackV2(),'handled');off();assert.equal(t.__glacioDispatchBackV2(),'not-ready')
})
test('bridge does not depend on platform detection',()=>{
 for(const t of [{},{Capacitor:{getPlatform:()=> 'web'}},{Capacitor:{getPlatform:()=> 'android'}}]){
  installBackBridge(t);registerBackHandler(t,()=>false);assert.equal(t.__glacioDispatchBackV2(),'exit')
 }
})
test('handler replacement and cleanup survive remount',()=>{
 const t={};installBackBridge(t);const old=registerBackHandler(t,()=>false);const current=registerBackHandler(t,()=>true);old();assert.equal(t.__glacioDispatchBackV2(),'handled');current();assert.equal(t.__glacioDispatchBackV2(),'not-ready')
})
test('direct handler exception cannot exit',()=>{const t={};installBackBridge(t);registerBackHandler(t,()=>{throw Error('test')});assert.equal(t.__glacioDispatchBackV2(),'error')})
