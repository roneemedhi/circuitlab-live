import test from'node:test';import assert from'node:assert';import{circuit,ledResistor}from'../logic.js';test('circuit',()=>{assert.equal(circuit(9,100,200,'series').total,300);assert.equal(ledResistor(5,2,20),150)})
import fs from'node:fs';
test('release fixes: inline logic, initial state, no stretched theme pill',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/#theme\{align-self:flex-start/);
 assert.doesNotMatch(html,/from'\.\/logic\.js'/);
 assert.match(html,/© Ronee Medhi/);
});
test('maths preserved: parallel, current, power',()=>{
 assert.equal(circuit(9,220,330,'series').total,550);
 assert.equal(circuit(12,100,100,'parallel').total,50);
 assert.ok(Math.abs(circuit(9,220,330,'series').current-9/550)<1e-12);
 assert.equal(ledResistor(9,2,20),350);
});
test('invalid inputs never yield Infinity/NaN',()=>{
 assert.throws(()=>circuit(9,0,330,'series'),RangeError);
 assert.throws(()=>circuit(9,NaN,330,'parallel'),RangeError);
 assert.throws(()=>ledResistor(9,2,0),RangeError);
 assert.throws(()=>ledResistor(9,2,Infinity),RangeError);
});
test('theme/a11y fixes present',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/prefers-color-scheme: dark/);
 assert.match(html,/color-scheme:dark/);
 assert.match(html,/aria-pressed/);
 assert.match(html,/aria-live="polite"/);
 assert.match(html,/:focus-visible/);
 assert.match(html,/--secondary:#c4b5fd; --on-secondary:#1e1b4b/);
 assert.doesNotMatch(html,/button\.secondary\{background:var\(--ink\)\}/);
});
