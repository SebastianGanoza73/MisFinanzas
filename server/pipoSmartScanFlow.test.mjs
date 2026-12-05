import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const scan=read('src/components/SmartScan.jsx'),panel=read('src/components/PipoPanel.jsx'),native=read('android/app/src/main/java/com/misfinanzas/app/ReceiptScanActivity.java'),back=read('src/components/AndroidNavigation.jsx');
test('scanner shortcut no longer closes PIPO route',()=>{assert.match(panel,/<PipoScanShortcut\/>/);assert.doesNotMatch(scan,/onClose\?\.\(\)/)});
test('internal OCR returns through activity stack; external share can launch MainActivity',()=>{assert.match(native,/publish\(d\);if\(owner==null\)\{Intent main=.*?startActivity\(main\);\}finish\(\);/s)});
test('review handles back locally, not route navigation, and blocks while working',()=>{assert.match(scan,/data-glacio-back="cancel"/);assert.match(scan,/onCancel=\{e=>\{e.preventDefault\(\);if\(!working.current\)close\(\)/);assert.match(back,/dialog.dataset.glacioBack!=='cancel'/)});
test('unknown receipt direction requires manual selection before saving',()=>{assert.match(scan,/useState\(draft.type\|\|''\)/);assert.match(scan,/\['ingreso','egreso'\]\.includes\(type\)/);assert.match(scan,/aria-pressed=\{type===value\}/)});
