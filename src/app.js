import{BASIC,TYPE,BOSSES,makeCard,starter,fuse,eligible,newBattle,resolve}from './engine.js';
import {initTutorial} from './tutorial.js';
import {ASSETS,art,assetId,model} from './assets.js';
import './model-renderer.js';
const $=q=>document.querySelector(q),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORAGE='blr-raid-v1',CENTER={lat:12.9784,lng:77.6408},DEFAULT_KEY='';
let state;try{state=JSON.parse(localStorage.getItem(STORAGE))}catch{}
if(!state||!Array.isArray(state.cards)){const cards=starter();state={cards,deck:cards.map(c=>c.id),collected:[],fusions:0,wins:0,rewards:{},rooms:{},key:DEFAULT_KEY}}
state.defeated??={};state.rooms??={};state.rewards??={};state.collected??=[];state.key??=DEFAULT_KEY;state.deck??=state.cards.slice(0,8).map(c=>c.id);state.deck=[...new Set(state.deck)].filter(id=>state.cards.some(c=>c.id===id)).slice(0,8);state.quality=['auto','low','medium','high','ultra'].includes(state.quality)?state.quality:'auto';
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state))}catch{}}
const spawns=BASIC.slice(0,9).map((x,i)=>({...x,id:'item-'+i,lat:CENTER.lat+([.0012,.0015,.0001,-.00075,-.0014,.0006,.0013,-.0015,-.0003][i]),lng:CENTER.lng+([-.0015,.0004,.0016,.00055,-.0009,-.00035,.0014,.00125,-.0018][i])}));
for(let i=0;i<8;i++){const name=['Stapler','Traffic cone','Filter coffee','Auto meter','Steel tiffin','Masala dosa','Jackfruit','Kulfi'][i];const b=BASIC.find(x=>x.name===name),a=i*Math.PI/4;spawns.push({...b,id:'item-'+(9+i),lat:CENTER.lat+Math.cos(a)*.002,lng:CENTER.lng+Math.sin(a)*.002})}
const nearby=()=>[0,3,6,1,4,7,2,5,8,9,10,11,12,13,14,15,16].map(i=>spawns[i]).filter(p=>p&&!state.collected.includes(p.id));
const bossPins=BOSSES.map((b,i)=>({id:'boss-'+b.id,name:b.name,type:'boss',icon:b.icon,lat:CENTER.lat+[-.0022,-.0008,.0025,-.0018,.0022][i],lng:CENTER.lng+[-.0016,-.0002,-.0018,.0023,.0025][i]}));
const bossPin=bossPins.find(p=>p.id==='boss-signal');
const officePin={id:'office',name:'Demo office',type:'office',icon:'🏢',lat:CENTER.lat+.0003,lng:CENTER.lng-.0009};
const raiders=[{id:'raider',name:'You',type:'player',lat:CENTER.lat,lng:CENTER.lng},...[[.001,-.0008],[-.0016,-.0009],[.0016,.001],[-.0004,.0022],[.0005,-.0021],[.0026,.0002]].map(([x,y],i)=>({id:'raider-'+i,name:'Raider '+(i+1),type:'npc',lat:CENTER.lat+x,lng:CENTER.lng+y}))];
const allPins=[...spawns,...bossPins,officePin,...raiders];
let trafficPaths=[],trafficCars=[],routeCache=new Map(),drawnRoutes=false,mapMarkerFrame=0,trafficAnimation=0,demoProject=null;
let tutorial;
let modal='',fusionIds=[],keepTypes=[],battle=state.activeRaid||null,selected=[],rewardClaimed=!!state.activeRaid?.rewardClaimed,roomName='',stream=null,scanTimer=null,engine=null,mapKind='demo',mapToken=0,markerHandles=[],zoom=850,night=!!state.night;
const rooms={desks:['Pen','Pencil','Scissors'],meeting:['Glass','Mug','Notebook'],pantry:['Water bottle','Banana','Tea bag']};
const deck=()=>state.deck.map(id=>state.cards.find(c=>c.id===id)).filter(Boolean);
const effects={attack:'Damage the boss',shield:'Block incoming damage',heal:'Restore your health'};
const cardHTML=(c,action,select=false)=>'<'+(action==='none'?'div':'button')+' class="gamecard '+Object.keys(c.values)[0]+(Object.keys(c.values).length>1?' hybrid':'')+(select?' selected':'')+'"'+(action==='none'?'':' data-action="'+action+'" data-id="'+esc(c.id)+'" aria-pressed="'+select+'"')+'><span class="level">LV '+c.level+'</span>'+(select?'<span class="selected-badge">✓</span>':'')+'<span class="card-art">'+art(c.name,c.icon)+'</span><b>'+esc(c.name)+'</b><span class="value">'+Object.entries(c.values).map(([t,n])=>'<span class="'+t+'">'+TYPE[t].icon+' '+TYPE[t].label+' '+n+'</span>').join('')+'</span><span class="card-description">'+Object.keys(c.values).map(t=>effects[t]).join(' + ')+'</span></'+(action==='none'?'div':'button')+'>';
function drawArt(){
 const root=$('#artPins');if(!root)return;
 const available=nearby().slice(0,3);
 const pos=[[18,62],[71,61],[30,41]];
 root.innerHTML=available.map((p,i)=>'<button class="art-beacon '+p.type+'" style="--x:'+pos[i][0]+'%;--y:'+pos[i][1]+'%" data-action="pin" data-id="'+p.id+'" aria-label="Collect '+esc(p.name)+' — '+TYPE[p.type].label+'"><span class="beacon-beam"></span><span class="beacon-orb">'+art(p.name,p.icon)+'</span><span class="beacon-label"><b>'+esc(p.name)+'</b><small>'+TYPE[p.type].icon+' '+TYPE[p.type].label+'</small></span></button>').join('')+'<button class="art-beacon boss boss-beacon" style="--x:53%;--y:32%" data-action="pin" data-id="boss-signal"><span class="beacon-orb">'+art("boss_auto_no","★")+'</span><span class="beacon-label"><b>The Auto That Said No</b><small>Boss · 25 HP</small></span></button>';
}

function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),2600)}
function refresh(){ $('#cardCount').textContent=state.cards.length;$('#navCount').textContent=state.cards.length;$('#winCount').textContent=state.wins;let steps=[state.collected.length>=3,state.fusions>0,state.wins>0];let n=steps.filter(Boolean).length;$('#missionNum').textContent=n+' / 3';$('#missionBar').style.width=n/3*100+'%';$('#missionSteps').innerHTML=['Collect 3 objects ('+Math.min(state.collected.length,3)+'/3)','Fuse two cards','Defeat a boss'].map((s,i)=>'<div class="step '+(steps[i]?'done':'')+'"><span class="check">'+(steps[i]?'✓':i+1)+'</span>'+s+'</div>').join('');
 let available=nearby();$('#spawnCount').textContent=available.length;$('#nearbyList').innerHTML=available.slice(0,3).map(p=>'<button class="object-row" data-action="object" data-id="'+p.id+'"><span class="object-icon">'+art(p.name,p.icon)+'</span><span><b>'+p.name+'</b><small class="legend-'+p.type+'">'+TYPE[p.type].icon+' '+TYPE[p.type].label+' · '+(p.type==='heal'?2:3)+' power</small></span><span class="collect">Collect</span></button>').join('')||'<p class="sub">District cleared. Visit the demo office for more objects.</p>';save();syncPins();drawCity();drawArt()}
