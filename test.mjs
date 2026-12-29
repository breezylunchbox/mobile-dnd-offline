import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const game=vm.runInNewContext(readFileSync(new URL('engine.js',import.meta.url),'utf8')+'\nOGT');
let s=game.createCampaign({name:'Test',class:'Wanderer'});
const move=(a,r=20)=>game.resolve(s,a,()=>r);
move('Attack',1);
assert.equal(s.enemy.hp,12);
s=JSON.parse(JSON.stringify(s));
move('Guard');
assert.equal(s.stats.hp,31);
move('Heal');
assert.equal(s.stats.hp,36);
assert.equal(s.inventory.length,3);
move('Shoot');
assert.equal(s.gold,6);
move('Attack');
assert.equal(s.stats.level,4);
move('Attack',1);
move('Flee');
assert.equal(s.enemy,null);
move('Open envelope');move('Listen');move('Descend');
assert.ok(s.flags.cellar);
for(let i=0;i<20;i++)move('rest');
assert.ok(s.turn>12);
s.stats.hp=1;move('Guard',1);move('Attack',12);
assert.equal(s.stats.hp,0);
move('Wake up');
assert.equal(s.stats.hp,s.stats.maxHp);

s=game.createCampaign({name:'Mira',class:'Wanderer'});
for(let step=0;step<4;step++){
 const options=game.choices(s);
 assert.equal(options.length,3);
 for(const [skill,label] of options.slice(0,2)){
  assert.match(move(label,1).roll,/Failure/);
  assert.match(game.resolve(structuredClone(s),label,()=>20).roll,/Success/);
 }
 assert.ok(!move(options[2][1]).roll);
}
assert.equal(s.gold,12);
assert.ok(s.flags.rescued);
