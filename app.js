const blank={tab:'story',created:false,name:'',class:'',messages:[],turn:0,stats:{hp:36,maxHp:36,level:3},inventory:[],flags:{},gold:0};
const $=q=>document.querySelector(q);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let warning='',busy=null,draft='',pending=null,editing=null;
const skippedModelNote = 'Continued with offline rules.';
let memorySource = 'campaign', memoryQuery = '';
const campaignTabs = ['story','character','inventory','menu','memories','summaries','quest'];
const tabStorageKey = 'ogtTab';
const rollStorageKey = 'ogtManualRoll';
const storyPageSize = 40;
let earlierStoryStart = null;

function storyStart() {
 let start = Math.min(earlierStoryStart ?? s.messages.length, Math.max(0, s.messages.length - storyPageSize));
 if (s.messages[start]?.kind === 'gm' && s.messages[start - 1]?.kind === 'player') start--;
 return start;
}
function load(){try{const raw=localStorage.getItem('ogtState');return raw?JSON.parse(raw):null}catch{warning='Save could not be read. It has not been overwritten.';return null}}
function loadTab(savedTab) {
 try {
  const tab = localStorage.getItem(tabStorageKey);
  if (campaignTabs.includes(tab)) return tab;
 } catch {}
 return campaignTabs.includes(savedTab) ? savedTab : 'story';
}
function writeCampaign(campaign) {
 localStorage.setItem('ogtState',JSON.stringify(campaign));
 // The new snapshot already includes the current tab.
 try { localStorage.removeItem(tabStorageKey); } catch {}
 if (!pending) {
  try { localStorage.removeItem(rollStorageKey); } catch {}
 }
}
function loadRoll(campaign) {
 if (!campaign.created) return null;
 try {
  const stored = JSON.parse(localStorage.getItem(rollStorageKey));
  if (stored?.version !== 1 || stored.checkpoint !== JSON.stringify(OGT.checkpoint(campaign))) return null;
  const {action,dice,rewindIndex,modelNote} = stored;
  if (typeof action !== 'string' || !action.trim() || action.length > 2000 ||
      !Array.isArray(dice) || dice.length > 1 ||
      (rewindIndex !== undefined && (!Number.isSafeInteger(rewindIndex) || rewindIndex < 0)) ||
      (modelNote !== undefined && typeof modelNote !== 'string')) return null;
  const base = rewindIndex === undefined ? campaign : OGT.restore(campaign,rewindIndex);
  // Only a staged damage roll has an already recorded die.
  if (dice.length && (!Number.isInteger(dice[0]) || dice[0] < 1 || dice[0] > 20)) return null;
  const {request} = OGT.preview(base,action,dice);
  return request && (!dice.length || request.kind === 'damage')
   ? {action,dice,rewindIndex,modelNote,request} : null;
 } catch { return null; }
}
function setRoll(next) {
 pending = next;
 try {
  if (next) {
   const {action,dice,rewindIndex,modelNote} = next;
   localStorage.setItem(rollStorageKey,JSON.stringify({
    version:1,checkpoint:JSON.stringify(OGT.checkpoint(s)),action,dice,rewindIndex,modelNote
   }));
  } else {
   localStorage.removeItem(rollStorageKey);
  }
 } catch {
  warning = next ? 'This roll could not be saved for reload.' : 'The canceled roll could reappear after reload.';
 }
 render();
 if (next) $('#roll-panel')?.scrollIntoView({block:'center'});
}
const saved=load();
let s=saved&&typeof saved==='object'?{...structuredClone(blank),...saved,stats:{...blank.stats,...saved.stats,hp:saved.stats?.hp??saved.stats?.HP??36,maxHp:saved.stats?.maxHp??saved.stats?.maxHP??36},flags:{...saved.flags},messages:Array.isArray(saved.messages)?saved.messages:[],inventory:Array.isArray(saved.inventory)?saved.inventory:[]}:structuredClone(blank);
if(s.flags.cellar&&!s.flags.scene&&!s.flags.rescued)s.flags.scene=2;
s.tab = s.created ? loadTab(s.tab) : 'story';
if(s.created){const migrated=!s.world;OGT.ensureProgress(s);if(migrated&&s.messages.length){s.messages.push({kind:'gm',text:OGT.intro(s),location:OGT.location(s),note:'Your earlier chronicle and character have been preserved.'});save()}}
pending = loadRoll(s);
function save(){try{writeCampaign(s);warning=''}catch{warning='Storage unavailable. Your adventure may not survive a reload.'}}
function provider(){try{const value=localStorage.getItem('ogtProvider');return ['ollama','aipaca'].includes(value)?value:'mock'}catch{return 'mock'}}
function autoRoll(){return s.autoRoll!==false}
function sceneLocation(){return OGT.location(s)}
function outcome(roll){return /Failure|Miss/.test(roll||'')?'Failure':/Success|Hit /.test(roll||'')?'Success':roll?'Resolved':'No roll'}
function prose(t){
 const names=[s.name,...Object.values(s.world?.npcs||{}).map(n=>n.name),s.world?.quest?.enemy,'Greg','Mira'].filter(Boolean).sort((a,b)=>b.length-a.length);
 const raw=String(t??'').replaceAll('esc(m.text) says.','Greg says.');
 const escapeRegex=x=>x.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
 const re=new RegExp('('+names.map(escapeRegex).join('|')+')','g');
 const highlight=x=>x.split(re).map(v=>names.includes(v)?'<strong>'+esc(v)+'</strong>':esc(v)).join('');
 return raw.split(/(“[^”]*”)/g).map(v=>v.startsWith('“')&&v.endsWith('”')?'<em>'+highlight(v)+'</em>':highlight(v)).join('');
}
function snapshot(){return {hp:s.stats.hp,level:s.stats.level,gold:s.gold||0,inventory:[...s.inventory],skills:structuredClone(s.skills||{}),relationships:structuredClone(s.relationships||{})}}
function changes(before,after){const result=[];for(const [key,label] of [['hp','HP'],['gold','crowns'],['level','level']]){let d=after[key]-before[key];if(d)result.push((d>0?'+':'')+d+' '+label)}const counts=a=>a.reduce((m,v)=>(m.set(v,(m.get(v)||0)+1),m),new Map());const b=counts(before.inventory),a=counts(after.inventory);for(const item of new Set([...b.keys(),...a.keys()])){const d=(a.get(item)||0)-(b.get(item)||0);if(d)result.push((d>0?'+':'')+d+' '+item)}for(const [key,v] of Object.entries(after.skills)){const old=before.skills[key]||{rank:0,progress:0};if(v.rank>old.rank)result.push(key+' improved to +'+OGT.skillBonus(s,key));else if(v.progress>old.progress)result.push(key+' +'+(v.progress-old.progress)+' practice')}for(const [key,v] of Object.entries(after.relationships)){const old=before.relationships[key];if(!old||old.score!==v.score)result.push(OGT.contact(s,key).name+': '+OGT.disposition(v.score))}return result}
function go(tab, roundIndex){
 if(!s.created)return;
 s.tab=tab;
 earlierStoryStart=roundIndex??null;
 try { localStorage.setItem(tabStorageKey,tab); } catch {}
 render();
 if(tab==='story'){
  const target=roundIndex==null?$('#latest'):$('#chronicle-'+roundIndex);
  target?.scrollIntoView({block:roundIndex==null?'end':'start'});
  if(roundIndex!=null)target?.focus({preventScroll:true});
 }else window.scrollTo(0,0);
}
function focusStory(id){
 const target = $('#'+id);
 target?.focus({preventScroll:true});
 target?.scrollIntoView({block:'start'});
}
async function awaitLocalModel(response, signal) {
 let onAbort;
 const cancelled = new Promise((_, reject) => {
  onAbort = () => reject(signal.reason);
  signal.addEventListener('abort',onAbort,{once:true});
 });
 try {
  return await Promise.race([response,cancelled]);
 } finally {
  signal.removeEventListener('abort',onAbort);
 }
}
async function interpretAndSend(playerText){
 const action=playerText.trim();
 if(!action||busy||pending||!s.created)return;
 if(provider()==='mock')return send(action);
 const offer=RiverboundGM.prepare(OGT,s,action);
 if(offer.request.candidates.some(candidate=>candidate.action===action))return send(action);
 const campaign=s;
 const controller = new AbortController();
 const {signal} = controller;
 busy = {stage:'planning',controller};
 render();
 let result;
 try {
  result = await awaitLocalModel(RiverboundGM.plan(offer,RiverboundGM.jsonProvider(
   request=>OGTModel[provider()].complete({...request,signal})
  )),signal);
 } catch {
  result = {status:'unavailable'};
 } finally {
  busy = null;
 }
 if(s!==campaign)return;
 if(JSON.stringify(OGT.checkpoint(s))!==offer.stateToken){render();return}
 if(signal.aborted)return send(action,{modelNote:skippedModelNote});
 const candidate=offer.request.candidates.find(choice=>choice.id===result.plan?.choiceId);
 if(!candidate)return send(action,{modelNote:result.status==='unavailable'?'Local model unavailable. Offline rules used.':''});
 if(!confirm('Resolve this action?\n\n'+candidate.action)){render();return}
 return send(candidate.action);
}
async function send(action=draft,options={}){
 action=String(action??'').trim();if(!action||busy||!s.created)return;
 if(pending&&!options.confirmed)return;
 if(!autoRoll()&&!options.confirmed){
  const preview=OGT.preview(s,action);
  if(preview.request){draft='';setRoll({action,request:preview.request,dice:[],modelNote:options.modelNote});return}
 }
 pending=null;editing=null;earlierStoryStart=null;
 const campaign=s,before=snapshot(),checkpoint=OGT.checkpoint(s),at=sceneLocation(),dice=[];
 const die=(sides=20)=>{const d=Math.max(1,Math.min(sides,options.dice?.[dice.length]??(1+Math.floor(Math.random()*sides))));dice.push(d);return d};
 const result=OGT.resolve(s,action,die);
 RiverboundGM.remember(checkpoint,s);
 const memory = recordRoundMemory(checkpoint, s, action, result.narration);
 const reply={kind:'gm',text:result.narration,roll:result.roll||'',combat:result.combat||[],location:sceneLocation(),changes:changes(before,snapshot()),note:[options.modelNote,result.note].filter(Boolean).join(' ')};
 s.messages.push({kind:'player',text:action,location:at,outcome:outcome(reply.roll),before:checkpoint,dice,rulesVersion:2,memory},reply);
 const checkpoints=s.messages.filter(m=>m.before);if(checkpoints.length>100)delete checkpoints[0].before;
 const replyId = 'chronicle-'+(s.messages.length-1);
 const controller = !options.modelNote && result.recognized!==false && provider()!=='mock' ? new AbortController() : null;
 draft='';
 busy = controller && {stage:'narration',controller};
 save();render();
 focusStory(replyId);
 if(!controller)return;
 const {signal} = controller;
 let streamedNarration = '';
 try {
  const text = await awaitLocalModel(OGTModel[provider()].narrate({
   player: {name:s.name, archetype:s.class, identity:s.identity},
   past: {
    milestones:RiverboundGM.recall(checkpoint),
    priorRounds:RiverboundGM.recallRounds(s,action,s.turn)
   },
   currentTurn: {
    action, chapter:s.world.chapter, from:at, to:reply.location,
    resolved: {narration:result.narration, roll:reply.roll, combat:reply.combat, changes:reply.changes}
   }
  }, partial=>{
   if(signal.aborted)return;
   streamedNarration = partial;
   const node = $('#'+replyId+' .narration');
   if(node)node.textContent=partial;
  }, signal),signal);
  if(signal.aborted)throw signal.reason;
  if(typeof text==='string'&&text.trim())reply.text=text;else throw Error('Empty response');
 } catch {
  if (signal.aborted) {
   reply.note = skippedModelNote;
  } else if (streamedNarration.trim()) {
   reply.text = streamedNarration;
   reply.note = 'Local narration was interrupted.';
  } else {
   reply.note = 'Local model unavailable; rules narration used.';
  }
 }
 finally {
  busy = null;
  if (s === campaign) {
   const focused = document.activeElement?.id;
   save();
   render();
   const returnFocus = focused === 'continue-with-rules' ? 'turn-actions' : focused;
   if (returnFocus === replyId || returnFocus === 'turn-actions') $('#'+returnFocus)?.focus({preventScroll:true});
  }
 }
}
function toggleAuto(){s.autoRoll=!autoRoll();save();render()}
function rewind(index,action,regenerate=false){
 if(busy||pending)return;
 const entry=s.messages[index];if(!entry?.before||regenerate&&entry.rulesVersion!==2)return;
 if(s.messages.length>index+2&&!confirm('Return to this turn? All later actions and their consequences will be removed.'))return;
 const dice=regenerate?entry.dice:undefined,revision=(s.narrationRevision||0)+1;
 const restored=OGT.restore(s,index);
 if(!regenerate&&!autoRoll()){const preview=OGT.preview(restored,action);if(preview.request){editing=null;draft='';setRoll({action,request:preview.request,dice:[],rewindIndex:index});return}}
 s=restored;if(regenerate)s.narrationRevision=revision;
 draft='';editing=null;send(action,{confirmed:true,dice});
}
function roundMenu(m,i){
 const player=s.messages[i-1],canRedo=player?.kind==='player'&&!!player.before,canRegen=canRedo&&player.rulesVersion===2;
 return `<details class="round-menu"><summary aria-label="Turn options" title="Turn options">···</summary><div class="round-popover"><button type="button" data-edit-narration="${i}" ${busy||pending?'disabled':''}>Edit narration</button><button type="button" data-regen="${i-1}" ${!canRegen||busy||pending?'disabled':''}>Regenerate response</button><button type="button" data-edit-action="${i-1}" ${!canRedo||busy||pending?'disabled':''}>Edit action & replay</button><button type="button" data-auto="1">Auto-roll <span class="toggle ${autoRoll()?'on':''}">${autoRoll()?'On':'Off'}</span></button>${!canRedo?'<small>Replay is unavailable for this entry.</small>':!canRegen?'<small>This turn uses earlier dice rules. Edit and replay is available.</small>':''}</div></details>`;
}
function editor(){
 if(!editing)return '';
 const m=s.messages[editing.index];if(!m)return '';
 return `<form id="edit-form" class="turn-editor"><label for="edit-text">${editing.type==='action'?'Edit your action':'Edit narration'}</label><textarea id="edit-text" rows="5" maxlength="${editing.type==='action'?2000:20000}" required>${esc(m.text)}</textarea><p class="label">${editing.type==='action'?'Replays the turn from its saved state. Later turns will be removed.':'Changes the written chronicle only. Rolls and game state stay unchanged.'}</p><div class="edit-buttons"><button type="button" id="cancel-edit">Cancel</button><button type="submit" class="primary">${editing.type==='action'?'Replay':'Save'}</button></div></form>`;
}
function combatLog(m){
 if(!Array.isArray(m.combat)||!m.combat.length)return '';
 return `<div class="combat-log" aria-label="Combat summary">${m.combat.map(c=>`<div class="combat-event ${c.hit?'hit':'miss'}"><span class="combat-mark">${c.hit?'✦':'○'}</span><div><strong>${esc(c.attacker)}</strong> ${esc(c.method.toLowerCase())} against <strong>${esc(c.target)}</strong> <b>${c.effect?esc(c.effect):c.hit?'hit for '+c.damage+' damage':'missed'}</b><small>d20 ${c.roll} · total ${c.total} vs ${c.threshold}${c.damageRoll!=null?' · d'+c.damageSides+' '+c.damageRoll+(c.damageModifier?' + '+c.damageModifier:''):''}</small></div></div>`).join('')}</div>`;
}
const roles=[['Spellsword','A blade and a little forbidden magic.'],['Grave Scholar','Reads the traces that death leaves behind.'],['Wanderer','Patient with a bow, alert to the wild.'],['Hedge Witch','Knows the old names of things.']];

