import test from'node:test';import assert from'node:assert';import{circuit,ledResistor}from'../logic.js';test('circuit',()=>{assert.equal(circuit(9,100,200,'series').total,300);assert.equal(ledResistor(5,2,20),150)})
import fs from'node:fs';
test('release fixes: inline logic, initial state, no stretched theme pill',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/#theme\{align-self:flex-start/);
 assert.doesNotMatch(html,/from'\.\/logic\.js'/);
 assert.match(html,/© Ronee Medhi/);
});
