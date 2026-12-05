import test from 'node:test'
import assert from 'node:assert/strict'
import {cardBackground} from '../src/lib/cardContrast.mjs'
const contrast=hex=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return 1.05/(rgb.reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0)+.05)}
test('dark bank colors remain unchanged',()=>{assert.equal(cardBackground('#12634D'),'#12634d');assert.equal(cardBackground('#70127a'),'#70127a')})
test('bright custom colors are shaded for readable white text',()=>{for(const color of ['#ffffff','#aaff00','#f5a524','#00ff00','#ff0000','#00ffff','#669900'])assert.ok(contrast(cardBackground(color))>=4.5,color)})
test('invalid color falls back to brand green',()=>assert.equal(cardBackground('invalid'),'#12634d'))