function matchAncestry(description){
 const known=[
  ['Human',/\bhumans?\b/i],['Elf',/\b(elf|elves|elven)\b/i],
  ['Dwarf',/\b(dwarf|dwarves|dwarven)\b/i],['Halfling',/\bhalflings?\b/i],
  ['Orc',/\borcs?\b/i],['Gnome',/\bgnomes?\b/i]
 ].filter(([,pattern])=>pattern.test(description));
 return known.length===1?known[0][0]:description?'Custom':'';
}
function matchClass(description){
 const text=description.toLowerCase();
 const signals=[
  ['Grave Scholar',/\b(necromanc\w*|undead|spirits?|ghosts?|scholars?|historians?|graves?)\b/],
  ['Hedge Witch',/\b(witch\w*|druids?|herbal\w*|healers?|shamans?|curses?|oracles?|wizards?|sorcer\w*)\b/],
  ['Spellsword',/\b(swords?\w*|blades?|knights?|fighters?|paladins?|warriors?|duelists?|armor\w*)\b/],
  ['Wanderer',/\b(rangers?|hunters?|archers?|scouts?|rogues?|thieves|track\w*|bows?)\b/]
 ];
 return signals.find(([,pattern])=>pattern.test(text))?.[0]||'Wanderer';
}
function setup(){return `<section class="card"><span class="eyebrow">A new journey</span><h1>Create your character</h1><form id="setup-form"><label for="name">Character name</label><input id="name" maxlength="60" value="Traveler" required><label for="heritage">Race or ancestry</label><input id="heritage" name="heritage" maxlength="120" placeholder="Describe any ancestry or lineage"><label for="appearance">Physical description</label><textarea id="appearance" name="appearance" rows="3" maxlength="500"></textarea><label for="backstory">Backstory</label><textarea id="backstory" name="backstory" rows="4" maxlength="1200"></textarea><label for="custom-class">Custom class</label><input id="custom-class" name="customClass" maxlength="240" placeholder="Describe your training and abilities"><fieldset><legend>Gameplay archetype</legend><label class="role"><input type="radio" name="role" value="auto" checked><span><b>Match automatically</b><small id="class-match" aria-live="polite">Suggested: Wanderer</small></span></label>${roles.map(([name,desc])=>`<label class="role"><input type="radio" name="role" value="${esc(name)}" ><span><b>${esc(name)}</b><small>${esc(desc)}</small><small class="role-skills"><span>Strong: ${esc(OGT.classSkills[name].strong.join(', '))}</span><span>Weak: ${esc(OGT.classSkills[name].weak.join(', '))}</span></small></span></label>`).join('')}</fieldset><button class="primary" type="submit">Begin adventure</button></form></section>`}
function rollPanel(){
 const r=pending.request,damage=r.kind==='damage',mod=r.modifier||0;
 return `<section id="roll-panel" class="roll-panel" aria-label="${damage?'Damage roll':'Skill check'}"><div class="dice-header"><span class="eyebrow">${damage?'Damage roll · '+esc(r.weapon):'Skill check · '+esc(r.skill)}</span><h3>${damage?'Roll damage':'Test your '+esc(r.skill.toLowerCase())}</h3></div><p>${esc(pending.action)}</p>${damage?`<div class="dice-prior">Hit confirmed: d20 ${r.attackRoll} · total ${r.attackTotal} vs ${r.dc}</div>`:`<div class="dice-metrics"><div><small>Difficulty</small><b>DC ${r.dc}</b></div><div><small>${esc(r.skill)} modifier</small><b class="${mod<0?'weak-skill':'strong-skill'}">${mod>=0?'+':''}${mod}</b></div><div><small>Needed</small><b>${Math.max(1,r.dc-mod)>20?'Impossible':Math.max(1,r.dc-mod)+'+'}</b></div></div>`}<button type="button" id="roll-now" class="dice-face-button" aria-label="Roll d${r.sides}"><span class="die-art die-${r.sides}"><span>d${r.sides}</span></span><strong>Roll d${r.sides}</strong></button><div class="roll-buttons"><button type="button" id="cancel-roll">Cancel</button></div></section>`;
}
function rollPending(){
 if(!pending)return;
 const p=pending,rolled=1+Math.floor(Math.random()*p.request.sides),dice=[...p.dice,rolled],base=p.rewindIndex!==undefined?OGT.restore(s,p.rewindIndex):s;
 const next=OGT.preview(base,p.action,dice);
 if(next.request){setRoll({...p,dice,request:next.request});return}
 if(p.rewindIndex!==undefined)s=base;
 send(p.action,{confirmed:true,dice,modelNote:p.modelNote});
}
function controls(){
 const choices=OGT.choices(s).slice(0,3),disabled=busy||pending;
 const skillClass=skill=>skill==='No roll'?'free':OGT.skillGroups.Combat.includes(skill)?'combat-skill':OGT.skillGroups['Lore & magic'].includes(skill)?'magic-skill':OGT.skillGroups.Conversation.includes(skill)?'social-skill':'explore-skill';
 return `<section id="turn-actions" class="composer" tabindex="-1" aria-labelledby="turn-actions-title"><div class="combat"><b>${s.stats.hp}/${s.stats.maxHp} HP</b> · ${s.gold||0} crowns <button type="button" class="auto-inline" data-auto="1">Auto-roll ${autoRoll()?'on':'off'}</button></div>
 ${s.enemy?`<div class="encounter"><div><b>${esc(s.enemy.name)}</b><small>${s.enemy.hp}/${s.enemy.max} HP · Defense ${s.enemy.ac}</small><progress aria-label="Enemy health" value="${s.enemy.hp}" max="${s.enemy.max}"></progress></div><div class="tactics"><button type="button" data-action="Guard" ${disabled?'disabled':''}>Guard</button><button type="button" data-action="Flee" ${disabled?'disabled':''}>Flee</button></div></div>`:''}
 <h2 id="turn-actions-title">What do you do?</h2>
 ${busy?`<div class="model-wait"><p role="status">${busy.stage==='planning'?'Interpreting your action…':'The narrator is writing…'}</p><button type="button" class="use" id="continue-with-rules">Continue with rules</button></div>`:pending?rollPanel():choices.map(([skill,x])=>{const r=OGT.preview(s,x).request;return `<button type="button" class="suggestion ${skillClass(skill)}" data-action="${esc(x)}"><span class="skill-title">${esc(r?.skill||'No roll')}${r?` <small>${r.modifier>=0?'+':''}${r.modifier} · DC ${r.dc}</small>`:''}</span><span class="action-text">${esc(x)}</span><span class="choice-arrow" aria-hidden="true">›</span></button>`}).join('')}
 <form id="action-form" class="input-row"><textarea id="action" rows="2" maxlength="2000" aria-label="Custom action" placeholder="Describe what you do…" ${disabled?'disabled':''}>${esc(draft)}</textarea><button id="send" type="submit" ${disabled?'disabled':''}>Send</button></form></section>`;
}
function story(){
 if(!s.messages.length){s.messages=[{kind:'gm',text:OGT.intro(s),location:sceneLocation()}];save()}
 const start = storyStart();
 const earlier = start ? '<button type="button" id="earlier-story" class="menu-row">Show earlier rounds</button>' : '';
 return `<div class="chapter"><span class="eyebrow">Riverbound chronicles</span><h1>Chapter ${s.world.chapter+1} · ${esc(s.world.sites.town.name)}</h1></div>${earlier}${s.messages.slice(start).map((m,offset)=>{const i=start+offset;return m.kind==='player'?`<article class="message player" id="story-entry-${i}" tabindex="-1"><div class="speaker"><span class="avatar">${esc(s.name.slice(0,1).toUpperCase())}</span><b>${esc(s.name)}</b><span class="status ${outcome(s.messages[i+1]?.roll).toLowerCase().replace(' ','-')}">${esc(m.outcome||outcome(s.messages[i+1]?.roll))}</span></div>${esc(m.text)}${editing?.index===i?editor():''}</article>`:`<article class="message gm" id="chronicle-${i}" tabindex="-1"><div class="scene"><div><span class="eyebrow">Chronicle</span><h2>${esc(m.location||'Earlier in the adventure')}</h2></div>${roundMenu(m,i)}</div><div class="narration">${prose(m.text)}</div>${editing?.index===i?editor():''}${combatLog(m)}${m.roll||m.changes?.length?`<div class="roll ${outcome(m.roll).toLowerCase()}">${m.roll?`<b>${esc(m.roll)}</b>`:''}${(m.changes||[]).map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}${m.note?`<small>${esc(m.note)}</small>`:''}</article>`}).join('')}${controls()}<div id="latest"></div>`;
}
function character(){
 OGT.ensureProgress(s);
 const groups=Object.entries(OGT.skillGroups).map(([group,skills])=>'<section class="skill-group"><h3>'+esc(group)+'</h3>'+skills.map(key=>{
 const v=s.skills[key],bonus=OGT.skillBonus(s,key),max=OGT.skillThreshold(v.rank),capped=bonus>=8;
 return '<div class="skill-row"><b class="skill-bonus '+(bonus>2?'strong-skill':bonus<2?'weak-skill':'')+'">'+(bonus>=0?'+':'')+bonus+'</b><span>'+esc(key)+'</span><progress aria-label="'+esc(key)+' practice" value="'+(capped?max:v.progress)+'" max="'+max+'"></progress><small>'+(capped?'Max':v.progress+'/'+max)+'</small></div>'
 }).join('')+'</section>').join('');
 const contacts=Object.entries(s.relationships).map(([key,v])=>'<details class="contact"><summary><b>'+esc(OGT.contact(s,key).name)+'</b><span class="disposition">'+esc(OGT.disposition(v.score))+'</span></summary><p>'+esc(OGT.contact(s,key).description)+'</p><p class="label">'+esc(v.note)+'</p></details>').join('');
 return '<section class="card character-summary"><span class="eyebrow">Character</span><h1>'+esc(s.name)+'</h1><p>'+esc(s.class)+' · Level '+s.stats.level+'</p>'+Object.entries({Ancestry:s.identity?.heritage,'Custom class':s.identity?.customClass,Appearance:s.identity?.appearance,Backstory:s.identity?.backstory}).filter(([,value])=>value).map(([label,value])=>'<p><b>'+label+'</b> '+esc(value)+'</p>').join('')+'<p>HP '+s.stats.hp+'/'+s.stats.maxHp+'</p><progress class="health" aria-label="Health" value="'+s.stats.hp+'" max="'+s.stats.maxHp+'"></progress><p>XP '+s.stats.xp+'/'+(s.stats.level*15)+'</p><progress aria-label="Experience" value="'+s.stats.xp+'" max="'+(s.stats.level*15)+'"></progress><p>'+ (s.gold||0)+' crowns</p><p class="label">'+esc(roles.find(r=>r[0]===s.class)?.[1]||'')+'</p></section><section class="card"><h2>Skills & practice</h2><p class="label">Checks train the skill used. Success earns 2 practice; failure earns 1. Higher bonuses require more practice.</p>'+groups+'</section><section class="card"><h2>Relationships</h2><p class="label">Your choices shape the people you meet.</p>'+contacts+'</section>'
}
function inventory(){return `<section class="card"><h1>Satchel</h1>${s.inventory.map(x=>`<div class="item"><span>${esc(x)}</span>${x.includes('Draught')?'<button class="use" data-use="Heal" '+(busy||!s.stats.hp?'disabled':'')+'>Drink</button>':x.includes('Letter')?'<button class="use" data-use="Read letter" '+(busy||!s.stats.hp?'disabled':'')+'>Read</button>':'<small>Carried</small>'}</div>`).join('')||'<p>Empty</p>'}</section>`}
function roundContacts(world, action, narration) {
 const text = (action + ' ' + narration).toLowerCase();
 return Object.entries(world?.npcs || {}).filter(([, npc]) =>
  typeof npc?.name === 'string' && npc.name && text.includes(npc.name.toLowerCase()));
}

function recordRoundMemory(before, after, action, narration) {
 const summary = String(narration || '').slice(0, 900);
 const contacts = new Map(roundContacts(before.world, action, summary));
 for (const [id, npc] of Object.entries(before.world?.npcs || {})) {
  if (after.world.chapter === before.world.chapter &&
      before.relationships?.[id]?.score !== after.relationships?.[id]?.score) contacts.set(id, npc);
 }
 return {
  round: after.turn,
  chapter: before.world.chapter,
  summary,
  contacts: Array.from(contacts, ([id, npc]) => ({
   source: before.world.chapter + ':' + id,
   name: npc.name,
   note: after.world.chapter === before.world.chapter &&
    before.relationships?.[id]?.score !== after.relationships?.[id]?.score
     ? after.relationships?.[id]?.note : undefined
  }))
 };
}

function completedRounds(state) {
 const entries = [];
 let round = 0;
 state.messages.forEach((message, index) => {
  const response = state.messages[index + 1];
  if (message?.kind !== 'player' || response?.kind !== 'gm') return;
  round = message.memory?.round ?? (Number.isInteger(message.before?.turn) ? message.before.turn + 1 : round + 1);
  const world = message.before?.world ?? state.world;
  const summary = message.memory?.summary ?? String(response.text || '').slice(0, 900);
  const contacts = message.memory?.contacts ?? roundContacts(world, message.text, summary).map(([id, npc]) =>
   ({source: world.chapter + ':' + id, name: npc.name}));
  const common = {round, action: message.text, location: response.location || message.location, summary};
  entries.push({...common, index:index+1, contacts, roll:response.roll, changes:response.changes || [], combat:response.combat || []});
 });
 return entries.reverse();
}

function memoryEntries(state) {
 return completedRounds(state).flatMap(({contacts, ...round}) => [
  {...round, source:'campaign'},
  ...contacts.slice().reverse().map(contact => ({...round, ...contact}))
 ]);
}

function questObjective(state) {
 const {location, sites, npcs, quest} = state.world;
 const {town, wild, ruin} = sites;
 if (!state.stats.hp) return 'Recover from your wounds before continuing.';
 if (quest.complete) return location === 'town'
  ? 'Follow the road to the next settlement when you’re ready.'
  : 'Make your way back to '+town.name+' to take the road to the next settlement.';
 if (quest.recovered) {
  if (location === 'ruin') return 'Retrace your steps through '+wild.name+' with '+quest.relic+'.';
  if (location === 'wild') return 'Head back to '+town.name+' with '+quest.relic+'.';
  return 'Give '+quest.relic+' to '+npcs.patron.name+' and collect your reward.';
 }
 if (location === 'town') {
  if (!quest.known && !quest.foundClue && !quest.crossed) return 'Speak with '+npcs.patron.name+' about the missing relic.';
  return 'Follow the road from '+town.name+' to '+wild.name+'.';
 }
 if (location === 'wild') {
  if (!quest.crossed) return 'Find a way past '+wild.hazard+'. '+npcs.guide.name+' may know a route.';
  return 'Continue to '+ruin.name+'.';
 }
 if (quest.cleared) return 'Collect '+quest.relic+' from the recess.';
 return 'Find a way past the guard to reach '+quest.relic+'.';
}

function questLog() {
 const {chapter, location, sites, quest} = s.world;
 const completed = [
  quest.known && 'Heard the patron’s request',
  quest.foundClue && 'Discovered '+quest.clue,
  quest.crossed && 'Opened the route through '+sites.wild.name,
  quest.cleared && 'Got past the guard',
  quest.recovered && 'Recovered '+quest.relic,
  quest.complete && 'Returned the relic and collected the reward'
 ].filter(Boolean);
 return `<section class="card quest-log"><button type="button" class="use" data-tab="menu">Back to Campaign</button>
  <h1>Quest Log</h1><p class="label">Chapter ${chapter+1} · ${esc(sites[location].name)}</p>
  <section class="quest-objective" aria-labelledby="quest-objective-title">
   <h2 id="quest-objective-title">Current objective</h2><p>${esc(questObjective(s))}</p>
  </section>
  <h2>Completed steps</h2>
  ${completed.length ? `<ul>${completed.map(step=>'<li>'+esc(step)+'</li>').join('')}</ul>` : '<p class="label">No steps completed yet.</p>'}
 </section>`;
}

function roundSummaries() {
 const rounds = completedRounds(s);
 return `<section class="card journal"><button type="button" data-tab="menu">Back to Campaign</button>
 <h1>Round Summaries</h1>
 ${rounds.map(round => `<details class="journal-round">
  <summary><span class="label">Round ${esc(round.round)} · ${esc(round.location || 'Chronicle')}</span>
  <strong>${esc(round.action)}</strong></summary>
  <p>${esc(round.summary)}</p>
  ${combatLog(round)}
  ${round.roll ? `<p class="label">${esc(round.roll)}</p>` : ''}
  ${round.changes.length ? `<ul>${round.changes.map(change => '<li>'+esc(change)+'</li>').join('')}</ul>` : ''}
  <button type="button" data-chronicle="${round.index}">Read in story</button>
 </details>`).join('') || '<p>Completed rounds will appear here.</p>'}</section>`;
}

function memoryResults(entries, source, query) {
 const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const matches = entries.filter(entry => {
  if (source === 'npc' ? !entry.name : entry.source !== source) return false;
  const text = ['Round ' + entry.round, entry.name, entry.location, entry.action, entry.summary, entry.note]
   .join(' ').toLowerCase();
  return terms.every(term => text.includes(term));
 });
 if (!matches.length) return '<p>No memories found.</p>';
 return matches.map(entry => `<article class="message gm"><p class="label">Round ${esc(entry.round)}${entry.name ? ' · ' + esc(entry.name) : ''}${entry.location ? ' · ' + esc(entry.location) : ''}</p><p><strong>${esc(entry.action)}</strong></p><p>${esc(entry.summary)}</p>${entry.note ? '<p class="label">' + esc(entry.note) + '</p>' : ''}</article>`).join('');
}

function memories() {
 const entries = memoryEntries(s);
 const contacts = new Map(entries.filter(entry => entry.name).map(entry => [entry.source, entry.name]));
 const sources = [['campaign', 'Campaign'], ['npc', 'All NPCs'], ...contacts];
 if (!sources.some(([id]) => id === memorySource)) memorySource = 'campaign';
 const recalled = RiverboundGM.recall(s).slice().reverse();
 return `<section class="card"><button type="button" data-tab="menu">Back to Campaign</button>
 <h1>Memories</h1>
 ${recalled.length ? `<details class="journal-round"><summary>Campaign milestones shared with the local model</summary>
 <ul>${recalled.map(event => `<li>Round ${esc(event.turn)} · ${esc(event.summary)}</li>`).join('')}</ul></details>` : ''}
 <label for="memory-source">Memory source</label>
 <select id="memory-source">${sources.map(([id, name]) => `<option value="${esc(id)}"${id === memorySource ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>
 <label for="memory-search">Search memories</label>
 <input id="memory-search" type="search" value="${esc(memoryQuery)}">
 <div id="memory-results">${memoryResults(entries, memorySource, memoryQuery)}</div></section>`;
}

function refreshMemoryResults() {
 $('#memory-results').innerHTML = memoryResults(memoryEntries(s), memorySource, memoryQuery);
}
document.addEventListener('change', event => {
 if (event.target.id === 'backup-file') {
  const file = event.target.files[0];
  event.target.value = '';
  if (file) restoreBackup(file);
  return;
 }
 if (event.target.id !== 'memory-source') return;
 memorySource = event.target.value;
 refreshMemoryResults();
});

const backupFormat = 'riverbound-chronicles';
const backupVersion = 1;

function downloadBackup() {
 const backup = JSON.stringify({format:backupFormat, version:backupVersion, campaign:s});
 const url = URL.createObjectURL(new Blob([backup], {type:'application/json'}));
 const link = document.createElement('a');
 link.href = url;
 link.download = 'riverbound-campaign-'+new Date().toISOString().slice(0,10)+'.json';
 link.click();
 setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function readBackup(text) {
 const backup = JSON.parse(text.replace(/^\uFEFF/, ''));
 if (backup?.format !== backupFormat) throw Error('Choose a Riverbound campaign backup.');
 if (backup.version !== backupVersion) throw Error('This backup version is unsupported.');
 const campaign = backup.campaign;
 const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
 const optional = (value, check) => value == null || check(value);
 const string = value => typeof value === 'string';
 const strings = value => Array.isArray(value) && value.every(string);
 const integer = value => Number.isSafeInteger(value);
 const whole = value => integer(value) && value >= 0;
 const world = w => record(w) && w.version === 1 && whole(w.seed) && whole(w.chapter) &&
  ['town','wild','ruin'].includes(w.location) &&
  ['town','wild','ruin'].every(id => record(w.sites?.[id]) &&
   string(w.sites[id].name) && string(w.sites[id].detail) && strings(w.sites[id].neighbors)) &&
  string(w.sites.wild.hazard) && record(w.npcs) &&
  ['patron','guide'].every(id => record(w.npcs[id])) &&
  Object.values(w.npcs).every(npc => record(npc) && string(npc.name)) &&
  record(w.quest) && ['relic','clue','enemy'].every(key => string(w.quest[key])) &&
  Array.isArray(w.history) && record(w.visits) && record(w.topics);
 const game = state => record(state) && string(state.name) && string(state.class) &&
  whole(state.turn) && record(state.stats) && whole(state.stats.hp) &&
  whole(state.stats.maxHp) && state.stats.maxHp > 0 && state.stats.hp <= state.stats.maxHp &&
  whole(state.stats.level) && state.stats.level > 0 &&
  optional(state.stats.xp, xp => whole(xp) && xp < state.stats.level * 15) &&
  strings(state.inventory) && record(state.flags) && optional(state.flags.wins, whole) &&
  optional(state.gold, whole) && optional(state.world, world) &&
  optional(state.skills, record) &&
  optional(state.relationships, ranks => record(ranks) &&
   Object.values(ranks).every(rank => record(rank) && integer(rank.score))) &&
  optional(state.campaignMemory, entries => Array.isArray(entries) &&
   entries.every(entry => record(entry) && optional(entry.facts, strings))) &&
  optional(state.enemy, enemy => record(enemy) && string(enemy.name) &&
   [enemy.hp,enemy.max,enemy.ac].every(whole));
 const combat = events => Array.isArray(events) && events.every(event =>
  record(event) && string(event.method) &&
  ['roll','total','threshold','damage','damageRoll','damageSides','damageModifier']
   .every(key => optional(event[key], integer)));
 const memory = item => record(item) && whole(item.round) && whole(item.chapter) &&
  string(item.summary) && Array.isArray(item.contacts) && item.contacts.every(contact =>
   record(contact) && string(contact.source) && string(contact.name) && optional(contact.note, string));
 const message = entry => record(entry) && ['player','gm'].includes(entry.kind) && string(entry.text) &&
  optional(entry.before, game) && optional(entry.combat, combat) &&
  optional(entry.changes, strings) && optional(entry.memory, memory) &&
  optional(entry.dice, rolls => Array.isArray(rolls) && rolls.every(whole)) &&
  optional(entry.roll, string);
 if (!game(campaign) || campaign.created !== true || !campaign.world ||
     !Array.isArray(campaign.messages) || !campaign.messages.every(message)) {
  throw Error('The backup is missing valid campaign data.');
 }
 return {...campaign, tab:'story'};
}

async function restoreBackup(file) {
 const initialState = s;
 const button = $('#restore-backup'), status = $('#backup-status');
 button.disabled = true;
 status.textContent = 'Reading backup…';
 try {
  let restored;
  try {
   if (file.size > 16 * 1024 * 1024) throw Error('The backup file is too large.');
   restored = readBackup(await file.text());
  } catch (error) {
   status.textContent = error instanceof SyntaxError ? 'The backup is not readable JSON.' : error.message;
   return;
  }
  try {
   const stored = localStorage.getItem('ogtState');
   if (s !== initialState || s.created || (stored !== null && JSON.parse(stored)?.created !== false)) {
    status.textContent = 'This browser already has a save. Open the backup in an empty profile.';
    return;
   }
   writeCampaign(restored);
  } catch {
   status.textContent = 'Could not save the backup. Check browser storage or try an empty profile.';
   return;
  }
  s = restored;
  warning = '';
  render();
  window.scrollTo(0,0);
 } finally {
  button.disabled = false;
 }
}

function backupRestore() {
 return `<section class="card"><button type="button" id="restore-backup" class="menu-row" aria-describedby="backup-status">Restore campaign backup</button>
 <input id="backup-file" type="file" accept=".json,application/json" hidden><p id="backup-status" role="status" class="label"></p></section>`;
}

function menu(){return `<section class="card"><h1>Campaign</h1><button type="button" data-tab="quest" class="menu-row">Quest Log <span>Current objective</span></button><button type="button" data-tab="memories" class="menu-row">Memories <span>People and events</span></button><button type="button" data-tab="summaries" class="menu-row">Round Summaries <span>Actions and outcomes</span></button><p>Victories: ${s.flags.wins||0}</p><button type="button" data-auto="1" class="menu-row">Auto-roll skill checks <span>${autoRoll()?"On":"Off"}</span></button><button id="mode" class="menu-row" ${busy?'disabled':''}>Narrator <span>${({ollama:'Local Ollama',aipaca:'Local AIPaca',mock:'Offline rules'})[provider()]}</span></button><p class="label">Procedural offline rules generate a seeded world with persistent choices. They interpret common actions, but are not a language model. Local narrators require a running service.</p>${provider()==='aipaca'?'<button id="check-aipaca" class="menu-row">Test AIPaca connection</button>':''}<button type="button" id="download-backup" class="menu-row" ${busy||pending?'disabled':''}>Download campaign backup</button><button id="reset" class="menu-row" ${busy?'disabled':''}>Reset campaign</button></section>`}
let renderedView, renderedReply, renderedActions, renderedRoll;
function render(){
 const view = $('#view');
 const screen = s.created ? s.tab : 'setup';
 const onStory = screen === 'story';
 const reply = onStory ? s.messages.at(-1) : null;
 const actions = onStory ? (busy?.stage || (pending ? 'roll' : 'choices')) : null;
 view.className = [
  screen !== renderedView && 'enter-screen',
  reply && renderedView === 'story' && reply !== renderedReply && 'enter-reply',
  actions === 'choices' && (renderedActions !== actions || reply !== renderedReply) && 'enter-actions',
  actions === 'roll' && (renderedActions !== actions || pending !== renderedRoll) && 'enter-roll',
  busy && actions !== renderedActions && 'enter-wait'
 ].filter(Boolean).join(' ');
 renderedView = screen;
 renderedActions = actions;
 renderedRoll = pending;
 view.innerHTML = (!s.created ? backupRestore()+setup() : ({story,character,inventory,menu,memories,summaries:roundSummaries,quest:questLog}[s.tab]||story)()) +
  (warning ? `<p role="alert">${esc(warning)}</p>` : '');
 renderedReply = onStory ? s.messages.at(-1) : null;
 const activeTab = ['memories','summaries','quest'].includes(s.tab) ? 'menu' : s.tab;
 document.querySelectorAll('.tabs button').forEach(button=>{
  button.classList.toggle('active',button.dataset.tab===activeTab);
  button.disabled=!s.created;
 });
 $('#jump-actions').hidden=!onStory;
 $('#profile').disabled=!s.created;
 $('#menu').disabled=!s.created;
}
document.addEventListener('click',event=>{if(!event.target.closest('.round-menu'))document.querySelectorAll('.round-menu[open]').forEach(x=>x.open=false);
 const b=event.target.closest('button');if(!b||b.disabled)return;
 if(b.id==='download-backup'&&s.created&&!busy&&!pending){downloadBackup();return}
 if(b.id==='restore-backup'&&!s.created){$('#backup-file').click();return}
 if(b.id==='jump-actions'){focusStory('turn-actions');return}
 if(b.id==='continue-with-rules'){busy?.controller.abort();return}
 if(b.dataset.auto){toggleAuto();return}
 if(b.id==='roll-now'&&pending){rollPending();return}
 if(b.id==='cancel-roll'){setRoll(null);return}
 if(b.id==='cancel-edit'){editing=null;render();return}
 if(b.dataset.regen!==undefined){const i=Number(b.dataset.regen);rewind(i,s.messages[i]?.text,true);return}
 if(b.dataset.editAction!==undefined||b.dataset.editNarration!==undefined){editing={type:b.dataset.editAction!==undefined?'action':'narration',index:Number(b.dataset.editAction??b.dataset.editNarration)};render();$('#edit-text')?.focus();return}
 if(b.id==='earlier-story'){
  const start = storyStart();
  earlierStoryStart = Math.max(0, start - storyPageSize);
  render();
  const anchor = $('#story-entry-'+start) || $('#chronicle-'+start);
  anchor?.scrollIntoView({block:'start'});
  anchor?.focus({preventScroll:true});
  return;
 }
 if(b.dataset.chronicle!==undefined){go('story',Number(b.dataset.chronicle));return}
 if(b.dataset.tab)go(b.dataset.tab);else if(b.id==='profile')go('character');else if(b.id==='menu')go('menu');else if(b.dataset.action)send(b.dataset.action);else if(b.dataset.use){s.tab='story';send(b.dataset.use)}else if(b.id==='mode'){try{localStorage.setItem('ogtProvider',({mock:'aipaca',aipaca:'ollama',ollama:'mock'})[provider()]);render()}catch{warning='Cannot save narrator setting';render()}}else if(b.id==='check-aipaca'){b.disabled=true;b.textContent='Connecting…';OGTModel.aipaca.check().then(id=>{b.textContent='Connected: '+id},()=>{b.textContent='Could not connect. Check AIPaca and browser local network permission.'}).finally(()=>{b.disabled=false})}else if(b.id==='reset'&&confirm('Reset campaign? This deletes your current adventure.')){s=structuredClone(blank);earlierStoryStart=null;draft='';pending=null;editing=null;memorySource='campaign';memoryQuery='';save();render();window.scrollTo(0,0)}});
document.addEventListener('input', event => {
 if (event.target.id === 'action') draft = event.target.value;
 if (event.target.id === 'custom-class') $('#class-match').textContent = 'Suggested: '+matchClass(event.target.value);
 if (event.target.id === 'memory-search') {
  memoryQuery = event.target.value;
  refreshMemoryResults();
 }
});
document.addEventListener('submit',event=>{if(event.target.id==='edit-form'){event.preventDefault();if(!editing)return;const value=$('#edit-text').value.trim();if(!value)return;const {type,index}=editing;if(type==='action')rewind(index,value);else{s.messages[index].text=value;editing=null;save();render()}return}if(event.target.id==='setup-form'){event.preventDefault();if(warning.startsWith('Save could not')&&!confirm('Replace the unreadable save?'))return;const data=new FormData(event.target);const identity=Object.fromEntries(['heritage','appearance','backstory','customClass'].map(key=>[key,String(data.get(key)||'').trim()]));identity.ancestryType=matchAncestry(identity.heritage);const role=String(data.get('role'));s={...OGT.createCampaign({name:String($('#name').value),class:role==='auto'?matchClass(identity.customClass):role}),identity,created:true,tab:'story',messages:[]};save();render();window.scrollTo(0,0)}else if(event.target.id==='action-form'){event.preventDefault();interpretAndSend($('#action').value)}});
render();
if(pending && s.tab==='story') $('#roll-panel')?.scrollIntoView({block:'center'});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{});