function head(title,subtitle=''){return'<div class="dialog-head"><div><h2>'+title+'</h2>'+(subtitle?'<p class="sub" style="margin-bottom:0">'+subtitle+'</p>':'')+'</div><button class="close" data-action="close" aria-label="Close">×</button></div>'}
function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}clearInterval(scanTimer);scanTimer=null}
function show(name,html,narrow=false){
 const d=$('#dialog'),same=modal===name&&!$('#modal').hidden,oldScroll=same?d.scrollTop:0,active=document.activeElement,oldFocus=same&&d.contains(active)?{action:active.dataset.action,id:active.dataset.id}:null;
 if(modal==='room'||modal==='scanner')stopCamera();modal=name;d.dataset.panel=name;d.classList.toggle('narrow',narrow);$('#dialogContent').innerHTML=html;$('#modal').hidden=false;$('#app').inert=true;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('navactive',b.dataset.action===(name==='room'||name==='scanner'?'office':name==='battle'?'bosses':name)));
 d.scrollTop=oldScroll;if(oldFocus?.action){const next=[...d.querySelectorAll('[data-action]')].find(b=>b.dataset.action===oldFocus.action&&b.dataset.id===oldFocus.id);next?.focus({preventScroll:true});d.scrollTop=oldScroll}
}
function close(){stopCamera();modal='';$('#modal').hidden=true;$('#app').inert=false;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('navactive',b.dataset.action==='world'))}
function popupObject(id){let p=spawns.find(x=>x.id===id);if(!p||state.collected.includes(id)){toast('Already collected.');return}show('object',head('Object discovered','Add a new card to your deck!')+'<div class="collect-hero"><div class="card-art model-pickup">'+model(p.name)+'</div><h2>'+p.name+'</h2><p class="legend-'+p.type+'">'+TYPE[p.type].icon+' '+TYPE[p.type].label+' '+(p.type==='heal'?2:3)+' · Level 1</p><p>'+effects[p.type]+'</p></div><p class="sub">Collect this card to use it in battle or fuse it with another level 1 card.</p><button class="primary full" data-action="claim" data-id="'+id+'">Collect object <span>✦</span></button>',true)}
function addCard(name,level=1){let c=makeCard(name,level);state.cards.push(c);if(state.deck.length<8)state.deck.push(c.id);return c}
function claim(id){let p=spawns.find(x=>x.id===id);if(!p||state.collected.includes(id))return;state.collected.push(id);addCard(p.name);refresh();close();toast(p.name+' added to collection!')}
function collection(){show('collection',head('Your deck','Choose 8 cards to take into battle. Attack, Shield and Heal each serve a different purpose.')+'<div class="deckbar"><b>Active deck · '+state.deck.length+'/8</b><button class="primary" data-action="auto-deck">Pick for me</button></div><div class="card-grid">'+state.cards.map(c=>cardHTML(c,'toggle-deck',state.deck.includes(c.id))).join('')+'</div>')}
function book(){const entries=Object.keys(TYPE).map(t=>'<section class="book-section"><h3 class="legend-'+t+'">'+TYPE[t].icon+' '+TYPE[t].label+'</h3><p class="sub">'+effects[t]+'</p><div class="card-grid">'+state.cards.filter(c=>c.values[t]).filter((c,i,arr)=>arr.findIndex(x=>x.name===c.name&&x.level===c.level)===i).map(c=>cardHTML(c,'none')).join('')+'</div></section>').join('');show('book',head('Card book','Discover everyday objects and their fused forms.')+'<button class="primary" data-action="gallery">Explore 39 3D models</button>'+entries)}
function gallery(){let groups=[...new Set(ASSETS.map(a=>a.category))];show('book',head('3D asset collection','Select any model to turn it around and see its animation.')+groups.map(g=>'<section class="book-section"><h3>'+g+'</h3><div class="gallery-grid">'+ASSETS.filter(x=>x.category===g).map(x=>'<button class="asset-tile" data-action="inspect-model" data-id="'+x.id+'">'+art(x.id)+'<b>'+x.label+'</b></button>').join('')+'</div></section>').join('')+'<button class="text-button" data-action="book">Back to card book</button>')}
function inspectModel(id){const a=ASSETS.find(x=>x.id===id);if(!a)return;show('book',head(a.label,'Drag to rotate the live GLB model.')+'<div class="model-inspect">'+model(id)+'</div><p class="sub model-hint">Animated 3D asset · drag to rotate</p><button class="primary full" data-action="gallery">Back to models</button>',true)}
function toggleDeck(id){if(state.deck.includes(id))state.deck=state.deck.filter(x=>x!==id);else if(state.deck.length<8)state.deck.push(id);else{toast('Remove a card from your deck first.');return}save();collection()}
function fusion(){let a=state.cards.find(c=>c.id===fusionIds[0]),b=state.cards.find(c=>c.id===fusionIds[1]),types=[...new Set([...(a?Object.keys(a.values):[]),...(b?Object.keys(b.values):[])])];let preview;try{preview=fuse(a,b,keepTypes)}catch{}
show('fusion',head('Fusion station','Pick two cards of the same level to make one stronger card. Maximum level 3.')+'<div class="fusion-slots"><div class="slot">'+(a?cardHTML(a,'fusion-select',true):'Select card')+'</div><span class="fusion-symbol">+</span><div class="slot">'+(b?cardHTML(b,'fusion-select',true):'Select card')+'</div><span class="fusion-symbol">→</span><div class="slot">'+(preview?cardHTML(preview,'none'):'Fusion result')+'</div></div>'+(types.length>2?'<p class="sub">Choose two types to keep:</p><div class="type-choice">'+types.map(t=>'<button class="chip '+(keepTypes.includes(t)?'on':'')+'" data-action="keep-type" data-id="'+t+'">'+TYPE[t].label+'</button>').join('')+'</div>':'')+'<div class="fusion-actions"><span>'+(!preview?'Select two matching-level cards.':state.cards.length<=8?'Fusion will leave you short of 8 cards for battle.':'Both original cards are consumed.')+'</span><button class="primary" data-action="do-fuse" '+(!preview?'disabled':'')+'>Fuse cards</button></div><div class="card-grid">'+state.cards.filter(c=>c.level<3).map(c=>cardHTML(c,'fusion-select',fusionIds.includes(c.id))).join('')+'</div>')}
function doFuse(){let[a,b]=fusionIds.map(id=>state.cards.find(c=>c.id===id));try{let c=fuse(a,b,keepTypes);state.cards=state.cards.filter(x=>!fusionIds.includes(x.id));state.deck=state.deck.filter(id=>!fusionIds.includes(id));state.cards.push(c);if(state.deck.length<8)state.deck.push(c.id);for(let x of state.cards)if(state.deck.length<8&&!state.deck.includes(x.id))state.deck.push(x.id);state.fusions++;fusionIds=[];keepTypes=[];refresh();fusion();toast('Created '+c.name+' · Level '+c.level+'!')}catch(e){toast(e.message)}}
function bosses(){if(battle)return battleUI();show('bosses',head('Raid encounters','Challenge solo bosses. Each turn, choose 2 of the 4 cards you draw.')+'<div class="boss-list">'+BOSSES.map(b=>{let locked=b.id==='blackout'&&!['paper','signal','roast','mosquito'].every(id=>state.defeated[id]),ready=!locked&&eligible(deck(),b);return'<div class="raid-row"><div class="boss-icon">'+art(b.name,b.icon)+'</div><div class="raid-info"><h3>'+b.name+'</h3><p>'+b.desc+'</p><p>'+b.hp+' HP · Pattern '+b.pattern.map(x=>x||'charge').join(' / ')+'</p>'+(!ready?'<p class="gold">Needs '+(locked?'four other boss victories':b.id==='blackout'?'4 LVL 3 + 4 LVL 2':b.need[0]?'4 LVL 2+ cards':'8 cards')+'</p>':'')+'</div><button class="primary" data-action="fight" data-id="'+b.id+'" '+(!ready?'disabled':'')+'>Raid</button></div>'}).join('')+'</div>')}
function storeRaid(){if(battle)state.activeRaid=battle;else delete state.activeRaid;save()}
function startFight(id){
 if(battle)return battleUI();const b=BOSSES.find(x=>x.id===id);if(!b)return;
 if(b.id==='blackout'&&!['paper','signal','roast','mosquito'].every(id=>state.defeated[id])){toast('Clear the other four bosses to unlock Silk Board Jam.');bosses();return}
 if(!eligible(deck(),b)){toast('Build a qualifying deck with exactly 8 cards first.');collection();return}
 battle=newBattle(deck(),b);selected=[];rewardClaimed=false;storeRaid();battleUI();
}
function battleUI(){
 const b=battle;if(!b)return bosses();if(b.result)return result();
 if(modal!=='battle'||!$('#battleHand')){
  show('battle',head('Raid in progress','')+'<div class="battle stable-battle"><div class="battle-hud"><div class="health-box"><div class="eyebrow">YOUR TEAM</div><h3>Raid player</h3><div class="hp"><span>HP</span><span id="playerHP"></span></div><div class="hp-track"><i id="playerBar"></i></div></div><div class="health-box bosshealth"><div class="eyebrow gold">BOSS</div><h3>'+esc(b.boss.name)+'</h3><div class="hp"><span>HP</span><span id="bossHP"></span></div><div class="hp-track"><i id="bossBar"></i></div></div></div><div class="battle-scroll" id="battleScroll"><div class="battle-scene"><div class="fighter-player"><span>'+art('raider')+'</span></div><div class="fighter-boss"><span>'+model(b.boss.name)+'</span></div><div id="turnFlare" class="turn-flare" aria-hidden="true"></div><div class="fight-intent"><div class="eyebrow">NEXT BOSS MOVE</div><strong id="battleIntent"></strong><small id="battleHint"></small></div></div><div class="sectiontitle battle-choice"><h3>Choose 2 cards</h3><span class="smallpill" id="battleCount"></span></div><div class="battle-hand" id="battleHand"></div><div class="turnlog" id="battleLog"></div></div><div class="battle-action"><div class="battle-summary"><span id="battleTurn"></span><span id="battleSummary" aria-live="polite"></span></div><div class="battle-buttons"><button class="chip" data-action="auto-play">Pick for me</button><button class="primary" data-action="resolve" id="battlePlay" disabled>Play selected cards</button></div></div></div>');
 }
 const scroll=$('#battleScroll'),top=scroll.scrollTop,hand=$('#battleHand');selected=selected.filter(id=>b.hand.some(c=>c.id===id));
 $('#playerHP').textContent=b.hp+' / 20';$('#bossHP').textContent=b.bossHP+' / '+b.boss.hp;$('#playerBar').style.width=b.hp/20*100+'%';$('#bossBar').style.width=b.bossHP/b.boss.hp*100+'%';
 const hit=b.boss.pattern[(b.turn-1)%4];$('#battleIntent').textContent=hit?'Hit for '+hit:'Charging · no damage';$('#battleHint').textContent=hit?'Block with shield cards.':'Attack freely.';
 const ids=b.hand.map(c=>c.id).join('|');if(hand.dataset.ids!==ids){hand.innerHTML=b.hand.map(c=>cardHTML(c,'play-card')).join('');hand.dataset.ids=ids}
 for(const el of hand.querySelectorAll('.gamecard')){const on=selected.includes(el.dataset.id);el.classList.toggle('selected',on);el.setAttribute('aria-pressed',String(on))}
 const picks=selected.map(id=>b.hand.find(c=>c.id===id));const summary={attack:0,shield:0,heal:0};for(const t in summary)summary[t]=picks.reduce((sum,c)=>sum+(c.values[t]||0),0)+(picks.length===2&&picks.every(c=>c.values[t])?2:0);
 $('#battleCount').textContent=selected.length+' / 2';$('#battleTurn').textContent='TURN '+b.turn+' · '+b.pile.length+' IN DRAW PILE';
 $('#battleSummary').innerHTML='<strong class="legend-attack">⚔ '+summary.attack+'</strong> <strong class="legend-shield">🛡 '+summary.shield+'</strong> <strong class="legend-heal">♥ '+summary.heal+'</strong><small>Match type +2</small>';
 $('#battlePlay').disabled=selected.length!==2;$('#battleLog').textContent=b.log.slice(0,3).join(' • ');scroll.scrollTop=top;
}
function turnEffect(){
 const el=$('#turnFlare'),t=battle?.lastTurn;if(!el||!t)return;
 el.className='turn-flare';el.replaceChildren();const tokens=[t.bossDamage?'⚔ −'+t.bossDamage:'',t.blocked?'🛡 '+t.blocked+' blocked':'',t.healed?'♥ +'+t.healed:'',t.damage?'−'+t.damage+' HP':''].filter(Boolean);
 for(const [i,x] of tokens.entries()){const span=document.createElement('span');span.textContent=x;span.style.setProperty('--i',i);el.append(span)}
 requestAnimationFrame(()=>el.classList.add('burst'));
}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function result(){
 const b=battle,win=b.result==='win',available=state.rewards[b.boss.id]!==today(),already=rewardClaimed||b.rewardClaimed;
 if(modal!=='battle'||!$('#battleOutcome')){
  const particles=Array.from({length:24},(_,i)=>'<i style="--i:'+i+';--x:'+((i*37)%100)+'%;--delay:'+(i%7)*.06+'s;--rot:'+(i*53%360)+'deg"></i>').join('');
  show('battle',head(win?'Raid cleared!':'Raid ended','')+'<div class="battle-outcome '+(win?'victory':'defeat')+'" id="battleOutcome"><div class="outcome-art"><div class="outcome-rays"></div><div class="outcome-particles" aria-hidden="true">'+particles+'</div><div class="outcome-model">'+art(win?'raider':b.boss.name)+'</div><div class="outcome-emblem">'+(win?'🏆':'🛡')+'</div></div><div class="outcome-copy"><h2>'+ (win?'VICTORY!':'SO CLOSE!') +'</h2><p>'+ (win?'You freed the streets!':'Regroup, upgrade your deck and try again.') +'</p><div class="outcome-stats"><span><b>'+b.turn+'</b> Turns</span><span><b>'+b.hp+'/20</b> Your HP</span><span><b>'+(b.boss.hp-b.bossHP)+'/'+b.boss.hp+'</b> Boss damage</span></div><p class="outcome-note">You keep all your cards.</p><div id="rewardArea"></div><div class="result-actions outcome-actions">'+(!win?'<button class="chip" data-action="retry" '+(available&&!already?'disabled':'')+'>Retry raid</button>':'')+'<button class="primary" data-action="finish" '+(available&&!already?'disabled':'')+'>Return to world</button></div></div></div>');
 }
 $('#rewardArea').innerHTML=available&&!already?'<p>Choose your level '+(win?b.boss.reward:1)+' reward card:</p><div class="result-actions">'+Object.keys(TYPE).map(t=>'<button class="chip reward-choice legend-'+t+'" data-action="reward" data-id="'+t+'">'+TYPE[t].icon+' '+TYPE[t].label+'</button>').join('')+'</div>':'<p role="status">'+(already?'Reward collected!':'Daily reward already collected.')+'</p>';
 if(!available||already)for(const btn of $('#battleOutcome').querySelectorAll('[data-action="finish"],[data-action="retry"]'))btn.disabled=false;
}
function reward(type){
 if(!battle?.result||!TYPE[type]||battle.rewardClaimed)return;
 if(state.rewards[battle.boss.id]===today())return;
 addCard(BASIC.find(c=>c.type===type).name,battle.result==='win'?battle.boss.reward:1);
 state.rewards[battle.boss.id]=today();rewardClaimed=true;battle.rewardClaimed=true;storeRaid();refresh();result();toast('Raid reward collected!');
}
function office(){show('office',head('Demo office','Scan a room sticker or enter a virtual room.')+'<div class="callout">Demo room codes: RAID-DESKS, RAID-MEETING, RAID-PANTRY. Stickers are virtual for now.</div><div class="scan-controls"><input id="roomCode" placeholder="Enter room sticker code" autocomplete="off"><button class="primary" data-action="enter-code">Enter</button></div><button class="ghost" data-action="scan">▣ Scan QR with camera</button><div class="room-grid">'+Object.keys(rooms).map((r,i)=>'<button class="room" data-action="room" data-id="'+r+'"><span>'+['🖊️','📓','☕'][i]+'</span><b>'+r[0].toUpperCase()+r.slice(1)+'</b><small>3 Objects</small></button>').join('')+'</div><p class="sub">Items refill every 10 minutes. Camera images are never saved or uploaded.</p>',true)}
function enterCode(code){let r=String(code).trim().toLowerCase().replace(/^raid-/,'');if(!rooms[r]){toast('Unknown room code. Try RAID-DESKS.');return}room(r)}
function room(r){roomName=r;let now=Date.now();if(!state.rooms[r]||now-state.rooms[r].start>=600000){state.rooms[r]={start:now,items:[],gold:rooms[r].map(()=>Math.random()<.1)};save()}let record=state.rooms[r];show('room',head(r[0].toUpperCase()+r.slice(1),'Tap floating virtual objects to collect them.')+'<div class="camera-box"><video id="camera" autoplay playsinline muted></video><div class="camera-items">'+rooms[r].map((n,i)=>{let o=BASIC.find(x=>x.name===n);return record.items.includes(i)?'<span class="smallpill">Collected ✓</span>':'<button class="float-item" data-action="room-collect" data-id="'+i+'">'+o.icon+'<small>'+(record.gold[i]?'✦ GOLD ':'')+n+'</small></button>'}).join('')+'</div></div><button class="ghost" data-action="camera">Enable camera overlay</button><p class="sub">'+(record.items.length===3?'Room cleared. Objects refill in '+Math.ceil(Math.max(0,600000-(now-record.start))/60000)+' minutes.':'Camera optional · virtual overlay, not spatial tracking.')+'</p><button class="text-button" data-action="office">Back to room list</button>',true)}
async function camera(scan=false){try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera not available');const current=modal;let s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(modal!==current){s.getTracks().forEach(t=>t.stop());return}stopCamera();stream=s;let video=$('#camera');if(!video){stopCamera();return}video.srcObject=stream;await video.play();if(scan){if(!('BarcodeDetector' in window)){toast('QR detection unavailable here. Enter the room code instead.');return}let detector=new BarcodeDetector({formats:['qr_code']});scanTimer=setInterval(async()=>{try{let codes=await detector.detect(video);if(codes[0])enterCode(codes[0].rawValue)}catch{}},350)}}catch(e){toast('Camera unavailable. The demo still works without it.')}}
function settings(){show('settings',head('Settings','Make the world yours.')+'<label for="quality">Live 3D graphics quality</label><select id="quality">'+['auto','high','ultra','medium','low'].map(q=>'<option value="'+q+'" '+(state.quality===q?'selected':'')+'>'+({auto:'Adaptive (recommended)',high:'High · city lighting',ultra:'Ultra · maximum detail',medium:'Balanced',low:'Performance'}[q])+'</option>').join('')+'</select><p class="sub">Higher quality improves sharpness and night lighting; choose Adaptive for smoother play.</p><button class="ghost" data-action="save-quality">Apply graphics quality</button><label for="key">Mappls publishable key (mpk_…)</label><input id="key" type="password" value="'+esc(state.key)+'" placeholder="mpk_…"><p class="sub">A restricted key may require this site origin in your Mappls developer console. Never enter a secret key.</p><button class="primary full" data-action="save-key">Connect Mappls 3D</button><div class="callout">This is a stationary virtual demo. Markers are fictional and are not validated pedestrian-safe locations. No location or camera data is stored.</div><button class="ghost" data-action="tutorial">Replay first-time tutorial</button><button class="ghost" data-action="demo">Use offline virtual map</button><button class="text-button" data-action="reset-confirm">Reset game progress</button>',true)}
const mapEl=$('#map'),fallback=$('#fallback'),canvas=$('#cityCanvas'),ctx=canvas.getContext('2d');
function status(s){$('#mapStatus').textContent=s}
function setMode(mode){
 mapKind=mode;let isArt=mode==='art',isDemo=mode==='demo',isLive=!isArt&&!isDemo;
 mapEl.style.visibility=isLive?'visible':'hidden';fallback.style.display=isDemo?'block':'none';
 $('#adventureWorld').style.display=isArt?'block':'none';$('#demoCredit').style.display=isLive?'none':'block';
 $('#demoCredit').textContent=isArt?'Illustrated adventure · virtual checkpoints':'Illustrative offline district · not navigational';
 $('#worldPanel').dataset.mode=mode;
 for(const [id,m] of [['artMode','art'],['mapMode','3d'],['flatMode','2d']])$('#'+id).setAttribute('aria-pressed',String(mode===m));
}
function switchArt(){mapToken++;destroyEngine();setMode('art');status('ILLUSTRATED ADVENTURE');state.viewMode='art';save();drawArt()}
function applyLighting(){document.body.classList.toggle('night',night);$('#lightBtn').textContent=night?'☾':'☀';$('#phaseText').textContent=(night?'☾ Night':'☀ Day')+' phase · Bengaluru';state.night=night;save()}

function syncLiveModels(){
 const root=$('#liveModels');if(mapKind==='art'||(!engine&&mapKind!=='demo')){root.replaceChildren();return}
 const pins=[...raiders.slice(0,1),...bossPins,...raiders.slice(1,4),...trafficCars,...visiblePins().filter(p=>!['boss','player','npc'].includes(p.type)),...raiders.slice(4)];
 const old=new Map([...root.children].map(el=>[el.dataset.liveId,el]));
 for(const p of pins){
  let node=old.get(p.id);if(node){old.delete(p.id);continue}
  node=document.createElement('button');node.className='live-model-pin '+p.type;node.dataset.liveId=p.id;
  node.setAttribute('aria-label',p.name+(p.type==='npc'?' · simulated raider':p.type==='vehicle'?' · simulated traffic':''));
  const interactive=!['player','npc','vehicle'].includes(p.type);
  if(interactive){node.dataset.action='pin';node.dataset.id=p.id}else{node.tabIndex=-1;node.disabled=true}
  // Texture-correct renders of the supplied GLBs in the map keep the map's own WebGL context free.
  // Full interactive GLB is available in the raid arena and the asset gallery.
  const graphic=p.type==='player'||p.type==='npc'?art('raider'):p.type==='vehicle'?art(p.asset):p.type==='office'?art('beacon_office','🏢'):art(p.name,p.icon);
  node.innerHTML='<span class="map-avatar">'+graphic+'</span><b>'+esc(p.name)+'</b>';
  root.append(node);
 }
 for(const node of old.values())node.remove();
 const order=pins.map(p=>root.querySelector('[data-live-id="'+p.id+'"]'));if(order.some((node,i)=>node!==root.children[i]))root.replaceChildren(...order);
 scheduleMapModels();
}
const intersect=(a,b)=>a.x<b.x+b.w+5&&a.x+a.w+5>b.x&&a.y<b.y+b.h+5&&a.y+a.h+5>b.y;
function scheduleMapModels(){if(!mapMarkerFrame)mapMarkerFrame=requestAnimationFrame(()=>{mapMarkerFrame=0;updateLiveModels()})}
function updateLiveModels(){
 if(mapKind==='art'||(!engine&&mapKind!=='demo'))return;
 const root=$('#liveModels'),w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;
 let closeZoom=false;try{closeZoom=mapKind==='3d'?(engine.getLookAt()?.distanceM||zoom)<650:mapKind==='2d'?engine.getCamera().zoom>=16:scale>=1.2}catch{}
 root.classList.toggle('close-zoom',closeZoom);root.classList.toggle('compact-map',w<600||h<490);
 const view=root.getBoundingClientRect(),overlay=['.maphead','.view-modes','.map-bottom','#mapTip'].map(sel=>$(sel)).filter(Boolean).map(el=>{const r=el.getBoundingClientRect();return{x:r.left-view.left,y:r.top-view.top,w:r.width,h:r.height}}).filter(r=>r.w&&r.h);
 // Map head spans the map, but only its actual location and controls occupy space.
 overlay.shift();for(const sel of ['.maphead .location','.maphead .maptools']){const r=$(sel).getBoundingClientRect();overlay.push({x:r.left-view.left,y:r.top-view.top,w:r.width,h:r.height})}
 overlay.push({x:0,y:h-35,w:124,h:35},{x:w-124,y:h-35,w:124,h:35});
 const occupied=overlay,pinsById=new Map([...allPins,...trafficCars].map(p=>[p.id,p])),compact=w<600||h<490;let hidden=0;
 for(const el of root.querySelectorAll('[data-live-id]')){
  const p=pinsById.get(el.dataset.liveId);if(!p)continue;
  try{
   const point=mapKind==='3d'?engine.worldToScreen({lat:p.lat,lng:p.lng}):mapKind==='2d'?engine.project({lat:p.lat,lng:p.lng}):demoProject?.(p);if(!point)continue;
   const x=point.x,y=point.y;const boss=p.type==='boss',size=boss?(compact?61:closeZoom?92:76):(compact?46:closeZoom?65:54),labelW=boss?(compact?102:136):(compact?78:98),height=size+20;
   const hide=()=>{el.style.visibility='hidden';el.setAttribute('aria-hidden','true');el.tabIndex=-1;hidden++};
   if((mapKind==='3d'&&point.visible===false)||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>w||y<0||y>h){hide();continue}
   // Prioritise bosses and the player's avatar; cull instead of allowing collisions or detached pins.
   const rect={x:x-labelW/2,y:y-height,w:labelW,h:height};
   if(rect.x<5||rect.x+rect.w>w-5||rect.y<5||rect.y+rect.h>h-12||occupied.some(a=>intersect(rect,a))){hide();continue}
   occupied.push(rect);el.style.setProperty('--pin-size',size+'px');el.style.setProperty('--label-size',labelW+'px');el.style.left=x+'px';el.style.top=y+'px';el.style.visibility='visible';el.removeAttribute('aria-hidden');el.tabIndex=el.disabled?-1:0;
  }catch{el.style.visibility='hidden';el.tabIndex=-1}
 }
 const tip=$('#mapTip');if(tip){tip.textContent=(closeZoom?'✦ Street detail · ':'')+(hidden?'Zoom or pan for more encounters':'Virtual raiders & traffic');tip.hidden=false}
 if(mapKind!=='demo')syncRoadGlow(closeZoom);
}
function visiblePins(){return allPins.filter(p=>!state.collected.includes(p.id))}
function pinAction(id){if(id.startsWith('boss-'))startFight(id.slice(5));else if(id==='office')office();else popupObject(id)}
function syncPins(){if(!engine)return;syncLiveModels()}
function destroyEngine(){cancelAnimationFrame(mapMarkerFrame);mapMarkerFrame=0;clearInterval(trafficAnimation);trafficAnimation=0;trafficPaths=[];trafficCars=[];drawnRoutes=false;$('#liveModels').replaceChildren();$('#mapTip').hidden=true;if(engine){try{engine.destroy()}catch{}engine=null}mapEl.replaceChildren();markerHandles=[]}
function decodeRoad(str){let i=0,lat=0,lng=0,points=[];const read=()=>{let n=0,shift=0,b;do{b=str.charCodeAt(i++)-63;n|=(b&31)<<shift;shift+=5}while(b>=32&&i<str.length);return n&1?~(n>>1):n>>1};while(i<str.length){lat+=read();lng+=read();points.push([lng/1e6,lat/1e6])}return points}
async function fetchRoads(token){
 const cacheKey=CENTER.lat.toFixed(4)+','+CENTER.lng.toFixed(4);
 if(!routeCache.has(cacheKey)){routeCache.set(cacheKey,Promise.allSettled([[[-.0018,-.0013],[.0017,.0014]],[[.0018,-.0012],[-.0014,.0017]]].map(async ([a,b])=>{
 const point=([lat,lng])=>({lat:CENTER.lat+lat,lng:CENTER.lng+lng});
 const resp=await fetch('https://api.mappls.world/v1/routes',{method:'POST',headers:{'X-Mappls-Key':state.key,'Content-Type':'application/json'},body:JSON.stringify({origin:point(a),destination:point(b),profile:'car',geometries:'geojson'}),signal:AbortSignal.timeout(12000)});
 if(!resp.ok)throw Error('Road route unavailable');const data=await resp.json(),r=data.routes?.[0],coords=r?.geojson?.coordinates||(r?.geometry?decodeRoad(r.geometry):[]);
 return coords.filter(p=>Array.isArray(p)&&p.every(Number.isFinite));
 })))}
 const results=await routeCache.get(cacheKey);if(token!==mapToken||!engine)return;
 trafficPaths=results.filter(r=>r.status==='fulfilled'&&r.value.length>1).map(r=>r.value);
 trafficCars=trafficPaths.flatMap((path,i)=>[0,1,2].map((n)=>({id:'traffic-'+i+'-'+n,name:n===1?'City bus':'Auto rickshaw',type:'vehicle',asset:n===1?'city_bus':'auto_rickshaw',path,offset:n/3,start:performance.now(),lat:path[0][1],lng:path[0][0]})));
 if(trafficCars.length){syncLiveModels();trafficAnimation=setInterval(()=>{if(document.hidden||modal)return;for(const c of trafficCars){const t=((performance.now()-c.start)/36000+c.offset)%1,at=t*(c.path.length-1),k=Math.floor(at),f=at-k,a=c.path[k],b=c.path[Math.min(k+1,c.path.length-1)];c.lng=a[0]+(b[0]-a[0])*f;c.lat=a[1]+(b[1]-a[1])*f}scheduleMapModels()},250)}
 scheduleMapModels();
}
function syncRoadGlow(close){
 if(!engine||!trafficPaths.length||close===drawnRoutes)return;drawnRoutes=close;
 trafficPaths.forEach((line,i)=>{try{
 if(mapKind==='3d'){if(close){engine.addLine('raid-glow-'+i,line,{color:'#20dbdf',widthPx:6,casing:'#096e8d'});engine.addLine('raid-core-'+i,line,{color:'#aefcff',widthPx:2})}else{engine.removeLine('raid-glow-'+i);engine.removeLine('raid-core-'+i)}}
 else if(mapKind==='2d'){if(close){engine.drawLine('raid-glow-'+i,line.map(([lng,lat])=>({lng,lat})),{colour:'#147d9b',width:8});engine.drawLine('raid-core-'+i,line.map(([lng,lat])=>({lng,lat})),{colour:'#91f6ee',width:3})}else{engine.removeShape?.('raid-glow-'+i);engine.removeShape?.('raid-core-'+i)}}
 }catch(e){console.warn('Game road glow:',e.message)}});
}
const cam=()=>({lookAt:CENTER,distanceM:zoom,heading:35,pitch:-53});
async function connect(mode='3d'){let token=++mapToken;destroyEngine();setMode('demo');drawCity();status('CONNECTING TO MAPPLS');if(!state.key.startsWith('mpk_')){status('DEMO · NO MAPPLS KEY');return}
 try{
  if(mode==='3d'){
   const {ImmersiveView,isSupported}=await import('./vendor/mappls-immersive.js');
   if(token!==mapToken)return;
   if(!isSupported())throw Error('3D device unsupported');
   // A visible container lets the renderer size itself and request detail immediately.
   setMode('3d');status('MAPPLS · LOADING 3D WORLD');
   const view=new ImmersiveView(mapEl,{apiKey:state.key,baseUrl:'https://api.mappls.world',camera:cam(),controls:'orbit',quality:state.quality,lighting:night?'night':'day',maxPixelRatio:Math.min(2,Math.max(1.5,window.devicePixelRatio||1)),memoryCapMB:matchMedia('(max-width:670px)').matches?300:512,firstPicturePatienceMs:6000,credit:{position:'bottom-left'}});
   engine=view;let settled=false;let lastStatus='';console.info('Mappls 3D canvas size',mapEl.clientWidth,mapEl.clientHeight);
   const live=(s)=>{if(token!==mapToken||engine!==view)return;s=s&&typeof s==='object'&&'scene' in s?s:view.getStatus();
     const fingerprint=JSON.stringify(s);if(fingerprint!==lastStatus){lastStatus=fingerprint;console.info('Mappls 3D layers',fingerprint)}
     if(s?.scene==='live'||s?.imagery==='live'||s?.terrain==='live'){settled=true;status(s.sceneDetail==='detailed'?'MAPPLS · DETAILED 3D':s.scene==='live'?'MAPPLS · 3D WORLD':'MAPPLS · LOADING BUILDINGS')}
     else status('MAPPLS · LOADING 3D WORLD');
   };
   view.on('load',()=>{live();scheduleMapModels()});view.on('move',scheduleMapModels);view.on('moveend',scheduleMapModels);view.on('status',s=>{live(s);scheduleMapModels()});view.setLayerVisible('roads',true);view.setNightLook?.(true);fetchRoads(token);
   view.on('click',({pick})=>{if(pick?.kind==='marker'&&pick.id?.startsWith('raid-'))pinAction(pick.id.slice(5))});
   view.on('error',({message})=>console.warn('Mappls 3D:',message));syncPins();live();
   // The real scene takes longer than a flat map; don't cancel a slow but healthy load.
   setTimeout(()=>{if(token===mapToken&&!settled){status('MAPPLS · 3D STILL CONNECTING');toast('3D tiles are taking longer. You can switch to Flat map.')}},15000);
   setTimeout(()=>{if(token===mapToken&&!settled){console.warn('Mappls 3D timed out after 75 seconds');connect('2d')}},75000);return;
  }
  const {MapplsMap}=await import('./vendor/mappls-maps-gl.js');if(token!==mapToken)return;const m=new MapplsMap(mapEl,{apiKey:state.key,apiBase:'https://api.mappls.world',center:CENTER,zoom:15.8,pitch:50,bearing:20,theme:'dark'});engine=m;
  await Promise.race([m.ready(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Map timeout')),8000))]);if(token!==mapToken||engine!==m)return;
  m.setLayerVisible('buildings3d',true);m.setLayerVisible('traffic',true);m.setLayerVisible('poi',false);m.setLighting(night?{hour:21}:{hour:12});setMode('2d');status('MAPPLS · TRAFFIC MAP');syncPins();m.on('move',scheduleMapModels);m.on('moveend',scheduleMapModels);fetchRoads(token);
 }catch(e){if(token!==mapToken)return;console.warn('Map connection:',e.message);if(mode==='3d'){connect('2d');return}destroyEngine();setMode('demo');status('DEMO · MAP UNAVAILABLE');toast('Live maps unavailable on this device or network. The virtual world is still playable.');drawCity()}
}
// A separate, explicitly illustrative 3D map keeps the entire game playable offline.
let rotation=.68,scale=1,panX=0,panY=0;
let seed=919;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const buildings=[];for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){if(x===0||y===0||x===-3||y===3)continue;for(let j=0;j<3;j++){let ox=rand()*.55-.27,oy=rand()*.48-.24;buildings.push({x:x+ox,y:y+oy,w:.18+rand()*.32,d:.17+rand()*.31,h:.12+rand()*.8,green:rand()<.15,tint:rand()})}}
function drawCity(){if(!ctx||mapKind!=='demo')return;let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;let ratio=Math.min(devicePixelRatio,2);canvas.width=w*ratio;canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);let cs=Math.cos(rotation),sn=Math.sin(rotation),unit=Math.max(w,h)*.102*scale;
 function project(x,y,z=0){let xx=x*cs-y*sn,yy=x*sn+y*cs;return[w*.5+xx*unit+panX,h*.52+yy*unit*.47-z*unit*.86+panY]}
 function poly(pts,fill,stroke){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke()}}
 let g=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.48,Math.max(w,h)*.75);g.addColorStop(0,night?'#18272a':'#3b5654');g.addColorStop(1,'#0b171c');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 for(let x=-10;x<10;x++)for(let y=-10;y<10;y++){let road=x===0||x===-3||x===4||y===0||y===3||y===-4;poly([project(x-.5,y-.5),project(x+.5,y-.5),project(x+.5,y+.5),project(x-.5,y+.5)],road?'#27373a':night?'#213337':'#3b514b','#293b3c');if(road&&(x===0||y===0)){ctx.strokeStyle='#73887b80';ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(...project(x-.5,y));ctx.lineTo(...project(x+.5,y));ctx.stroke();ctx.setLineDash([])}}
 let sorted=buildings.slice().sort((a,b)=>(a.x-b.x)*sn+(a.y-b.y)*cs);
 for(let b of sorted){let x=b.x,y=b.y,z=b.h,w2=b.w,d=b.d;let A=project(x-w2/2,y-d/2),B=project(x+w2/2,y-d/2),C=project(x+w2/2,y+d/2),D=project(x-w2/2,y+d/2),a=project(x-w2/2,y-d/2,z),bb=project(x+w2/2,y-d/2,z),c=project(x+w2/2,y+d/2,z),d2=project(x-w2/2,y+d/2,z);
 if(b.green){let p=project(x,y,.2);ctx.fillStyle='#192f28';ctx.beginPath();ctx.ellipse(p[0],p[1],unit*.14,unit*.17,0,0,7);ctx.fill();ctx.fillStyle='#42664e';ctx.beginPath();ctx.ellipse(p[0]-unit*.03,p[1]-unit*.07,unit*.11,unit*.11,0,0,7);ctx.fill();continue}
 let tint=b.tint;poly([A,B,bb,a],night?'#293b43':'#526e6d');poly([B,C,c,bb],night?'#293942':'#425a60');poly([C,D,d2,c],night?'#334851':'#668486');poly([D,A,a,d2],night?'#253941':'#385959');poly([a,bb,c,d2],night?'#47595d':tint>.6?'#82938b':'#8da5a0','#b4c8b145');if(z>.4){let levels=Math.floor(z/.12);for(let k=1;k<levels;k++){let pp=project(x,y+b.d/2,k*.12),q=project(x+b.w*.35,y+b.d/2,k*.12);ctx.strokeStyle=night&&tint>.5?'#e6b86680':'#c3d6bc45';ctx.beginPath();ctx.moveTo(...pp);ctx.lineTo(...q);ctx.stroke()}}
 }
 demoProject=p=>{const [x,y]=project((p.lng-CENTER.lng)*2100,(p.lat-CENTER.lat)*-2100,.45);return{x,y}};syncLiveModels();
 $('#demoPins').replaceChildren();
}
let drag=null;canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag)return;rotation+=(e.clientX-drag.x)*.003;panY+=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};drawCity()});canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{e.preventDefault();scale=Math.max(.55,Math.min(2,scale+(e.deltaY>0?-.08:.08)));drawCity()},{passive:false});new ResizeObserver(()=>{drawCity();scheduleMapModels()}).observe($('#worldPanel'));
function mapControls(action){if(action!=='lighting'&&action!=='map-mode'&&mapKind==='art')return;if((mapKind==='3d'||mapKind==='2d')&&!engine&&action!=='lighting'&&action!=='map-mode')return;if(action==='recenter'){zoom=850;rotation=.68;scale=1;panX=0;panY=0;if(mapKind==='3d')engine.setCamera(cam(),{animate:true});else if(mapKind==='2d')engine.flyTo({center:CENTER,zoom:15.8,pitch:50,bearing:20});else drawCity()}
 else if(action==='lighting'){night=!night;if(mapKind==='3d'&&engine)engine.setLighting(night?'night':'day');else if(mapKind==='2d'&&engine)engine.setLighting(night?{hour:21}:{hour:12});else drawCity();applyLighting();toast(night?'Night mode':'Day mode')}
 else if(action==='map-mode'){if(mapKind==='3d'){state.viewMode='2d';connect('2d')}else{state.viewMode='3d';connect('3d')}save()}
 else{let inward=action==='zoom-in';if(mapKind==='3d'){const cur=engine.getLookAt?.()||cam();zoom=Math.max(100,Math.min(10000,(cur.distanceM||zoom)*(inward?.7:1.4)));engine.setCamera({...cur,distanceM:zoom},{animate:true,durationMs:300})}else if(mapKind==='2d'){let cur=engine.getCamera();engine.flyTo({...cur,zoom:Math.max(3,Math.min(19,cur.zoom+(inward?1:-1)))})}else{scale=Math.max(.5,Math.min(2,scale*(inward?1.2:.83)));drawCity()}}}
