/* Riverbound: deterministic world generation, persistent locations and intent-driven turns. */
const SKILL_GROUPS={Exploration:['Perception','Investigation','Athletics','Dexterity','Stealth'],Combat:['Melee','Ranged'],'Lore & magic':['Arcana'],Conversation:['Insight','Persuasion']};
const CLASS_SKILLS={Spellsword:{strong:['Melee','Arcana'],weak:['Stealth','Insight']},'Grave Scholar':{strong:['Investigation','Arcana'],weak:['Athletics','Melee']},Wanderer:{strong:['Perception','Ranged','Stealth'],weak:['Arcana','Persuasion']},'Hedge Witch':{strong:['Arcana','Insight','Persuasion'],weak:['Melee','Ranged']}};
const CONTACTS={Greg:{name:'Greg',description:'A contact from your earlier adventure.'},Mira:{name:'Mira',description:'A contact from your earlier adventure.'},Ferryman:{name:'The Ferryman',description:'A contact from your earlier adventure.'}};
const pick=(a,r)=>a[Math.floor(r()*a.length)];
function seeded(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)>>>0;let t=Math.imul(x^(x>>>15),x|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const hash=x=>{let h=2166136261;for(const c of String(x))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const chooseSeed=()=>Math.floor(Math.random()*4294967296);
const worldData={
 town:['Larkfen','Harrowmere','Ashford Reach','Briarwick','Salt Hollow','Mothbridge'],
 wild:['Alder Causeway','Foxglove Flats','Windcut Moor','Sable Orchard','Heron Bank','Thornwood'],
 ruins:['The Glass Cistern','The Lantern Vault','The Hollow Observatory','The Iron Chapel','The Buried Mill','The Silent Beacon'],
 names:['Iona','Merrin','Tavin','Sable','Orla','Nessa','Auden','Rook','Fen','Lio','Bram','Elin'],
 roles:['cartographer','rope-maker','apothecary','retired courier','bell founder','ferry keeper'],
 relics:['a copper astrolabe','a sealed survey tube','a blue-glass lantern','a silver compass','an ivory ledger','a carved stone spindle'],
 motives:['an unpaid debt','a missing sibling','a disputed inheritance','a promise to a dying friend','the safety of the settlement','a fear of the approaching flood'],
 adversaries:['Marsh Warden','Ashbound Sentinel','Hollow Watcher','Mire Stalker','Lantern Thief','Salt Revenant'],
 weather:['A thin rain darkens the stone.','Mist gathers low enough to hide your boots.','The wind carries the smell of crushed herbs.','Pale light filters through a bank of grey cloud.','The air tastes of salt and cold iron.','Water drips in a slow rhythm from the rafters.'],
 clues:['a scratched route marker','a torn page of a survey','a wax impression of a seal','a scrap of embroidered cloth','a set of fresh bootprints','a broken brass instrument'],
 hazards:['a flooded stair','a broken footbridge','a narrow ledge','a jammed iron gate','a bank of sinking mud','a loose stone arch']
};
function generateWorld(seed,chapter=0,prior=null){
 const r=seeded(hash(seed+':'+chapter));const town=pick(worldData.town,r),wild=pick(worldData.wild,r),ruin=pick(worldData.ruins,r);
 const names=[...worldData.names]; const take=()=>names.splice(Math.floor(r()*names.length),1)[0];
 const patron=take(),guide=take(),enemy=pick(worldData.adversaries,r),relic=pick(worldData.relics,r);
 const role=pick(worldData.roles,r), motive=pick(worldData.motives,r), clue=pick(worldData.clues,r), hazard=pick(worldData.hazards,r);
 const npcs={patron:{name:patron,description:'A '+role+' troubled by '+motive+'.',role,motive,location:'town'},guide:{name:guide,description:'A local guide who has seen the road change.',role:'guide',motive:'keeping travelers alive',location:'wild'}};
 const sites={town:{name:town,kind:'Settlement',neighbors:['wild'],detail:pick(['A crooked row of shuttered shops surrounds a stone well.','Fishing nets hang from eaves over a narrow market street.','A low inn stands beside a flooded square.'],r)},wild:{name:wild,kind:'Wilderness',neighbors:['town','ruin'],detail:pick(['Reeds bow against a channel of black water.','Old boundary stones rise through the grass.','The road dwindles to a track of broken slate.'],r),hazard},ruin:{name:ruin,kind:'Ruin',neighbors:['wild'],detail:pick(['A vault of damp stone breathes cool air into the open.','A roofless hall exposes a row of weathered plinths.','A narrow passage leads into the foundations of a forgotten building.'],r)}};
 return {version:1,seed,chapter,location:'town',sites,npcs,quest:{relic,clue,enemy,known:false,foundClue:false,crossed:false,cleared:false,recovered:false,complete:false},visits:{town:1},topics:{},history:[],weather:pick(worldData.weather,r),prior};
}
function describe(w){const p=w.sites[w.location],q=w.quest,n=w.npcs;const loc=w.location;
 return p.detail+' '+w.weather+'\n\n'+(loc==='town'?(q.complete?'The market has reopened. A new road awaits you.':q.recovered?n.patron.name+' waits beside the well, searching your face.':n.patron.name+', a '+n.patron.role+', watches the road. “I need someone to find '+q.relic+' before the waters rise.”'):loc==='wild'?(q.crossed?'The way to '+w.sites.ruin.name+' lies open.':n.guide.name+' stands near '+p.hazard+'. Beyond it, the old road leads to '+w.sites.ruin.name+'.'):q.recovered?'The chamber is empty except for the traces of your passage.':q.cleared?'A recess in the wall contains '+q.relic+'.':'A '+q.enemy.toLowerCase()+' guards a recess in the far wall.');}
const opening='Your road begins in the river country.';
// Only record events the rules establish this NPC witnessed or disclosed.
function rememberNPC(world, id, fact, turn) {
 world.npcMemory ??= {};
 (world.npcMemory[id] ??= {})[fact] = turn;
}
function npcFollowUp(state, id) {
 const world = state.world;
 const npc = world.npcs[id];
 const facts = world.npcMemory?.[id];
 const trust = state.relationships?.[id]?.score ?? 0;
 if (!npc || !facts) return null;
 if (id === 'patron' && !world.quest.recovered && !world.quest.complete &&
     facts.sawClue && facts.sharedMotive && !facts.discussedClue && trust >= 1) {
  return {kind:'patronClue', text:'Ask '+npc.name+' how the clue bears on '+npc.motive};
 }
 if (id === 'guide' && !world.quest.crossed && facts.sawFailedCrossing) {
  return {kind:'guideCrossing', text:trust < 0
   ? 'Ask '+npc.name+' for directions and promise to heed the safety warnings'
   : 'Ask '+npc.name+' to show you where your crossing went wrong'};
 }
 if (id === 'guide' && world.quest.crossed && facts.guidedCrossing &&
     !facts.sharedWarning && trust >= 1 && !world.quest.recovered) {
  return {kind:'guideWarning', text:'Ask '+npc.name+' what to watch for near the guard before pressing on'};
 }
 return null;
}
const OGT={
 skillGroups:SKILL_GROUPS,classSkills:CLASS_SKILLS,contacts:CONTACTS,
 generateWorld,
 createCampaign({name,class:role,seed=chooseSeed()}){return this.ensureProgress({name:name.trim()||'Traveler',class:role,stats:{hp:36,maxHp:36,level:3,xp:0},inventory:['Ashwood Bow','Iron Sideblade','Pale Moonlit Draught','Travel Rations'],flags:{},turn:0,gold:0,world:generateWorld(seed)});},
 ensureProgress(s){
  s.flags||={};s.stats||={hp:36,maxHp:36,level:3};s.stats.xp=Math.max(0,Number(s.stats.xp)||0);s.inventory||=[];s.skills||={};s.relationships||={};s.gold=Number(s.gold)||0;
  if(!s.world||s.world.version!==1){s.world=generateWorld(hash(s.name+':'+s.turn+':'+chooseSeed()),0,'Your earlier journey is recorded in the chronicle.');s.enemy=null;}
  for(const key of Object.values(SKILL_GROUPS).flat()){let v=s.skills[key]||{};s.skills[key]={rank:Math.max(0,Math.min(8,Math.floor(Number(v.rank)||0))),progress:Math.max(0,Math.floor(Number(v.progress)||0))};}
  return s;
 },
 contact(s,key){return s.world.npcs[key]||CONTACTS[key]||{name:key,description:'A contact from an earlier journey.'}},
 location(s){return this.ensureProgress(s).world.sites[s.world.location].name},
 intro(s){const w=this.ensureProgress(s).world;return (w.prior?w.prior+'\n\n':'')+describe(w);},
 skillBonus(s,key){this.ensureProgress(s);const p=CLASS_SKILLS[s.class]||{strong:[],weak:[]};return Math.min(8,(p.strong.includes(key)?5:p.weak.includes(key)?-1:2)+(s.skills[key]?.rank||0));},
 skillThreshold:rank=>4+rank*2,
 disposition:score=>score<=-2?'Hostile':score===-1?'Wary':score===0?'Uncertain':score===1?'Receptive':score===2?'Trusting':'Bonded',
 practice(s,key,success){if(this.skillBonus(s,key)>=8)return;const v=s.skills[key];if(!v)return;v.progress+=success?2:1;const t=this.skillThreshold(v.rank);if(v.progress>=t){v.progress-=t;v.rank++}},
 choices(s){
  const w=this.ensureProgress(s).world,q=w.quest,n=w.npcs;
  if(!s.stats.hp)return [['No roll','Recover']];
  if(s.enemy){
   const e=s.enemy,weapon=this.damageProfile(s,'Melee'), ranged=this.damageProfile(s,'Ranged');
   const rangedChoice=ranged.weapon!=='Thrown stone'?['Ranged','Shoot '+e.name+' with '+ranged.weapon+' to drive them away from the recess']:['Arcana','Cast a spell at '+e.name+' to open a path to '+q.relic];
   return [['Melee','Strike '+e.name+' with '+weapon.weapon+' to force a path toward '+q.relic],e.disarmed?rangedChoice:['Athletics','Disarm '+e.name+' to deprive them of their weapon and weaken their defenses'],['Persuasion','Persuade '+e.name+' to stand aside in exchange for safe passage']];
  }
  if(w.location==='town'){
   if(q.complete)return [['No roll','Travel to the next settlement'],['No roll','Rest at the inn'],['No roll','Talk to '+n.patron.name+' about the journey']];
   if(q.recovered)return [['No roll','Return the relic to '+n.patron.name+' and collect the promised reward'],['No roll','Ask '+n.patron.name+' about the reward'],['No roll','Rest at the inn']];
   const options = [];
   if (!q.known) options.push(['No roll', 'Ask '+n.patron.name+' why '+q.relic+' matters to them']);
   if (!q.foundClue) options.push(['Investigation', 'Search the market for '+q.clue+' and trace the missing relic']);
   options.push(['No roll', 'Travel to '+w.sites.wild.name+' to follow the road toward the ruins']);
   const followUp = npcFollowUp(s, 'patron');
   if (followUp) options.unshift(['No roll', followUp.text]);
   else if (q.known) options.push(['No roll', 'Ask '+n.patron.name+' about the reward']);
   if (q.foundClue) options.push(['No roll', 'Rest at the inn']);
   const lastAction = w.history.at(-1)?.action;
   const repeated = options.findIndex(([, action]) => action === lastAction);
   if (repeated !== -1 && options.length > 1) options.push(...options.splice(repeated, 1));
   return options;
  }
  if(w.location==='wild'){
   const remembersClue = q.foundClue && (s.campaignMemory || []).some(event =>
    event?.chapter === w.chapter && event.facts?.includes('foundClue'));
   const saferRoute = remembersClue
    ? 'Find a safer route around '+w.sites.wild.hazard+' using '+q.clue
    : 'Find a safer route around '+w.sites.wild.hazard;
   const followUp = npcFollowUp(s, 'guide');
   if(q.crossed) {
    const onward = ['No roll','Travel to '+w.sites.ruin.name+' and locate the missing relic'];
    const back = ['No roll','Return to '+w.sites.town.name+' with news of the crossing'];
    return followUp
     ? [['No roll',followUp.text],onward,back]
     : [onward,back,['No roll','Talk to '+n.guide.name+' about the guard']];
   }
   const cross = ['Athletics','Cross '+w.sites.wild.hazard+' to reach the road leading onward'];
   const investigate = ['Investigation',saferRoute];
   const routes = remembersClue ? [investigate, cross] : [cross, investigate];
   const guide = ['No roll',followUp?.text ?? 'Ask '+n.guide.name+' to show you a safe passage'];
   if (followUp) return [guide,...routes,['No roll','Return to '+w.sites.town.name]];
   return [...routes,guide,['No roll','Return to '+w.sites.town.name]];
  }
  return q.recovered?[['No roll','Return to '+w.sites.wild.name+' with the recovered relic'],['No roll','Search the chamber for signs of the guard’s purpose'],['No roll','Rest in the chamber']]:q.cleared?[['No roll','Take the relic from its recess and prepare to bring it home'],['No roll','Search the chamber for traces of the previous owner'],['No roll','Return to '+w.sites.wild.name]]:[['Melee','Attack the '+q.enemy+' to clear the way to the relic'],['Stealth','Sneak past the guard and reach the recess unseen'],['Persuasion','Negotiate with the guard for permission to reclaim the relic'],['No roll','Return to '+w.sites.wild.name]];
 },
 resolve(s,action,die=(sides=20)=>Math.floor(Math.random()*sides)+1){
  this.ensureProgress(s);const w=s.world,q=w.quest,n=w.npcs,p=s.stats,a=String(action).trim().toLowerCase();s.turn=(s.turn||0)+1;
  const rollDie=(sides,meta)=>Math.max(1,Math.min(sides,Math.floor(Number(die(sides,meta)))||1));
  const r=seeded(hash(w.seed+':'+w.chapter+':'+s.turn+':'+a+':'+(s.narrationRevision||0)));const vary=arr=>pick(arr,r);
  const say=(narration,roll='',extras={})=>{w.history.push({turn:s.turn,location:w.location,action:String(action).slice(0,200),result:narration.slice(0,240)});w.history=w.history.slice(-30);return {narration,roll,...extras}};
  const unrecognized=narration=>say(narration,'',{recognized:false,note:'That specific action was not understood by the offline rules.'});
  const contact=(id,delta,note)=>{const old=s.relationships[id]||{score:0};s.relationships[id]={score:Math.max(-2,Math.min(3,old.score+delta)),note}};
  const gainXP=amount=>{p.xp+=amount;while(p.xp>=p.level*15){p.xp-=p.level*15;p.level++;p.maxHp+=4;p.hp=Math.min(p.maxHp,p.hp+4)}};
  const check=(skill,dc,yes,no)=>{let b=this.skillBonus(s,skill),d=rollDie(20,{kind:'check',skill,dc,modifier:b}),ok=d+b>=dc;this.practice(s,skill,ok);gainXP(ok?3:1);return say(ok?yes():no(),skill+' • d20 '+d+' '+(b<0?'− '+Math.abs(b):'+ '+b)+' vs '+dc+' • '+(ok?'Success':'Failure'))};
  const move=dest=>{if(!w.sites[w.location].neighbors.includes(dest))return say('There is no direct road there. You can reach '+w.sites[w.sites[w.location].neighbors[0]].name+' from here.');if(dest==='ruin'&&!q.crossed)return say('The obstacle still blocks the route. '+n.guide.name+' may know another way.');w.location=dest;w.visits[dest]=(w.visits[dest]||0)+1;return say((w.visits[dest]>1?'You retrace your steps.':'You leave the familiar ground behind.')+'\n\n'+describe(w))};
  const defeat=()=>{q.cleared=true;s.enemy=null;s.gold+=6;s.flags.wins=(s.flags.wins||0)+1;gainXP(8)};
  if(!p.hp){p.hp=p.maxHp;s.enemy=null;w.location='town';return say('You awaken beneath a patched blanket in '+w.sites.town.name+'. Someone has bound your wounds. The road will wait.','Recovered • HP restored')}
  if(/\b(heal|drink|draught|potion|rations)\b/.test(a)){const item=/rations/.test(a)?'Travel Rations':'Pale Moonlit Draught';const i=s.inventory.indexOf(item);if(i<0)return say('You have no '+item.toLowerCase()+' left.');const gain=Math.min(10,p.maxHp-p.hp);if(!gain)return say('You are unhurt and keep the supplies.');p.hp+=gain;s.inventory.splice(i,1);return say('You take a moment to steady your breathing. The ache fades as you regain your strength.','+'+gain+' HP')}
  const attack=/\b(attack|strike|shoot|cast|fight|slash|stab|hit)\b/.test(a);
  if(!s.enemy&&w.location==='ruin'&&!q.cleared&&attack){const hp=12+w.chapter*2;s.enemy={name:q.enemy,hp,max:hp,ac:11+Math.min(4,w.chapter)}}
  if(s.enemy){
   let e=s.enemy;if(/\b(flee|escape|retreat|run away)\b/.test(a)){s.enemy=null;w.location='wild';return say('You withdraw along the old road, leaving the guard behind. '+describe(w))}
   const social=/\b(persuade|negotiate|convince|bargain|surrender|parley)\b/.test(a),disarm=/\b(disarm|grapple|wrestle)\b/.test(a),guard=!attack&&!social&&!disarm&&/\b(guard|defend|block|dodge)\b/.test(a);
   if(!attack&&!social&&!disarm&&!guard)return unrecognized(e.name+' keeps you within reach. You can try to disarm them, negotiate, defend, withdraw, or strike.');
   const skill=social?'Persuasion':disarm?'Athletics':/shoot/.test(a)?'Ranged':/cast/.test(a)?'Arcana':'Melee';
   const b=this.skillBonus(s,skill),dc=social?(e.hp<=e.max/2?10:14):disarm?13:e.ac;
   const d=guard?0:rollDie(20,{kind:'check',skill,dc,modifier:b}),hit=!guard&&d+b>=dc;
   let damage=0,damageRoll=null,profile=null;
   if(!guard)this.practice(s,skill,hit);
   const combat=[];
   let log=guard?'Guard • defense raised':skill+' • d20 '+d+' '+(b<0?'− '+Math.abs(b):'+ '+b)+' vs '+dc+' • '+(hit?'Success':'Failure'),beat='';
   if(social){
    combat.push({attacker:s.name,target:e.name,method:'Persuasion',roll:d,total:d+b,threshold:dc,hit,damage:0,effect:hit?'Negotiated safe passage':'Offer refused'});
    if(hit){q.cleared=true;q.peaceful=true;s.enemy=null;gainXP(8);return say(e.name+' studies your face, then lowers their weapon. “Take the relic. I will not stand in your way.” The recess is open, and you have settled the conflict without another blow.',log,{combat})}
    beat=e.name+' refuses your offer and tightens their grip.';
   }else if(disarm){
    if(hit&&!e.disarmed){e.disarmed=true;e.ac=Math.max(6,e.ac-2)}
    combat.push({attacker:s.name,target:e.name,method:'Athletics',roll:d,total:d+b,threshold:dc,hit,damage:0,effect:hit?'Weapon knocked away; defense reduced':'Disarm failed'});
    beat=hit?'You twist the weapon from '+e.name+'’s grasp. It clatters across the stone, and their stance falters.':e.name+' braces against your attempt and wrenches free.';
   }else if(!guard){
    profile=this.damageProfile(s,skill);
    if(hit){damageRoll=rollDie(profile.sides,{kind:'damage',skill,weapon:profile.weapon,modifier:0,attackRoll:d,attackTotal:d+b,dc});damage=Math.min(e.hp,damageRoll);e.hp-=damage}
    log=skill+' • d20 '+d+' '+(b<0?'− '+Math.abs(b):'+ '+b)+' vs '+dc+' • '+(hit?'Hit '+damage+' • d'+profile.sides+' '+damageRoll:'Miss');
    combat.push({attacker:s.name,target:e.name,method:profile.weapon,roll:d,total:d+b,threshold:dc,hit,damage,damageRoll,damageSides:profile.sides});
    if(!e.hp){defeat();return say(e.name+' gives ground at last. You find six crowns by the fallen guard, and the recess is unobstructed.',log+' • Victory',{combat})}
    beat=hit?vary(['Your '+profile.weapon.toLowerCase()+' forces the guard back a pace.','The blow drives '+e.name+' away from the recess.']):vary(['Your attack passes harmlessly wide.','The guard twists clear at the last moment.']);
   }else beat='You brace yourself and watch for an opening.';
   const defense=guard?18:12,counter=rollDie(20,{kind:'enemy'}),enemyHit=counter>=defense,enemySides=e.disarmed?2:4,enemyDamage=enemyHit?rollDie(enemySides,{kind:'enemy-damage'}):0,loss=Math.min(p.hp,enemyHit?enemyDamage+1:0);
   combat.push({attacker:e.name,target:s.name,method:e.disarmed?'Unarmed counterstrike':'Counterstrike',roll:counter,total:counter,threshold:defense,hit:enemyHit,damage:loss,damageRoll:enemyHit?enemyDamage:null,damageSides:enemySides,damageModifier:1});p.hp-=loss;if(!p.hp)s.enemy=null;
   return say(beat+' '+(loss?'The counterstroke leaves you gasping.':'You keep clear of the answering strike.')+'\n\n'+(p.hp?e.name+(e.disarmed?' is now unarmed and vulnerable.':' remains between you and the relic.'):'Your knees buckle as the chamber fades.'),log+' • −'+loss+' HP',{combat})
  }
  const localNPC = w.location === 'town' ? 'patron' : w.location === 'wild' ? 'guide' : null;
  const followUp = localNPC && npcFollowUp(s, localNPC);
  if (followUp?.text.toLowerCase() === a) {
   if (followUp.kind === 'patronClue') {
    rememberNPC(w, 'patron', 'discussedClue', s.turn);
    contact('patron', 1, 'You took their reason for recovering the relic seriously.');
    return say(n.patron.name+' studies '+q.clue+' again. “You remembered why I need the relic. It concerns '+n.patron.motive+'. Take what you found to '+n.guide.name+' on the road. The guide can help you follow that trail without losing your footing.”');
   }
   if (followUp.kind === 'guideWarning') {
    rememberNPC(w, 'guide', 'sharedWarning', s.turn);
    return say(n.guide.name+' lowers their voice. “The guard distrusts strangers. If you speak, stay in sight and tell them what you came for. If you keep out of sight, wait until their attention turns away from the recess.”');
   }
   rememberNPC(w, 'guide', 'guidedCrossing', s.turn);
   q.crossed = true;
   contact('guide', 1, 'You paused to listen after the guide saw your crossing falter.');
   return say(n.guide.name+' points out where your footing gave way at '+w.sites.wild.hazard+'. “I saw you slip. Try the firmer ground beside it, and take your time. I want you across in one piece.” You follow the directions to firm ground.');
  }
  if(/\b(rest|sleep|camp)\b/.test(a)){if(w.location==='ruin'&&!q.cleared)return say('The guard is too close to rest safely.');p.hp=p.maxHp;return say('You settle somewhere sheltered. By the time you rise, the tension has gone from your limbs.','HP restored')}
  if(q.complete&&/next|new settlement|continue|journey/.test(a)&&w.location==='town'){
   const old=w.sites.town.name,chapter=w.chapter+1;for(const id of Object.keys(w.npcs)){if(s.relationships[id]){let key=w.npcs[id].name+' ('+old+')';s.relationships[key]=s.relationships[id];delete s.relationships[id]}}
   s.world=generateWorld(w.seed,chapter,'Previously you traveled through '+old+'.');return {narration:'You follow the road beyond '+old+'. By dusk, another settlement comes into view.\n\n'+describe(s.world),roll:''}
  }
  if(/\b(travel|return|go|walk|head|enter|leave|ride|explore)\b/.test(a)&&!(w.location==='town'&&q.recovered&&/relic|deliver|give/.test(a))){
   const dest=Object.keys(w.sites).find(k=>a.includes(w.sites[k].name.toLowerCase())||a.includes(k));if(dest&&dest!==w.location)return move(dest);
   if(/back|return|leave/.test(a)&&w.location!=='town')return move(w.location==='ruin'?'wild':'town');
   if(w.location==='town')return move('wild');if(w.location==='wild'&&q.crossed)return move('ruin');
  }
  if(w.location==='town'&&q.recovered&&!q.complete&&/\b(return|give|deliver|hand|offer)\b/.test(a)){q.complete=true;s.inventory=s.inventory.filter(x=>x!==q.relic);s.gold+=12;contact('patron',2,'You returned the missing relic.');gainXP(15);return say(n.patron.name+' unfolds the wrapping and holds '+q.relic+' to the light. “I thought I’d never see it again.”\n\nYou receive twelve crowns. The road leads on from '+w.sites.town.name+'.','Quest completed')}
  const talk=/\b(talk|ask|speak|question|tell|greet|persuade|negotiate|convince|help|chat)\b/.test(a);
  const search=/\b(search|inspect|look|listen|examine|investigate|read|study|observe|check|find)\b/.test(a);
  if(w.location==='town'){
   if(talk){const seen=w.topics.patron||0;w.topics.patron=seen+1;q.known=true;if(!seen)contact('patron',1,'You agreed to hear the request.');
    const asksReward = /reward|pay|money|crowns/.test(a);
    const asksMotive = /why|motive|family|reason/.test(a);
    if (!asksReward && asksMotive) rememberNPC(w, 'patron', 'sharedMotive', s.turn);
    const topic=asksReward?'“Twelve crowns on its return. I can give you no more.”':asksMotive?'“It concerns '+n.patron.motive+'. I would rather not explain it in the square.”':/clue|where|road|route|relic/.test(a)?'“Look for '+q.clue+' along '+w.sites.wild.name+'. '+n.guide.name+' knows the crossing.”':seen?'“The road has not grown safer since we last spoke. What else do you need to know?”':'“I entrusted '+q.relic+' to a traveler. It never reached me. Try '+w.sites.ruin.name+'.”';
    return say(n.patron.name+' '+vary(['sets aside a bundle of cord.','draws a careful breath.','glances toward the road.'])+' '+topic+'\n\n'+(q.recovered?'The relic weighs against your pack.':w.sites.wild.name+' lies beyond the last houses.'))}
   if(search)return check('Investigation',11,()=>{q.foundClue=true;rememberNPC(w, 'patron', 'sawClue', s.turn);return 'Between the market stalls you uncover '+q.clue+'. It points toward '+w.sites.ruin.name+'. '+n.patron.name+' recognizes the mark.'},()=> 'You find only the ordinary clutter of the market. '+n.patron.name+' suggests asking '+n.guide.name+' on the road.');
  }
  if(w.location==='wild'){
   if(talk){w.topics.guide=(w.topics.guide||0)+1;if(!q.crossed){q.crossed=true;rememberNPC(w, 'guide', 'guidedCrossing', s.turn);contact('guide',1,'You accepted a safer route.');return say(n.guide.name+' studies '+w.sites.wild.hazard+'. “There’s a way round it if you know where to put your feet.”\n\nFollowing the guide’s directions, you reach firm ground. '+w.sites.ruin.name+' lies ahead.')}return say(n.guide.name+' nods toward '+w.sites.ruin.name+'. “Be careful. The guard there does not trust strangers.”')}
   if(search||/\b(cross|climb|jump|swim|sneak|bridge|rope|pull)\b/.test(a)){const skill=search?'Investigation':/sneak/.test(a)?'Stealth':'Athletics';return check(skill,q.foundClue?10:13,()=>{q.crossed=true;return 'You make your way beyond '+w.sites.wild.hazard+'. At the far side, '+w.sites.ruin.name+' rises out of the mist.'},()=>{rememberNPC(w, 'guide', 'sawFailedCrossing', s.turn);return 'Your attempt falters at '+w.sites.wild.hazard+'. You step back before losing your footing. '+n.guide.name+' gestures toward another route.'})}
  }
  if(w.location==='ruin'){
   if(q.cleared&&!q.recovered&&/\b(take|grab|collect|recover|pick|relic|search)\b/.test(a)){q.recovered=true;s.inventory.push(q.relic);gainXP(5);return say('You lift '+q.relic+' from its recess. Beneath it the dust bears a perfectly clean outline.\n\nThe way home runs through '+w.sites.wild.name+'.','Item acquired')}
   if(!q.cleared&&(talk||/\b(sneak|hide|distract|stealth|slip)\b/.test(a)))return check(talk?'Persuasion':'Stealth',13,()=>{q.cleared=true;return talk?'The guard lowers its weapon. “Take what you came for. Leave the stone untouched.”':'You wait for the guard to turn, then pass behind a fallen pillar. The recess is within reach.'},()=> 'The guard catches your movement and blocks the recess. It has not yet attacked.');
   if(search)return say(q.cleared?'You examine the empty chamber and find nothing else of note.':'The recess holds '+q.relic+'. The guard watches you closely. You can try to distract it, speak to it, or fight.');
  }
  return unrecognized('You pause in '+w.sites[w.location].name+'. '+w.sites[w.location].detail+'\n\n'+(w.location==='town'?'You can speak with '+n.patron.name+', investigate the market, rest, or leave for '+w.sites.wild.name+'.':w.location==='wild'?'Try inspecting the trail, crossing the obstacle, speaking with '+n.guide.name+', or returning to town.':'The guard and the relic are the obvious points of interest. You can examine them, negotiate, sneak, or withdraw.'));
 }
};


OGT.damageProfile=function(s,skill){
 const items=s.inventory||[];
 if(skill==='Arcana')return {weapon:'Runic spark',sides:8};
 if(skill==='Ranged'){const bow=items.find(x=>/bow/i.test(x));return bow?{weapon:bow,sides:6}:{weapon:'Thrown stone',sides:4}}
 const sword=items.find(x=>/sideblade|sword|blade/i.test(x));return sword?{weapon:sword,sides:6}:{weapon:'Unarmed strike',sides:4};
};
OGT.checkpoint=function(state){
 const {messages,tab,created,autoRoll,...game}=state;
 const copy=JSON.parse(JSON.stringify(game));return copy;
};
OGT.preview=function(state,action,dice=[]){
 const copy=JSON.parse(JSON.stringify(this.checkpoint(state)));let count=0,request=null;const STOP={};
 try{this.resolve(copy,action,(sides,meta)=>{
  if(meta?.kind==='enemy'||meta?.kind==='enemy-damage')return 1;
  if(count<dice.length)return dice[count++];
  request={...meta,sides};count++;throw STOP;
 })}catch(error){if(error!==STOP)throw error}
 return {rolls:count,skill:request?.skill||null,request};
};
OGT.restore=function(state,index){
 const entry=state.messages[index];if(entry?.kind!=='player'||!entry.before)throw Error('Turn checkpoint unavailable');
 return {...JSON.parse(JSON.stringify(entry.before)),created:true,tab:'story',autoRoll:state.autoRoll,messages:state.messages.slice(0,index)};
};

