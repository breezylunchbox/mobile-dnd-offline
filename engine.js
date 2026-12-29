const SKILL_GROUPS={
 'Exploration':['Perception','Investigation','Athletics','Dexterity','Stealth'],
 'Combat':['Melee','Ranged'],
 'Lore & magic':['Arcana'],
 'Conversation':['Insight','Persuasion']
};
const CLASS_SKILLS={
 Spellsword:{strong:['Melee','Arcana'],weak:['Stealth','Insight']},
 'Grave Scholar':{strong:['Investigation','Arcana'],weak:['Athletics','Melee']},
 Wanderer:{strong:['Perception','Ranged','Stealth'],weak:['Arcana','Persuasion']},
 'Hedge Witch':{strong:['Arcana','Insight','Persuasion'],weak:['Melee','Ranged']}
};
const CONTACTS={
 Greg:{name:'Greg',description:'The innkeeper who waits beside an untouched cup.'},
 Mira:{name:'Mira',description:'The missing passenger on the last ferry.'},
 Ferryman:{name:'The Ferryman',description:'Keeper of the drowned crossing and its ledger.'}
};
const OGT = {
  createCampaign({name, class:role}) {
    return {name:name.trim()||'Brigh',class:role,stats:{hp:36,maxHp:36,level:3},
      inventory:['Hollow Oak Longbow','Mercenary Shortsword','Pale Moonlit Draught','Council Warning Letter'],
      flags:{},turn:0,gold:0};
  },
  resolve(s,action,die=()=>1+Math.floor(Math.random()*20)){
    const a=action.toLowerCase(), p=s.stats, f=s.flags;
    const say=(narration,roll='')=>({narration,roll});
    const potion='Pale Moonlit Draught';
    s.turn++;
    if(!p.hp){
      p.hp=p.maxHp;
      return say('You wake in the loft. Greg has stitched your wounds. The cellar is quiet again.');
    }
    if(/heal|draught|potion/.test(a)){
      if(!s.inventory.includes(potion))return say('Your last vial is empty.');
      const gain=Math.min(10,p.maxHp-p.hp);
      if(!gain)return say('Already at full health. You keep the draught.');
      p.hp+=gain;
      s.inventory.splice(s.inventory.indexOf(potion),1);
      return say('The bitter tonic steadies your hands.','+'+gain+' HP');
    }
    const attack=/attack|fight|strike|slash|shoot|cast|stab|hit\b/.test(a);
    if(!s.enemy && attack){
      const n=f.wins||0;
      s.enemy={name:['Silver Mask','Cinder Hound','Vault Keeper'][n%3],hp:12+Math.min(12,n*2),ac:11+n%3};
      s.enemy.max=s.enemy.hp;
    }
    const e=s.enemy;
    if(e){
      if(/flee|run away|escape/.test(a)){
        s.enemy=null;
        return say('You slip through the kitchen and bolt the door. No bounty this time.');
      }
      const guard=/guard|defend|block/.test(a);
      if(!attack&&!guard)return say(e.name+' closes in. Strike, cast, shoot, guard, heal or flee.');
      const magic=/cast/.test(a), bow=/shoot/.test(a);
      const bonus=OGT.skillBonus(s,magic?'Arcana':bow?'Ranged':'Melee');
      const r=die(), hit=!guard&&r+bonus>=e.ac;
      const damage=hit?(r===20?14:5+p.level):0;
      e.hp=Math.max(0,e.hp-damage);
      let log=guard?'Guard • +6 defense':(magic?'Arcana':bow?'Ranged':'Melee')+' • d20 '+r+' + '+bonus+' vs '+e.ac+(hit?' • Hit '+damage:' • Miss');
      if(!e.hp){
        s.enemy=null;
        f.wins=(f.wins||0)+1;
        s.gold=(s.gold||0)+6;
        if(f.wins%2===0){p.level++;p.maxHp+=4;p.hp+=4;log+=' • Level up'}
        s.inventory.push(potion);
        return say(e.name+' falls. You recover six crowns and a draught. The next challenger waits below.',log);
      }
      const counter=die(), loss=counter>=(guard?18:12)?5:0;
      p.hp=Math.max(0,p.hp-loss);
      if(!p.hp)s.enemy=null;
      return say(!p.hp?'The room goes dark. Greg drags you clear.':e.name+(loss?' catches you across the ribs.':' misses you by a hair.'),log+' • Enemy '+counter+' • −'+loss+' HP');
    }
    if(/rest|sleep/.test(a)){p.hp=p.maxHp;return say('You sleep beside the hearth until dawn. Health restored.')}
    if(/talk|greg|letter/.test(a))return say('“Read the envelope,” Greg says. “Then listen for the bell. You’ll need both to find the latch.”');
    if(/envelope|open|read/.test(a)){f.map=true;return say('The sketch marks a trapdoor under the hearth. The ink shifts with every chime.')}
    if(/listen|bell|search|inspect/.test(a)){
      const r=die(), bonus=OGT.skillBonus(s,'Perception');
      if(r+bonus>=11)f.bell=true;
      return say(r+bonus>=11?'The third chime shakes a brass latch loose.':'Rain drowns the sound. Try again.', 'Perception • '+r+' + '+bonus+' vs 11 • '+(r+bonus>=11?'Success':'Failure'));
    }
    if(/enter|descend|latch|cellar/.test(a)){
      if(!f.map||!f.bell)return say('Find the sketch and listen for the latch first.');
      f.cellar=true;
      return say('A torch flares below. A challenger steps into the ring. Attack when ready.');
    }
    return say('The room holds its breath. Try one of the actions below.');
  }
};
const opening = 'Rain runs down the inside of the Gilded Eel’s windows. Greg sets a third cup between you and the empty chair.\n\n“Don’t drink hers. She’s been walking home for nine years.”\n\nA black envelope nudges your wrist. A bell sounds beneath the hearth, and the tea in the third cup ripples in time.';
const scenes = [
 ['Perception','Trace the bell beneath the hearth','Investigation','Hold the envelope to the flame','Ask Greg about the empty chair',
 'Beneath the copper grate you find a ferry ticket punched with tomorrow’s date. On the back, a child has written MIRA in careful capitals.',
 'Firelight draws a street map out of the wax. The river runs straight through the tavern, with a little cross beneath your chair.',
 'Greg folds a towel into a boat. “Mira was my daughter. She took the last ferry the night they dammed the river.” He pushes the boat toward the hearth. “Listen.”'],
 ['Insight','Watch Greg as the bell rings','Dexterity','Catch the shadow under the grate','Read the ferryman’s letter',
 'Greg mouths the toll a beat before it sounds. “I taught her that tune,” he admits. “Three short notes meant come and get me.”',
 'You pin a strip of shadow beneath your boot. It wriggles free, leaving a wet brass latch in your palm.',
 '“One passenger remains unclaimed,” the letter reads. “Next of kin may collect her at low water.” A latch lifts. Cold steps run down to a river where the cellar ought to be.'],
 ['Athletics','Haul the ferry to the steps','Arcana','Light the drowned lantern','Call Mira across the water',
 'The rope cuts a red line across your palm. As the ferry draws alongside, you see hundreds of names carved into the gunwale. Only one is still wet.',
 'A green wick flares underwater. In its light a girl in a yellow coat sits at the tiller, her boots barely touching the deck.',
 '“I can hear you,” calls a girl from the mist. “But the man with the silver face wants a fare for every year I’ve been gone.”'],
 ['Persuasion','Challenge the ferryman’s toll','Stealth','Smuggle Mira past the watch','Offer the brass coin',
 '“One crossing, one fare,” you insist. The ferryman consults his ledger and scratches out eight debts. Mira leaps ashore.',
 'You tuck Mira into the folds of a sail. The watch counts shadows as you pass. She has none.',
 'The coin spins on the deck for nine long seconds. “Exact change,” the ferryman sighs. Mira takes your hand. Upstairs, a cup rattles against its saucer.']
];
const resolveBase=OGT.resolve;
OGT.choices=s=>{
 if(!s.stats.hp)return [['Recover','Wake up']];
 if(s.enemy)return [['Melee','Strike'],OGT.skillBonus(s,'Ranged')>OGT.skillBonus(s,'Arcana')?['Ranged','Shoot']:['Arcana','Cast'],['No roll','Flee']];
 if(s.flags.rescued)return [['Combat','Attack the arena champion'],['Perception','Search the riverbank'],['No roll','Rest at the inn']];
 const row=scenes[s.flags.scene||0];
 return [[row[0],row[1]],[row[2],row[3]],['No roll',row[4]]];
};
OGT.resolve=function(s,action,die=()=>OGTDie()){
 const a=action.trim().toLowerCase(), f=s.flags;
 if(!s.stats.hp||s.enemy||/\b(heal|potion|draught|attack|fight|strike|slash|shoot|cast|stab|hit|sleep|rest)\b/.test(a))
   return resolveBase(s,action,die);
 if(f.rescued){
   if(/search|look|inspect/.test(a)){
     s.turn++;
     const r=die(),bonus=OGT.skillBonus(s,'Perception'),ok=r+bonus>=12;
     if(ok)s.gold=(s.gold||0)+1;
     return {roll:'Perception • '+r+' + '+bonus+' vs 12 • '+(ok?'Success':'Failure'),narration:ok?'A crown glints between the reeds. Beyond it, torchlight marks the arena.':'The tide has swept the banks clean. The arena bell calls from upstream.'};
   }
   s.turn++;
   return {narration:'Mira turns the little paper boat over in her hands. “Greg says you can earn a fortune in the ring. He also says he used to have two good eyes.”'};
 }
 const n=f.scene||0,row=scenes[n], choices=this.choices(s);
 let i=choices.findIndex(c=>c[1].toLowerCase()===a);
 if(i<0){
   const patterns=[[/bell|listen|hearth|search/,/envelope|flame|map|open/],[/greg|bell|watch/,/shadow|grate|catch/],[/haul|rope|pull/,/light|lantern|magic/],[/persuade|argue|challenge/,/sneak|smuggle|hide/]][n];
   i=patterns.findIndex(re=>re.test(a));
   if(i<0&&/ask|talk|speak|call|read|offer|coin|letter/.test(a))i=2;
 }
 if(i<0)return resolveBase(s,action,die);
 s.turn++;
 let roll='';
 if(i<2){
   const r=die(),bonus=OGT.skillBonus(s,row[i*2]);
   const dc=11+n,ok=r+bonus>=dc;
   roll=row[i*2]+' • d20 '+r+' + '+bonus+' vs '+dc+' • '+(ok?'Success':'Failure');
   if(!ok)return {roll,narration:['The hearth spits ash into your eyes. Greg shields the envelope with his hand. “Easy. It’s the only one she’s sent.”','The grate snaps shut. “It opens for the words on the letter,” Greg whispers.','A surge of black water throws you back. A small voice calls through the fog. “Is someone there?”','The ferryman lowers his pole across the gangway. “The coin, then. Or try your luck again.”'][n]};
 }
 f.scene=(n+1)%4;
 if(n===0)f.map=true;
 if(n===1){f.bell=true;f.cellar=true}
 if(n===3){f.rescued=true;f.cellar=false;s.gold=(s.gold||0)+12}
 return {roll,narration:row[5+i]+(n===3?'\n\nGreg drops the towel. “Your tea’s gone cold.” Mira laughs. “Then put the kettle on.”\n\nMira is home. You earn twelve crowns.':'\n\n'+['A second chime rattles the grate. Greg pulls a folded letter from his apron.','Behind the grate, steps lead to a flooded landing. A lantern hangs beneath the water beside a slack ferry rope.','The ferryman blocks the gangway. You feel a brass coin warming in your pocket.'][n])};
};
function OGTDie(){return 1+Math.floor(Math.random()*20)}