document.addEventListener('click',e=>{const btn=e.target.closest('[data-action]');if(!btn||btn.disabled)return;const a=btn.dataset.action,id=btn.dataset.id;
 switch(a){case'world':case'close':close();break;case'object':popupObject(id);break;case'claim':claim(id);break;case'pin':pinAction(id);break;
 case'collection':collection();break;case'book':book();break;case'gallery':gallery();break;case'inspect-model':inspectModel(id);break;case'tutorial':close();tutorial.start(true);break;case'toggle-deck':toggleDeck(id);break;case'auto-deck':state.deck=state.cards.slice().sort((a,b)=>b.level-a.level).slice(0,8).map(c=>c.id);save();collection();toast('Deck built with strongest cards.');break;
 case'fusion':fusion();break;case'fusion-select':{if(fusionIds.includes(id))fusionIds=fusionIds.filter(x=>x!==id);else{let c=state.cards.find(x=>x.id===id),first=state.cards.find(x=>x.id===fusionIds[0]);if(first&&first.level!==c.level){toast('Both cards must share a level.');return}if(fusionIds.length===2)fusionIds.shift();fusionIds.push(id)}keepTypes=[];fusion();break}case'keep-type':if(keepTypes.includes(id))keepTypes=keepTypes.filter(t=>t!==id);else if(keepTypes.length<2)keepTypes.push(id);fusion();break;case'do-fuse':doFuse();break;
 case'bosses':if(battle&&!battle.result)battleUI();else bosses();break;case'fight-paper':startFight('paper');break;case'fight':startFight(id);break;case'play-card':if(!battle||battle.result||!battle.hand.some(c=>c.id===id))break;if(selected.includes(id))selected=selected.filter(x=>x!==id);else if(selected.length<2)selected.push(id);else{toast('Deselect a card first.');return}battleUI();break;
 case'auto-play':{if(!battle||battle.result)break;let best=-Infinity,chosen=[];let hit=battle.boss.pattern[(battle.turn-1)%4];for(let i=0;i<battle.hand.length;i++)for(let j=i+1;j<battle.hand.length;j++){const pair=[battle.hand[i],battle.hand[j]],v={attack:0,shield:0,heal:0};for(const t in v)v[t]=pair.reduce((n,c)=>n+(c.values[t]||0),0)+(pair.every(c=>c.values[t])?2:0);const score=v.attack>=battle.bossHP?100:v.attack+Math.min(v.shield,hit)*.9+Math.min(v.heal,20-battle.hp)*.9-(Math.max(0,hit-v.shield)>=battle.hp+Math.min(v.heal,20-battle.hp)?80:0);if(score>best){best=score;chosen=pair.map(c=>c.id)}}selected=chosen;battleUI();break}
 case'resolve':if(!battle||battle.result||selected.length!==2)break;try{resolve(battle,selected);selected=[];if(battle.result==='win'&&!battle.winRecorded){state.wins++;state.defeated[battle.boss.id]=true;battle.winRecorded=true;storeRaid();refresh()}else storeRaid();battleUI();turnEffect()}catch(e){toast(e.message)}break;case'reward':reward(id);break;case'retry':{if(!battle?.result)break;const id=battle.boss.id;battle=null;storeRaid();close();startFight(id);break}case'finish':battle=null;selected=[];storeRaid();close();break;
 case'office':office();break;case'enter-code':enterCode($('#roomCode').value);break;case'room':room(id);break;case'room-collect':{let i=Number(id),rec=state.rooms[roomName];if(rec.items.includes(i))return;rec.items.push(i);addCard(rooms[roomName][i],rec.gold[i]?2:1);let video=$('#camera'),button=btn;button.disabled=true;button.innerHTML='✓<small>Collected</small>';refresh();toast(rooms[roomName][i]+' added to collection!');break}
 case'camera':camera();break;case'scan':show('scanner',head('Scan room sticker','Camera QR scanning works on supported browsers.')+'<div class="camera-box"><video id="camera" autoplay playsinline muted></video></div><button class="primary full" data-action="start-scan">Start camera scan</button><button class="text-button" data-action="office">Enter code instead</button>',true);break;case'start-scan':camera(true);break;
 case'adventure':switchArt();break;case'live-3d':state.viewMode='3d';save();connect('3d');break;case'live-2d':state.viewMode='2d';save();connect('2d');break;case'settings':settings();break;case'save-quality':{state.quality=$('#quality').value;save();if(mapKind==='3d'&&engine){engine.setQuality(state.quality);toast('3D quality: '+state.quality)}else toast('Saved for Live 3D');close();break}case'save-key':{state.quality=$('#quality')?.value||state.quality;let k=$('#key').value.trim();if(!/^mpk_[A-Za-z0-9_-]+$/.test(k)){toast('Enter a publishable mpk_ key.');return}state.key=k;routeCache.clear();state.viewMode='3d';save();close();connect();break}case'demo':state.viewMode='demo';save();mapToken++;destroyEngine();setMode('demo');status('DEMO · VIRTUAL DISTRICT');drawCity();close();break;
 case'reset-confirm':show('settings',head('Reset progress?','This removes local collection, fusions and raid wins on this device.')+'<button class="primary full" data-action="reset">Reset local progress</button><button class="text-button" data-action="settings">Cancel</button>',true);break;case'reset':{let cards=starter();state={cards,deck:cards.map(c=>c.id),collected:[],fusions:0,wins:0,defeated:{},rewards:{},rooms:{},key:state.key,quality:state.quality};battle=null;selected=[];fusionIds=[];keepTypes=[];refresh();close();switchArt();tutorial.start();break}
 case'recenter':case'zoom-in':case'zoom-out':case'lighting':case'map-mode':mapControls(a);break;
 }
});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal)close()});document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera()});
function useLocation(){return new Promise(resolve=>{if(!navigator.geolocation){toast('Location unavailable. Roam from home in Indiranagar.');resolve(false);return}navigator.geolocation.getCurrentPosition(pos=>{const old={...CENTER},lat=pos.coords.latitude,lng=pos.coords.longitude;for(const p of allPins){p.lat+=lat-old.lat;p.lng+=lng-old.lng}CENTER.lat=lat;CENTER.lng=lng;$('.location h1').textContent='Your area';toast('Location used for this session only. Checkpoints remain virtual.');resolve(true)},()=>{toast('Location not shared. Roaming in Indiranagar.');resolve(false)},{enableHighAccuracy:false,timeout:7000,maximumAge:60000})})}
tutorial=initTutorial({getState:()=>state,saveState:save,cardHTML,useLocation,lock:on=>{ $('#app').inert=on; if(on){close();$('#app').inert=true;} },finish:completed=>{
  if(!state.tutorialReward){const prize=fuse(makeCard('Pen'),makeCard('Pencil'));state.cards.push(prize);const coffee=addCard('Filter coffee');if(state.wins===0&&state.fusions===0&&state.collected.length===0&&state.deck.length===8){let atk=state.deck.findIndex(id=>state.cards.find(c=>c.id===id)?.values.attack);let heal=state.deck.findIndex(id=>state.cards.find(c=>c.id===id)?.values.heal);if(atk>=0)state.deck[atk]=prize.id;if(heal>=0)state.deck[heal]=coffee.id}state.tutorialReward=true}
  state.tutorialDone=true;delete state.tutorial;save();refresh();switchArt();toast(completed?'Training complete! Twin Quill and Filter Coffee added.':'Welcome to Bangalore! Your starter cards are ready.');
}});
refresh();applyLighting();
if(!state.tutorialDone||state.tutorial){setMode('art');status('ILLUSTRATED ADVENTURE');tutorial.start()}else if(state.viewMode==='3d'||state.viewMode==='2d')connect(state.viewMode);else if(state.viewMode==='demo'){setMode('demo');status('DEMO · VIRTUAL DISTRICT');drawCity()}else{setMode('art');status('ILLUSTRATED ADVENTURE')}

