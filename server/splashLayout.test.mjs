import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const css=readFileSync(new URL('../src/components/glacio-brand.css',import.meta.url),'utf8')
const jsx=readFileSync(new URL('../src/components/SplashScreen.jsx',import.meta.url),'utf8')
test('splash uses fixed viewport positioning without minimum viewport height',()=>{
 const block=css.match(/\n\.glacio-splash\s*\{([^}]+)\}/)[1]
 assert.match(block,/position:\s*fixed/);assert.match(block,/inset:\s*0/);assert.match(block,/min-height:\s*0/);assert.match(block,/overflow:\s*hidden/)
 assert.doesNotMatch(css,/100dvh/)
})
test('splash disables only its own document and dialog scrolling',()=>{
 assert.match(css,/html:has\(\.glacio-splash\), body:has\(\.glacio-splash\)\s*\{[^}]*overflow:\s*hidden/s)
 assert.match(css,/\.mf-session-lock:has\(> \.glacio-splash\)\s*\{[^}]*padding:\s*0;[^}]*overflow:\s*hidden/s)
})
test('splash keeps theme and reduced motion support',()=>{
 assert.match(jsx,/data-splash-theme=\{mode\}/);assert.match(jsx,/prefers-reduced-motion: reduce/)
 assert.match(css,/data-splash-theme="dark"/);assert.match(css,/prefers-color-scheme: dark/)
})
test('splash preserves artwork on wide screens and fills tall screens',()=>{
 assert.match(css,/object-fit:\s*contain/);assert.match(css,/max-aspect-ratio:\s*9\/16[^}]+object-fit:\s*cover/s)
})