OGT.skillGroups=SKILL_GROUPS;
OGT.classSkills=CLASS_SKILLS;
OGT.contacts=CONTACTS;
OGT.ensureProgress=function(s){
 if(!s.skills||typeof s.skills!=='object'||Array.isArray(s.skills))s.skills={};
 if(!s.relationships||typeof s.relationships!=='object'||Array.isArray(s.relationships)){
  const scene=s.flags?.scene||0,rescued=s.flags?.rescued;
  s.relationships={Greg:{score:rescued?3:Math.min(2,scene),note:rescued?'You brought his daughter home.':scene?'You followed the clues to the missing passenger.':'He has invited you to share his table.'}};
  if(scene>=2||rescued)s.relationships.Mira={score:rescued?3:scene>=3?1:0,note:rescued?'You secured her passage back to the inn.':'A voice beyond the water awaits an answer.'};
  if(scene>=3||rescued)s.relationships.Ferryman={score:rescued?1:0,note:rescued?'The crossing was settled.':'He has demanded a fare for the crossing.'};
 }
 for(const key of Object.values(SKILL_GROUPS).flat()){
  const v=s.skills[key];if(!v||typeof v!=='object')s.skills[key]={rank:0,progress:0};
  else {v.rank=Math.max(0,Math.min(8,Math.floor(Number(v.rank)||0)));v.progress=Math.max(0,Math.min(4+v.rank*2-1,Math.floor(Number(v.progress)||0)))}
 }
 return s;
};
OGT.skillBonus=function(s,key){
 this.ensureProgress(s);
 const profile=CLASS_SKILLS[s.class]||{strong:[],weak:[]};
 return Math.min(8,(profile.strong.includes(key)?5:profile.weak.includes(key)?0:2)+(s.skills[key]?.rank||0));
};
OGT.skillThreshold=rank=>4+rank*2;
OGT.disposition=score=>score<=-2?'Hostile':score===-1?'Wary':score===0?'Uncertain':score===1?'Receptive':score===2?'Trusting':'Bonded';
OGT.practice=function(s,key,success){
 this.ensureProgress(s);const skill=s.skills[key];if(!skill||this.skillBonus(s,key)>=8)return;
 skill.progress+=success?2:1;
 const threshold=this.skillThreshold(skill.rank);
 if(skill.progress>=threshold){skill.progress-=threshold;skill.rank++}
};
const createWithProgress=OGT.createCampaign;
OGT.createCampaign=function(options){return this.ensureProgress(createWithProgress(options))};
const resolveWithProgress=OGT.resolve;
OGT.resolve=function(s,action,die=()=>OGTDie()){
 this.ensureProgress(s);
 const before=s.flags.scene||0, rescued=!!s.flags.rescued;
 const result=resolveWithProgress.call(this,s,action,die);
 const skill=(result.roll||'').split(' • ')[0];
 if(s.skills[skill]&&/Success|Failure|Hit |Miss/.test(result.roll))this.practice(s,skill,/Success|Hit /.test(result.roll));
 const contact=(key,delta,note)=>{
  const old=s.relationships[key]||{score:0};
  s.relationships[key]={score:Math.max(-2,Math.min(3,old.score+delta)),note};
 };
 if(!rescued&&s.flags.rescued){
  contact('Greg',2,'You brought his daughter home.');
  contact('Mira',2,'You secured her passage back to the inn.');
  contact('Ferryman',1,'The crossing was settled.');
 }else if(!rescued&&(s.flags.scene||0)!==before){
  if(before===0)contact('Greg',1,'You followed the first clue to the missing passenger.');
  if(before===1){contact('Greg',1,'You found the drowned landing.');contact('Mira',0,'A voice beyond the water awaits an answer.')}
  if(before===2){contact('Mira',1,'You made contact across the water.');contact('Ferryman',0,'He has demanded a fare for the crossing.')}
 }
 return result;
};
