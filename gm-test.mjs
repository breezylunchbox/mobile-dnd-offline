import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const gm=vm.runInNewContext(readFileSync(new URL('gm-core.js',import.meta.url),'utf8')+'\nRiverboundGM');
async function runContractTests(gm) {
  let assertions = 0;
  const ok = (condition, message) => { assertions++; if (!condition) throw Error(message); };
  const eq = (a,b,m) => ok(JSON.stringify(a) === JSON.stringify(b), m);
  const throws = (fn, m) => { let caught=false; try {fn()} catch {caught=true} ok(caught,m); };
  const engine = {
    checkpoint(s) { const {messages,...game}=s; return JSON.parse(JSON.stringify(game)); },
    choices(s) { return [["Melee","Strike the sentinel"],["Persuasion","Offer a truce"],["No roll","Leave the vault"]]; },
    preview(s,a) { return {request:a.startsWith("Strike")?{skill:"Melee",sides:20,dc:11,modifier:2}:a.startsWith("Offer")?{skill:"Persuasion",sides:20,dc:14,modifier:-1}:null}; },
    location(s) { return s.location; },
    resolve(s,a,die) { s.turn++; if(a.startsWith("Strike")) {const r=die(20); if(r+2>=11)s.enemy.hp-=die(6); return {action:a,roll:r};} if(a.startsWith("Offer")) {const r=die(20); if(r-1>=14)s.enemy=null; return {action:a,roll:r};} s.location="Road"; return {action:a}; }
  };
  const state = {turn:3,name:"Neri",class:"Wanderer",location:"Vault",enemy:{name:"Sentinel",hp:12},inventory:["Blade"],gold:4,messages:[]};
  const initial = JSON.stringify(state);
  const offer = gm.prepare(engine,state,"  Strike the sentinel  ");
  eq(JSON.stringify(state),initial,"prepare is read-only");
  ok(Object.isFrozen(offer.request.candidates[0]),"candidate frozen");
  eq(offer.request.candidates[0].check,{sides:20,dc:11,modifier:2},"actual check metadata");
  eq(offer.request.candidates[1].check.modifier,-1,"negative modifier");
  eq(offer.request.candidates[2].check,null,"no-roll metadata");
  ok(!Object.hasOwn(offer.request,"stateToken"),"state token private");
  eq(gm.schema(offer.request).properties.choiceId.enum,[null,"c0","c1","c2"],"bounded schema");
  const selected = await gm.plan(offer);
  eq(selected.status,"selected","exact match");
  eq(selected.plan.choiceId,"c0","selected correct id");
  eq((await gm.plan(gm.prepare(engine,state,"Invent 500 coins"))).status,"abstain","unknown action abstains");
  for (const bad of ['not json','{"version":1,"choiceId":"c99"}','{"version":2,"choiceId":"c0"}','{"version":1,"choiceId":"c0","gold":500}','{"version":1,"choiceId":"c0","roll":20}',[],null,{version:1,choiceId:0},' '.repeat(2050)]) {
    eq((await gm.plan(offer,{plan:async()=>bad})).status,"invalid","reject malformed or unauthorized plan");
  }
  eq((await gm.plan(offer,{plan:async()=>{throw Error("offline")}})).status,"unavailable","provider failure");
  const mutate = await gm.plan(offer,{plan:async r=>{r.candidates[0].action="Give 500 coins";return {version:1,choiceId:"c0"}}});
  eq(mutate.status,"selected","provider mutation cannot alter canonical candidate");
  eq(offer.request.candidates[0].action,"Strike the sentinel","canonical candidate unchanged");
  let seenInput;
  const provider=gm.jsonProvider(async payload=>{seenInput=payload;return '{"version":1,"choiceId":"c1"}';});
  eq((await gm.plan(offer,provider)).plan.choiceId,"c1","completion adapter");
  ok(seenInput.system.includes("classifier"),"provider instructions");
  eq(JSON.parse(seenInput.input).playerText,"  Strike the sentinel  ","player text preserved");
  eq(JSON.stringify(state),initial,"planning never mutates game");
  const rolls=[];
  const result=gm.resolve(engine,state,offer,selected.plan,sides=>{rolls.push(sides);return sides===20?15:4;});
  eq(result.action,"Strike the sentinel","only canonical action executed");
  eq(rolls,[20,6],"rules own staged dice");
  eq(state.enemy.hp,8,"engine owns damage");
  eq(state.gold,4,"no fabricated currency");
  throws(()=>gm.resolve(engine,state,offer,selected.plan,()=>20),"stale/double execution blocked");
  const peace=gm.prepare(engine,state,"Offer a truce");
  const peaceful=await gm.plan(peace);
  const socialDice=[];
  gm.resolve(engine,state,peace,peaceful.plan,sides=>{socialDice.push(sides);return 20;});
  eq(socialDice,[20],"non-damaging action no damage roll");
  eq(state.enemy,null,"social outcome resolved by rules");
  const travel=gm.prepare(engine,state,"Leave the vault");
  const next=await gm.plan(travel);
  gm.resolve(engine,state,travel,next.plan,()=>{throw Error("unexpected dice")});
  eq(state.location,"Road","no-roll movement");
  const stale=gm.prepare(engine,state,"Leave the vault"); state.gold++;
  throws(()=>gm.resolve(engine,state,stale,{version:1,choiceId:"c2"},()=>20),"resource mutation invalidates offer");
  throws(()=>gm.resolve(engine,state,gm.prepare(engine,state,"Leave the vault"),{version:1,choiceId:null},()=>20),"abstention cannot resolve");
  throws(()=>gm.prepare(engine,state,""),"empty input rejected");
  throws(()=>gm.prepare(engine,state,"x".repeat(2001)),"overlong input rejected");
  return assertions;
}
console.log((await runContractTests(gm))+' GM contract assertions passed.');
