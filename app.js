const blank={tab:"story",created:false,name:"",class:"",messages:[],turn:0,stats:{hp:36,maxHp:36,level:3},inventory:[],flags:{}};let s=JSON.parse(localStorage.ogtState||"null")||structuredClone(blank);const $=x=>document.querySelector(x);function save(){try{localStorage.ogtState=JSON.stringify(s)}catch{document.querySelector(".logo").textContent="Unsaved"}}
function esc(x){return String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}
function say(kind,text,roll=""){s.messages.push({kind,text,roll});save();render()}if(s.created){
 s.flags??={}; if(s.flags.cellar&&!s.flags.scene&&!s.flags.rescued)s.flags.scene=2; s.stats.hp??=s.stats.HP??36; s.stats.maxHp??=s.stats.maxHP??36;
}
let busy=false;
async function send(){
 const action=$("#action")?.value.trim();
 if(!action||busy)return;
 const current=s, result=OGT.resolve(s,action);
 const reply={kind:'gm',text:result.narration,roll:result.roll};
 s.messages.push({kind:'player',text:action},reply);
 busy=localStorage.ogtProvider==='ollama';
 save();render();window.scrollTo(0,document.body.scrollHeight);
 if(!busy)return;
 try{
 const text=await OGTModel.ollama.narrate(result,{...s,messages:s.messages.slice(-6)});
 if(typeof text!=='string'||!text.trim())throw Error();
 reply.text=text;
 }catch{reply.roll+=' • Local rules used (Ollama unavailable)'}
 busy=false;
 if(s===current){save();render();if(s.tab==='story')window.scrollTo(0,document.body.scrollHeight)}
}
function controls(){
 const e=s.enemy,p=s.stats;
 const moves=OGT.choices(s);
 return '<div class="combat"><b>HP '+p.hp+'/'+p.maxHp+'</b> · '+(s.gold||0)+' crowns'+(e?' · '+esc(e.name)+' '+e.hp+'/'+e.max+' HP':'')+'</div>'+
 (busy?'Narrating…':moves.map(([skill,x])=>'<button class="suggestion" data-action="'+esc(x)+'"><b>'+esc(skill)+'</b> '+esc(x)+'</button>').join(''));
}
function setup(){return`<div class="card"><span class="eyebrow">NEW CAMPAIGN</span><h2>Who wakes at the Gilded Eel?</h2><label>Name</label><input id="name" value="Brigh"><label>Archetype</label><select id="class"><option>Spellsword</option><option>Grave Scholar</option><option>Wanderer</option><option>Hedge Witch</option></select><button class="primary" id="begin">Begin adventure</button></div>`}
function story(){if(!s.messages.length)s.messages=[{kind:"gm",text:opening}];return`<div class="hero"><span class="eyebrow">${s.flags.cellar?"THE DROWNED LANDING":"GILDED EEL • TAVERN"}</span><h1>The Blackwood Omen</h1><span class="label">${esc(s.name)} • Level ${s.stats.level} ${esc(s.class)}</span></div>${s.messages.map((m,i)=>`<article class="message ${m.kind}"><div class="speaker">${m.kind==="gm"?"":esc(s.name)+'<span>'+(/Miss/.test(s.messages[i+1]?.roll)?"Miss":/Hit /.test(s.messages[i+1]?.roll)?"Hit":s.messages[i+1]?.roll?"Check":"No roll")+'</span>'}</div>${m.kind==="gm"?esc(m.text).replace(/Mira|Old Greg|Greg|Silver Mask|Vault Keeper|Cinder Hound/g,"<strong>$&</strong>"):esc(m.text)}${m.roll?`<div class="roll">${esc(m.roll)}</div>`:""}</article>`).join("")}<div class="composer">${controls()}<div class="input-row"><textarea id="action" rows="2" aria-label="Custom action" placeholder="Write your own action…"></textarea><button id="send" aria-label="Send action">Send</button></div></div>`}
function character(){return`<div class="card"><span class="eyebrow">CHARACTER</span><h2>${esc(s.name)}</h2><span class="label">${esc(s.class)}</span><p>HP ${s.stats.hp}/${s.stats.maxHp}</p><div class="bar"><i style="width:${s.stats.hp/s.stats.maxHp*100}%"></i></div><p>Level ${s.stats.level}</p></div><div class="card"><h2>Attributes</h2><div class="grid">${["Strength +3","Dexterity +2","Intelligence +4","Wisdom +1","Constitution +2","Charisma +0"].map(x=>`<div class="stat">${x.split(" ")[0]}<b>${x.split(" ").slice(1).join(" ")}</b></div>`).join("")}</div></div>`}
function inventory(){return`<div class="card"><span class="eyebrow">INVENTORY</span><h2>Equipment & Items</h2>${s.inventory.map((x,i)=>`<div class="item"><div><b>${esc(x)}</b><small>${i<2?"Equipped":"Basic item"}</small></div><button class="use" data-item="${esc(x)}">${x.includes("Draught")?"Drink":x.includes("Letter")?"Read":"Equipped"}</button></div>`).join("")}</div>`}
function menu(){return`<div class="card"><span class="eyebrow">MENU</span><h2>Campaign</h2><div class="menu-row">Victories <span>${s.flags.wins||0}</span></div><div class="menu-row" id="mode">Model mode <span>${localStorage.ogtProvider==="ollama"?"Ollama":"Offline mock"}</span></div><div class="menu-row" id="reset">Reset campaign <span>›</span></div></div>`}
function render(){if(!s.created)$("#view").innerHTML=setup();else if(s.tab==="story")$("#view").innerHTML=story();else if(s.tab==="character")$("#view").innerHTML=character();else if(s.tab==="inventory")$("#view").innerHTML=inventory();else $("#view").innerHTML=menu();document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===s.tab));$("#begin")?.addEventListener("click",()=>{s={...OGT.createCampaign({name:$("#name").value,class:$("#class").value}),created:true,tab:"story",messages:[]};save();render();window.scrollTo(0,0)});$("#send")?.addEventListener("click",send);document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>{$("#action").value=b.dataset.action;send()});document.querySelectorAll(".use").forEach(b=>{
 b.disabled=busy||b.textContent==="Equipped"||!s.stats.hp;
 b.onclick=()=>{s.tab="story";render();$("#action").value=b.textContent==="Drink"?"Heal":"Read letter";send()}
});
if($("#send"))$("#send").disabled=busy;
$("#reset")?.addEventListener("click",()=>{if(confirm("Reset campaign?")){s=structuredClone(blank);save();render()}});$("#mode")?.addEventListener("click",()=>{localStorage.ogtProvider=localStorage.ogtProvider==="ollama"?"mock":"ollama";render()})}document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>{s.tab=b.dataset.tab;save();render();window.scrollTo(0,s.tab==="story"?document.body.scrollHeight:0)});$("#profile").onclick=()=>{if(s.created){s.tab="character";render();window.scrollTo(0,0)}};$("#menu").onclick=()=>{s.tab="menu";render();window.scrollTo(0,0)};let touch;
document.addEventListener('touchstart',event=>{
 const t=event.touches[0];
 touch=event.touches.length===1&&{x:t.clientX,y:t.clientY,button:event.target.closest('button,#mode,#reset')};
},{passive:true});
document.addEventListener('touchcancel',()=>{touch=null});
document.addEventListener('touchend',event=>{
 const start=touch,t=event.changedTouches[0];
 touch=null;
 if(!start?.button||!event.cancelable||event.touches.length||Math.hypot(t.clientX-start.x,t.clientY-start.y)>10)return;
 if(document.elementFromPoint(t.clientX,t.clientY)?.closest('button,#mode,#reset')!==start.button)return;
 event.preventDefault();
 start.button.click();
},{passive:false});
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");render();