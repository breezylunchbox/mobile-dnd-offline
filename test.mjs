import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const game=vm.runInNewContext(readFileSync(new URL('engine.js',import.meta.url),'utf8')+'\nOGT');
const make=seed=>game.createCampaign({name:'Test',class:'Wanderer',seed});
assert.equal(JSON.stringify(make(5).world),JSON.stringify(make(5).world));
assert.ok(new Set(Array.from({length:20},(_,i)=>make(i).world.sites.town.name)).size>2);
for(let seed=0;seed<25;seed++){
 let s=make(seed);const move=(action,r=20)=>game.resolve(s,action,()=>r);
 const w=s.world,q=w.quest;const choice=i=>move(game.choices(s)[i][1]);
 assert.notEqual(move('Ask '+w.npcs.patron.name+' about the reward').narration,move('Ask '+w.npcs.patron.name+' why').narration);
 choice(1);assert.ok(q.foundClue);assert.ok(s.skills.Investigation.progress>0);
 choice(2);assert.equal(w.location,'wild');
 move('Cross the obstacle',1);assert.equal(q.crossed,false);
 move('Ask '+w.npcs.guide.name+' for help');assert.equal(q.crossed,true);
 choice(0);assert.equal(w.location,'ruin');
 if(seed%2){choice(1);assert.ok(q.cleared)}else{choice(0);assert.ok(s.enemy);while(s.enemy)move('Strike',20);assert.ok(q.cleared)}
 choice(0);assert.ok(q.recovered);assert.ok(s.inventory.includes(q.relic));
 choice(0);assert.equal(w.location,'wild');
 choice(1);assert.equal(w.location,'town');
 choice(0);assert.ok(q.complete);assert.ok(!s.inventory.includes(q.relic));
 const saved=JSON.stringify(s);s=JSON.parse(saved);assert.ok(s.world.quest.complete);
 choice(0);assert.equal(s.world.chapter,1);assert.equal(s.world.location,'town');assert.ok(!s.world.quest.complete);
}
let s=make(19);let result=game.resolve(s,'dance on the table',()=>20);assert.match(result.note,/not understood/);assert.equal(s.world.location,'town');
s.stats.hp=30;game.resolve(s,'heal');assert.equal(s.stats.hp,36);assert.ok(!s.inventory.includes('Pale Moonlit Draught'));
const legacy={name:'Old',class:'Spellsword',stats:{hp:31,maxHp:36,level:3},inventory:['Keepsake'],flags:{rescued:true},turn:9,gold:17,relationships:{Greg:{score:3,note:'Friend'}}};
game.ensureProgress(legacy);assert.ok(legacy.world);assert.equal(legacy.gold,17);assert.equal(legacy.stats.hp,31);assert.equal(legacy.inventory[0],'Keepsake');assert.equal(legacy.relationships.Greg.score,3);
console.log('25 generated worlds, branching quests, stable seeds, checks, combat, progression, save/reload and migration passed.');
