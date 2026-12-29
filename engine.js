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
      const bonus=(magic?['Grave Scholar','Hedge Witch']:bow?['Wanderer']:['Spellsword']).includes(s.class)?5:2;
      const r=die(), hit=!guard&&r+bonus>=e.ac;
      const damage=hit?(r===20?14:5+p.level):0;
      e.hp=Math.max(0,e.hp-damage);
      let log=guard?'Guard • +6 defense':'d20 '+r+' + '+bonus+' vs '+e.ac+(hit?' • Hit '+damage:' • Miss');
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
      const r=die(), bonus=s.class==='Wanderer'?5:2;
      if(r+bonus>=11)f.bell=true;
      return say(r+bonus>=11?'The third chime shakes a brass latch loose.':'Rain drowns the sound. Try again.', 'Perception '+r+' + '+bonus+' vs 11');
    }
    if(/enter|descend|latch|cellar/.test(a)){
      if(!f.map||!f.bell)return say('Find the sketch and listen for the latch first.');
      f.cellar=true;
      return say('A torch flares below. A challenger steps into the ring. Attack when ready.');
    }
    return say('The room holds its breath. Try one of the actions below.');
  }
};