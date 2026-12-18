'use strict';
window.CharacterStudio=(()=>{
 const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s)),listen=(id,fn)=>$(id).onclick=fn;
 const copy=x=>JSON.parse(JSON.stringify(x)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), icon=LabIcon;
 const scene=LabScene,rig=LabRig,clips=LabMotion.clips;
 const list=[...Creatures.roster,...LabRoster.list.filter(x=>x.category==='HD'),{id:'rat-king',name:'Rat King',description:'A gutter king and his living swarm.',category:'HD'},{id:'djinn',name:'Djinn',description:'A storm spirit with a crown of fire.',category:'HD'},...LabRoster.list.filter(x=>x.category!=='HD')];
 const meta=id=>list.find(x=>x.id===id),clipInfo=id=>Creatures.info(doc?.id,id);
 const gearSet=id=>StudioArmory.catalog(id),stock=id=>Wardrobe.normalize(id,Slots.empty());
 let linked=Slots.empty();
 const shares=()=>!!linked;
 function activeGear(d){
  const g=shares(d.id)?linked:d.gear;
  return Wardrobe.normalize(d.id,{...g,count:d.gear.count})
 }
 const packet=()=>copy({...doc,gear:activeGear(doc)});
 const remember=()=>copy({...doc,_preview:linked});
 const pairs=new Map();
 for(const x of list.filter(q=>q.id.endsWith('-hd'))){const base=x.id==='frog-hd'?'frogfolk':x.id.slice(0,-3);pairs.set(x.id,base);pairs.set(base,x.id)}
 const start=id=>({id,gear:stock(id),tracks:{},clip:'idle',tick:0});
 const cache=new Map(),library=new Map(),thumbs=[],past=[],future=[];
 const previous='sunder.studio.v1.',locals='sunder.studio.slots.',fileTag='sunder.character-studio.v1';
 const xyz=['X','Y','Z','X','Y','Z','%'],colors=['#ec8e8a','#7cd1ae','#83b6ff','#ec8e8a','#7cd1ae','#83b6ff','#eac48a'];
 const limits=[180,180,180,45,45,45,200];
 let handSide='R';
 let doc,model,tab='gear',selection='uArmR',slot='main',poseJoint='uArmR',playing=true,spin=false,repeat=true,showRig=false,dirty=true,timeFloat=0;
 let drag=null,undoHold=null,debounce,reportTimeout,markers={},last=0,previewId=0,keyContext='',savedOk=true;
 const ctx=$('skeleton').getContext('2d');
 const pressed=(el,y)=>el.setAttribute('aria-pressed',String(y));
 const button=(sel,attr,val)=>all(sel).forEach(e=>pressed(e,e.dataset[attr]===val));
 const options=(el,opts,value)=>{
  const frag=document.createDocumentFragment();let group='',box=frag;
  for(const x of opts){
   if((x.group||'')!==group){
    group=x.group||'';box=group?document.createElement('optgroup'):frag;
    if(group){box.label=group;frag.append(box)}
   }
   box.append(new Option(x.name,x.id))
  }
  el.replaceChildren(frag);el.value=value
 };
 function say(t){clearTimeout(reportTimeout);$('toast').textContent=t;$('toast').hidden=false;reportTimeout=setTimeout(()=>$('toast').hidden=true,2400)}
 function setIcon(el,n,title){el.innerHTML=icon(n);el.title=title;el.setAttribute('aria-label',title)}
 function validate(d){
  if(!d||!meta(d.id)||!clipInfo(d.clip)||!d.gear||(typeof d.gear.armor!=='boolean'&&typeof d.gear.torso!=='string'))throw Error('Invalid character or animation.');
  const g=gearSet(d.id),a=g.main.find(x=>x.id===d.gear.main),b=g.off.find(x=>x.id===d.gear.off);
  if(!a||!b||(a.twoH&&b.id))throw Error('Invalid equipment.');
  const tick=v=>{if(!Number.isInteger(v)||v<0||v>1000)throw Error('Invalid time.');return v};
  const pose=p=>{
   const clean={};for(const [n,v] of Object.entries(p)){
    if(!Object.hasOwn(rig.names,n)||!Array.isArray(v)||v.length!==7||!v.every((x,i)=>Number.isFinite(x)&&(n.startsWith("fingers")?x>=0&&x<=100:Math.abs(x)<=limits[i]&&(i!==6||x>=20))))throw Error('Invalid joint data.');
    clean[n]=v.slice();
   }
   return clean
  };
  const tracks={};for(const [name,t] of Object.entries(d.tracks)){
   if(!clipInfo(name)||!Array.isArray(t.keys)||t.keys.length>1001)throw Error('Invalid timeline.');
   const keys=t.keys.map(x=>({t:tick(x.t),pose:pose(x.pose)})).sort((a,b)=>a.t-b.t);
   if(keys.some((x,i)=>i&&x.t===keys[i-1].t))throw Error('Duplicate keys.');
   tracks[name]={base:pose(t.base),keys}
  }
  return {id:d.id,clip:d.clip,tick:tick(d.tick),tracks,gear:Wardrobe.normalize(d.id,d.gear)}
 }
 function load(id){
  if(library.has(id))return library.get(id);
  let y=start(id);
  try{
   const current=localStorage.getItem(locals+id),raw=current||localStorage.getItem(previous+id);
   if(raw){const v=validate(JSON.parse(raw));if(v.id===id)y=current?v:{...v,gear:{...stock(id),count:v.gear.count}}}
  }catch{savedOk=false}
  library.set(id,y);return y
 }
 function persist(){
  clearTimeout(debounce);
  if(!doc)return;
  try{localStorage.setItem(locals+doc.id,JSON.stringify(doc));localStorage.setItem(locals+'last',doc.id);localStorage.setItem(locals+'shared-preview',JSON.stringify(linked))}catch{savedOk=false}
 }
 function edited(){dirty=true;clearTimeout(debounce);debounce=setTimeout(persist,350)}
 function syncUndo(){$('undo').disabled=!past.length;$('redo').disabled=!future.length}
 function history(){
  past.push(remember());if(past.length>80)past.shift();future.length=0;syncUndo()
 }
 function restore(from,to){
  if(!from.length)return;
  pause();persist();const prev=from.pop();to.push(remember());linked=prev._preview??null;delete prev._preview;library.set(prev.id,prev);
  enter(prev.id,true);syncUndo();persist()
 }
 function create(id,gear){
  const key=JSON.stringify([id,...Slots.all.map(k=>gear[k]),gear.count]);
  if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v}
  const m=Wardrobe.make(id,Wardrobe.normalize(id,copy(gear)));rig.sample(m,'idle',0);scene.getDim(m);
  let n=0;m.root.traverseVisible(x=>{if(x.isMesh)n+=(x.geometry.index||x.geometry.attributes.position).count/3*(x.isInstancedMesh?x.count:1);else if(x.isSprite)n+=2});
  m.tris=Math.round(n);
  cache.set(key,m);
  if(cache.size>11){
    const [first,old]=cache.entries().next().value;
    cache.delete(first);
    if(old!==model){
     const keep=new Set();for(const v of cache.values())v.root.traverse(x=>{keep.add(x.geometry);keep.add(x.material)});
     old.root.traverse(x=>{if(x.geometry&&!keep.has(x.geometry))x.geometry.dispose();if(x.material?.dispose&&!keep.has(x.material))x.material.dispose()})
    }
  }
  return m
 }
 function track(){return doc.tracks[doc.clip]||(doc.tracks[doc.clip]={base:{},keys:[]})}
 function pose(){return rig.evaluate(track(),doc.tick)}
 function current(){return track().keys.find(x=>x.t===doc.tick)}
 function putKey(data){
  const t=track();let k=current();if(k)k.pose=data;
  else{t.keys.push({t:doc.tick,pose:data});t.keys.sort((x,y)=>x.t-y.t)}
 }
 function changePose(f){
  const p=copy(pose());f(p);
  if(track().keys.length)putKey(p);else track().base=p;
  edited();updateTime();updateFields();
 }
 function key(){
  pause();if(current()){say('This frame already has a key.');return}
  history();putKey(copy(pose()));edited();updateTime();say('Keyframe added')
 }
 function drop(){
  pause();const k=current();if(!k)return;
  history();track().keys=track().keys.filter(x=>x!==k);
  if(!track().keys.length)track().base=k.pose;
  updateFields();updateTime();edited()
 }
 function startRoster(){
  const frag=document.createDocumentFragment();
  for(const category of ['HD','Game']){
   const div=document.createElement('div');div.className='section';div.dataset.section=category;div.textContent=category==='HD'?'High detail':'Game roster';frag.append(div);
   for(const x of list.filter(a=>a.category===category)){
    const el=document.createElement('button');el.className='char';el.dataset.id=x.id;el.title=x.description;
    const can=document.createElement('canvas');can.width=can.height=100;can.setAttribute('aria-hidden','true');el.append(can,document.createTextNode(x.name));
    if(x.category==='HD'){const mark=document.createElement('small');mark.textContent='HD';el.append(mark)}
    el.onclick=()=>enter(x.id);frag.append(el);
    if(window.LabFaces?.[x.id]){
     const photo=new Image();photo.onload=()=>{can.getContext('2d').drawImage(photo,0,0,can.width,can.height)};
     photo.onerror=()=>thumbs.push({x,can});photo.src=LabFaces[x.id]
    }else thumbs.push({x,can})
   }
  }
  $('roster').append(frag);$('count').textContent=list.length;
  $('search').oninput=()=>{
    const term=$('search').value.trim().toLowerCase();let n=0;
    for(const b of all('.char')){const x=meta(b.dataset.id);b.hidden=!(x.name+' '+x.id+' '+x.category+' '+x.description).toLowerCase().includes(term);if(!b.hidden)n++}
    for(const h of all('.section'))h.hidden=!all('.char:not([hidden])').some(el=>meta(el.dataset.id).category===h.dataset.section);
    $('count').textContent=n;
    if(!n){if(!$('none')){const p=document.createElement('p');p.id='none';p.textContent='No matching characters.';$('roster').append(p)}}else $('none')?.remove()
  }
 }
 function thumbnail(){
  const {x,can}=thumbs[previewId++],m=create(x.id,stock(x.id));
  rig.sample(m,'idle',.1);scene.portrait(m,can);dirty=true
 }
 function enter(id,force=false){
  if(doc?.id===id&&!force)return;
  if(doc&&!force)persist();
  const changed=doc?.id!==id;
  const hd=Wardrobe.hd(id),spider=id==='arachnid',gorgon=id==='gorgon',hands=hd&&!spider;
  const canFocus={helmet:true,grip:hands,rightHand:hands,leftHand:hands,tail:gorgon||['wolf-form-hd','reptilian-hd'].includes(id),feet:hands&&id!=='djinn'&&!gorgon};
  $('anatomy').hidden=!Wardrobe.creature(id);
  $('detailView').textContent=spider?'Fangs & eyes':'Snake crown';
  $('strideView').textContent=spider?'Footwork':'Full coil';
  $('view').querySelector('[value="face"]').textContent=spider?'Fangs':gorgon?'Crown':'Portrait';
  $('view').querySelector('[value="tail"]').textContent=gorgon?'Coil':'Tail';
  for(const slot of ['main','off']){
   const label=spider?(slot==='main'?'Main mount':'Side mount'):(slot==='main'?'Main hand':'Off hand');
   document.querySelector('[for='+slot+'Item]').textContent=label;
   document.querySelector('[data-slot='+slot+']').textContent=label
  }
  $('twohand').textContent=spider?'This item uses both mounts.':'This item uses both hands.';
  for(const opt of $('view').options)if(opt.value in canFocus)opt.hidden=!canFocus[opt.value];
  const angle=$('view').value;
  const keepView=canFocus[angle]?angle:linked&&doc&&['rear','top','side','face'].includes(angle)?angle:'front';
  doc=load(id);timeFloat=doc.tick;model=create(id,activeGear(doc));scene.activate(model);
  if(changed){scene.reset(keepView);$('view').value=spin?'orbit':keepView;$('toast').hidden=true;document.querySelector('.insides')?.scrollTo(0,0)}
  if(!changed&&$('view').value==='face')scene.reset('face');
  $('swapLook').hidden=!pairs.has(id);
  $('swapLook').textContent=id.endsWith('-hd')?'View original':'View HD';
  $('pack').hidden=id!=='rat-king';
  button('[data-pack]','pack',String(doc.gear.count));
  const rat=id==='rat-king';
  for(const el of all('[data-clip]')){
   const n=el.dataset.clip,info=clipInfo(n);
   el.querySelector('span').textContent=info.name;el.title=info.help||info.name;
   el.querySelector('svg').outerHTML=rat?LabKing.icon(n):Wardrobe.creature(id)?Creatures.icon(id,n):icon(n);
  }
  $('title').textContent=meta(id).name;$('tris').textContent=model.tris.toLocaleString('en-US')+' triangles';
  for(const el of all('.char')){
    const sel=el.dataset.id===id;
    el.classList.toggle('current',sel);pressed(el,sel);
    if(sel&&(force||!last)){
     if(el.hidden){$('search').value='';$('search').oninput()}
     el.scrollIntoView({block:'nearest'})
    }
  }
  updateGear();showTab(tab);updateTime();edited()
 }
 function clip(id){
  if(doc.clip!==id){doc.clip=id;seek(0);edited()}else seek(0);
  play(true)
 }
 function play(on){
  playing=on;if(on&&doc.tick===1000)seek(0);
  setIcon($('play'),on?'pause':'play',on?'Pause (Space)':'Play (Space)');
  if(!on){updateTime();updateFields();edited()}
 }
 function pause(){if(playing)play(false)}
 function seek(q){
  timeFloat=clamp(q,0,1000);doc.tick=Math.round(timeFloat);updateTime();updateFields();dirty=true
 }
 function scrub(q){pause();seek(q);edited()}
 function step(s){const frames=Math.round(30*clipInfo(doc.clip).seconds);scrub((Math.round(doc.tick*frames/1000)+s)*1000/frames)}
 function updateTime(){
  const t=track(),ci=clipInfo(doc.clip),here=!!current();
  $('time').value=doc.tick;$('scrub').style.setProperty('--pos',doc.tick/10+'%');
  $('stamp').textContent=(doc.tick/1000*ci.seconds).toFixed(2);$('duration').textContent='/ '+ci.seconds.toFixed(2)+'s';
  const sig=[doc.id,doc.clip,...t.keys.map(x=>x.t)].join('|');
  if(sig!==keyContext){
   keyContext=sig;button('[data-clip]','clip',doc.clip);
   $('keys').replaceChildren(...t.keys.map(k=>{
    const b=document.createElement('button');b.style.left=k.t/10+'%';b.title='Go to '+(k.t*ci.seconds/1000).toFixed(3)+'s';b.setAttribute('aria-label',b.title);b.dataset.tick=k.t;b.onclick=()=>scrub(k.t);return b
   }));
   $('keycount').textContent=t.keys.length;
   $('keytip').textContent=t.keys.length?'Adjust another frame to add a key. Click a diamond on the timeline to revisit it.':'Edits apply to the whole clip. Add a keyframe to vary the pose over time.'
  }
  for(const el of $('keys').children)pressed(el,+el.dataset.tick===doc.tick);
  $('dropKey').disabled=!here||playing;$('key').disabled=here&&!playing;
  $('resetPose').disabled=!(t.keys.length||Object.keys(t.base).length);
 }

 function selectJoint(n){
  if(!rig.available(model).includes(n))return;
  if(n.startsWith('wrist')){handSide=n.at(-1);showTab('hands');if(scene.focus?.endsWith('Hand'))focusHand()}
  else if(['off','main'].includes(n)){slot=n;showTab('gear')}
  else{poseJoint=n;showTab('pose')}
 }
 function showTab(t){
  $('handsTab').hidden=!model.hands;
  if(t==='hands'&&!model.hands)t='pose';
  if(t!==tab)document.querySelector('.insides').scrollTop=0;
  $('handsPanel').hidden=t!=='hands';button('[data-hand]','hand',handSide);
  tab=t;button('[data-tab]','tab',t);$('gearPanel').hidden=t!=='gear';$('posePanel').hidden=t!=='pose';
  const available=rig.available(model);
  if(!available.includes(poseJoint))poseJoint=model.spider?'carapace':'uArmR';
  if(!available.includes(slot))slot=available.includes('main')?'main':'off';
  selection=t==='hands'?'wrist'+handSide:t==='gear'?slot:poseJoint;
  const opts=available.filter(n=>n!=='main'&&n!=='off');
  options($('joint'),opts.map(id=>({id,name:rig.names[id]})),poseJoint);
  $('mirror').hidden=!/[LR]$/.test(poseJoint);
  $('offsets').hidden=tab!=='gear';$('transforms').hidden=!available.includes(selection);
  for(const el of all('[data-slot]')){el.disabled=!available.includes(el.dataset.slot);pressed(el,!el.disabled&&el.dataset.slot===slot)}
  diagram();updateFields();dirty=true
 }
 function updateGear(){
  const d=activeGear(doc),g=gearSet(doc.id),a=g.main.find(x=>x.id===d.main),hd=Wardrobe.hd(doc.id);
  $('inspectGrip').hidden=!hd||!!model.spider;
  $('linked').checked=!!linked;
  for(const key of Slots.all){
    const el=$(key+'Item');el.value=d[key];el.classList.toggle('filled',!!el.value);
    el.title=el.selectedOptions[0]?.textContent||''
  }
  $('clearGear').disabled=!Slots.all.some(key=>d[key]);
  $('offItem').disabled=!!a.twoH;$('twohand').hidden=!a.twoH
 }
 function gear(delta){
  const old=activeGear(doc);
  const g=Wardrobe.normalize(doc.id,{...old,...delta});
  const main=gearSet(doc.id).main.find(x=>x.id===g.main);
  if(!main||!gearSet(doc.id).off.some(x=>x.id===g.off))throw Error('Unrecognized gear');
  if(main.twoH)g.off='';
  if(JSON.stringify(g)===JSON.stringify(old))return;
  history();
  if(shares(doc.id)){const {count,...rest}=g;linked=rest;if(doc.id==='rat-king')doc.gear.count=count}
  else doc.gear=g;
  if(delta.main!==undefined)slot='main';if(delta.off!==undefined&&!g.main)slot='off';
  enter(doc.id,true)
 }
 function diagram(){
  const p=rig.points,have=rig.available(model).filter(n=>n!=='main'&&n!=='off'),half=!have.includes('thighR');
  const lines=rig.paths.map(path=>path.filter(n=>have.includes(n))).filter(x=>x.length>1);
  const s=model.spider?'0 -5 248 147':half?'0 -8 248 139':'0 0 248 170';
  let svg='<svg role="group" aria-label="Joint map" viewBox="'+s+'"><g stroke="#677487" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.8">';
  for(const path of lines)svg+='<polyline points="'+path.map(k=>p[k].join(',')).join(' ')+'"/>';
  if(!model.spider)svg+='<path d="M70 67 46 88M178 67 202 88" stroke-width="3"/>';
  if(half&&(model.id==='djinn'||model.id==='gorgon'))svg+='<path d="M124 84 Q153 94 125 104T125 121" stroke="#70bcbc" stroke-width="2" stroke-dasharray="2 5"/>';
  if(!half)svg+='<path d="M92 151 82 155M156 151 166 155"/>';
  svg+='</g><text x="14" y="21">R</text><text x="225" y="21">L</text>';
  for(const n of have){
   const r=n==='head'?9:n==='torso'?6:5,on=n===selection;
   svg+='<g transform="translate('+p[n].join(' ')+')" data-bone="'+n+'" tabindex="0" role="button" aria-label="'+rig.names[n]+'"><title>'+rig.names[n]+'</title><circle r="13" fill="transparent"/>';
   if(on)svg+='<circle r="'+(r+6)+'" fill="#eac48a2a" stroke="#eac48a" stroke-width="1.3"/>';
   svg+='<circle class="node" r="'+r+'" stroke="'+(on?'#ffe3af':'#bec8db')+'" fill="'+(on?'#efc788':'#252d3a')+'" stroke-width="1.6"/></g>'
  }
  $('map').innerHTML=svg+'</svg>';
  for(const g of all('[data-bone]')){
   g.onclick=()=>selectJoint(g.dataset.bone);g.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();g.onclick()}}
  }
 }
 function beginHold(id){pause();if(undoHold!==id){history();undoHold=id}}
 function focusHand(){view(handSide==='R'?'rightHand':'leftHand')}
 function setupHands(){
  listen('focusHand',()=>scene.focus===(handSide==='R'?'rightHand':'leftHand')?view('front'):focusHand());
  for(const el of all('[data-hand]'))el.onclick=()=>selectJoint('wrist'+el.dataset.hand);
  const choose=name=>{
    pause();history();
    changePose(p=>{
     const k='fingers'+handSide;
     if(!name)delete p[k];else p[k]=[...StudioHands.presets[name],100]
    })
  };
  listen('autoFingers',()=>choose(''));
  for(const name in StudioHands.presets){
    const b=document.createElement('button');b.dataset.gesture=name;b.textContent=name;b.onclick=()=>choose(name);$('handPresets').append(b)
  }
  for(const [i,label] of ['Thumb','Index','Middle','Ring','Little','Spread'].entries()){
    const d=document.createElement('div');d.className='axis';d.id='curlRow'+i;
    d.innerHTML='<label for="curl'+i+'">'+label+'</label><input id="curl'+i+'" type="range" min="0" max="100" step="1"><output id="curlVal'+i+'" for="curl'+i+'"></output>';
    $('fingerFields').append(d);const el=$('curl'+i);
    el.onpointerdown=pause;
    el.oninput=()=>{
     const v=el.valueAsNumber;
     beginHold(el.id);
     changePose(p=>{
      const k='fingers'+handSide,row=p[k],auto=model.hands[handSide].auto;
      const next=row?auto.map((x,j)=>x+(row[j]-x)*row[6]/100):auto.slice();
      next[i]=v;p[k]=[...next.map(x=>clamp(x,0,100)),100]
     })
    };
    el.onchange=el.onblur=()=>{undoHold=null}
  }
 }
 function syncHands(data){
   if(tab!=='hands'||!model.hands)return;
   const h=model.hands[handSide],row=data['fingers'+handSide],values=row?h.auto.map((x,i)=>x+(row[i]-x)*row[6]/100):h.auto;
   $('focusHand').textContent=scene.focus===(handSide==='R'?'rightHand':'leftHand')?'Full body':'Focus hand';
   $('gripState').textContent=row?'Manual':h.grip?'Auto grip':'Animated';
   pressed($('autoFingers'),!row);
   const name=row&&row[6]===100?Object.keys(StudioHands.presets).find(n=>StudioHands.presets[n].every((x,j)=>row[j]===x)):'';
   button('[data-gesture]','gesture',name);
   $('curlRow4').hidden=h.frog;
   for(let i=0;i<6;i++){
    const v=Math.round(values[i]),el=$('curl'+i);
    el.value=v;el.parentElement.style.setProperty('--b',v+'%');$('curlVal'+i).value=v
   }
 }
 function makeFields(){
  for(let i=0;i<7;i++){
   const d=document.createElement('div'),lo=i===6?20:-limits[i],hi=limits[i],suffix=i<3?'°':i<6?'cm':'%',name=(i<3?'Rotation '+xyz[i]:i<6?'Position '+xyz[i]:'Scale');
   d.className='axis';d.style.setProperty('--axis',colors[i]);
   d.innerHTML='<b>'+xyz[i]+'</b><input type="range" id="r'+i+'" aria-label="'+name+'" min="'+lo+'" max="'+hi+'" step="1"><label><input id="n'+i+'" type="number" aria-label="'+name+' value" min="'+lo+'" max="'+hi+'" step="1"><span>'+suffix+'</span></label>';
   $(i<3?'rotation':i<6?'position':'scale').append(d);
   const a=$('r'+i),b=$('n'+i);
   const change=el=>{
    if(el.value===''||!Number.isFinite(el.valueAsNumber))return;
    beginHold(el.id);const v=clamp(el.valueAsNumber,lo,hi);
    changePose(p=>{const row=p[selection]||(p[selection]=rig.neutral.slice());row[i]=v})
   };
   for(const el of [a,b]){
    el.oninput=()=>change(el);
    el.onchange=()=>{undoHold=null;updateFields(true)};
    el.onblur=()=>{undoHold=null;updateFields(true)};
    el.onkeydown=e=>{if(e.key==='Enter')el.blur()};
    el.onpointerdown=()=>pause()
   }
  }
 }
 function updateFields(force=false){
  if(!doc)return;
  const data=pose(),row=data[selection]||rig.neutral;
  for(let i=0;i<(tab==='gear'?7:3);i++){
   const a=$('r'+i),b=$('n'+i),val=Math.round(row[i]*10)/10;
   a.value=val;if(force||document.activeElement!==b)b.value=val;
   const center=rig.neutral[i],pct=x=>100*(x-Number(a.min))/(Number(a.max)-Number(a.min));
   a.style.setProperty('--a',pct(Math.min(center,val))+'%');a.style.setProperty('--b',pct(Math.max(center,val))+'%')
  }
  $('zero').disabled=!data[selection];syncHands(data);
 }
 function syncRig(){
  $('skeleton').hidden=!showRig;pressed($('rig'),showRig);dirty=true
 }
 function overlay(w,h){
  if(!showRig)return;
  const canvas=$('skeleton'),ratio=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  markers=rig.markers(model,scene.camera,w,h);
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const path of rig.paths){
   const pts=path.filter(n=>markers[n]);if(pts.length<2)continue;
   if(model.c.mainDef?.wtype==='bow'&&pts.at(-1)==='main')pts.pop();
   ctx.beginPath();for(const n of pts)ctx.lineTo(...markers[n]);
   ctx.strokeStyle='#0e1727b0';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#d2fff8c9';ctx.lineWidth=1.6;ctx.stroke()
  }
  for(const [n,[x,y]] of Object.entries(markers)){
   const on=n===selection;ctx.beginPath();ctx.arc(x,y,on?8:5.5,0,Math.PI*2);ctx.fillStyle=on?'#ffcf81':'#94f2db';ctx.fill();ctx.strokeStyle='#0a1726';ctx.lineWidth=2;ctx.stroke();
   if(on){ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.strokeStyle='#fff1c6';ctx.lineWidth=1.6;ctx.stroke()}
  }
 }
 const markerAt=(x,y)=>showRig&&Object.keys(markers).sort((a,b)=>Math.hypot(x-markers[a][0],y-markers[a][1])-Math.hypot(x-markers[b][0],y-markers[b][1])).find(n=>Math.hypot(x-markers[n][0],y-markers[n][1])<14);
 function turn(on){spin=on;pressed($('spin'),on);if(on)$('view').value='orbit'}
 function view(mode){turn(false);scene.reset(mode);$('view').value=mode;dirty=true}
 function setupCanvas(){
  const cv=scene.canvas,cam=scene.cam;
  cv.oncontextmenu=e=>e.preventDefault();
  cv.onpointerdown=e=>{
   if(!e.isPrimary)return;
   const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
   const pan=e.shiftKey||e.button!==0,n=!pan&&markerAt(x,y);turn(false);
   if(n){pause();selectJoint(n)}
   drag={x,y,cam:{...cam},pan,n,moved:false,base:n?(pose()[n]||rig.neutral).slice():null};cv.setPointerCapture(e.pointerId)
  };
  cv.onpointermove=e=>{
   if(!e.isPrimary)return;
   const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
   if(!drag){cv.style.cursor=markerAt(x,y)?'move':'grab';return}
   const dx=x-drag.x,dy=y-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<3)return;
   drag.moved=true;
   if(drag.n){
    beginHold('handle');
    changePose(p=>{const a=drag.base.slice();a[0]=clamp(Math.round(a[0]+dy*.62),-180,180);const i=e.altKey?1:2;a[i]=clamp(Math.round(a[i]-dx*.62),-180,180);p[drag.n]=a})
   }else{
    if(drag.pan){
     const unit=(scene.camera.top-scene.camera.bottom)/r.height;
     cam.panX=drag.cam.panX-dx*unit;cam.panY=drag.cam.panY+dy*unit
    }else{
     cam.yaw=drag.cam.yaw-dx*.009;cam.pitch=clamp(drag.cam.pitch+dy*.006,-.25,1.52)
    }
    $('view').value='orbit';dirty=true
   }
  };
  cv.onpointerup=e=>{
   if(!e.isPrimary||!drag)return;
   if(!drag.moved&&!drag.pan&&!drag.n){
    const n=rig.pick(model,scene.camera,drag.x/cv.clientWidth*2-1,1-2*drag.y/cv.clientHeight);
    if(n){selectJoint(n);say(rig.names[n]+' selected')}
   }
   drag=null;undoHold=null
  };
  cv.onlostpointercapture=cv.onpointercancel=()=>{drag=null;undoHold=null};
  cv.ondblclick=()=>view('front');
  cv.addEventListener('wheel',e=>{
   e.preventDefault();const old=cam.zoom;cam.zoom=clamp(old*Math.exp(-clamp(e.deltaY,-180,180)*.0014),.42,5);
   const r=cv.getBoundingClientRect(),q=(scene.camera.top-scene.camera.bottom)*(1-old/cam.zoom);
   cam.panX+=q*(e.clientX-r.left-r.width/2)/r.height;cam.panY+=q*(.5-(e.clientY-r.top)/r.height);
   $('view').value='orbit';dirty=true
  },{passive:false});
  new ResizeObserver(()=>{dirty=true}).observe($('stage'))
 }

 function download(blob,name){
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;
  link.click();setTimeout(()=>URL.revokeObjectURL(url),8000)
 }
 function save(){
  pause();persist();const pack={format:fileTag,character:packet()};
  download(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),'Sunder-'+doc.id+'-'+doc.clip+'.json');say('Studio file exported')
 }
 function importPose(pack){
  if(!pack||pack.format!==fileTag)throw Error('Choose a Sunder Studio JSON file.');
  const y=validate(pack.character);pause();persist();
  const prior=load(y.id);past.push(copy({...prior,_preview:linked}));linked=null;future.length=0;syncUndo();
  library.set(y.id,y);enter(y.id,true);view('front');persist();say('Opened '+meta(y.id).name+' · '+clipInfo(y.clip).name)
 }
 function capture(){
  const name='Sunder-'+doc.id+'-'+doc.clip+'-'+doc.tick+'.png',cv=scene.canvas;
  const ratio=cv.clientWidth/cv.clientHeight,scale=Math.min(2600/ratio,1640);
  render(Math.round(scale*ratio),Math.round(scale));
  cv.toBlob(b=>{if(b){download(b,name);say('Image exported')}},'image/png');dirty=true
 }
 function render(w,h,dt=0){
  const p=pose();rig.sample(model,doc.clip,doc.tick/1000,p,dt);syncHands(p);
  $('inspectHelmet').textContent=scene.focus==='helmet'?'Full body':'Inspect';
  $('inspectGrip').textContent=scene.focus==='grip'?'Full body':'Inspect grip';
  if(Wardrobe.creature(model.id)){
    pressed($('detailView'),scene.focus==='face');pressed($('strideView'),$('view').value==='top')
  }
  scene.draw(model,doc.clip,w,h)
 }
 function redraw(dt=0){
  const w=$('stage').clientWidth,h=$('stage').clientHeight;
  if(!w||!h)return;
  const mult=Math.min(playing||spin||drag?1.35:2,Math.max(1.1,devicePixelRatio),2400/w,1750/h);
  render(Math.round(w*mult),Math.round(h*mult),dt);overlay(w,h);dirty=false
 }
 function frame(now){
  const dt=clamp((now-last)/1000,0,.105);
  if(!document.hidden&&(dirty||dt>=.015||previewId<thumbs.length)){
   last=now;
   if(previewId<thumbs.length&&!drag)thumbnail();
   if(playing){
    timeFloat+=dt*1000*Number($('speed').value)/clipInfo(doc.clip).seconds;
    if(timeFloat>=1000){if(repeat)timeFloat%=1000;else{timeFloat=1000;pause()}}
    doc.tick=Math.round(timeFloat);updateTime();if(track().keys.length)updateFields();dirty=true
   }
   if(spin){scene.cam.yaw+=dt*.58;dirty=true}
   if(dirty)redraw(playing?dt*Number($('speed').value):0)
  }
  requestAnimationFrame(frame)
 }
 function setup(){
  for(const el of all('[data-icon]')){
   el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon,el.dataset.icon==='search'?16:18));
   if(el.title)el.setAttribute('aria-label',el.title)
  }
  startRoster();makeFields();setupHands();setupCanvas();
  for(const c of clips){
   const b=document.createElement('button');b.dataset.clip=c.id;b.innerHTML=icon(c.id)+'<span>'+c.name+'</span>';b.onclick=()=>clip(c.id);$('clips').append(b)
  }
  for(const b of all('[data-tab]'))b.onclick=()=>showTab(b.dataset.tab);
  for(const b of all('[data-slot]'))b.onclick=()=>selectJoint(b.dataset.slot);
  for(const b of all('[data-pack]'))b.onclick=()=>{gear({count:Number(b.dataset.pack)});if($('view').value==='face')view('face')};
  for(const key of Slots.all){
   const el=$(key+'Item');
   options(el,Slots.choices[key]||gearSet('human-hd')[key],'');
   el.onchange=()=>gear({[key]:el.value})
  }
  listen('inspectHelmet',()=>view(scene.focus==='helmet'?'front':'helmet'));
  listen('clearGear',()=>gear(Slots.empty()));
  $('linked').onchange=e=>{
   history();
   linked=e.target.checked?copy(doc.gear):null;enter(doc.id,true);
   say(linked?'Gear shared across all characters':'Individual gear restored')
  };
  $('joint').onchange=e=>selectJoint(e.target.value);$('view').onchange=e=>{const v=e.target.value;if(v.endsWith('Hand')){handSide=v==='leftHand'?'L':'R';showTab('hands')}view(v)};

  $('time').oninput=e=>scrub(Number(e.target.value));$('time').onpointerdown=pause;
  listen('detailView',()=>view(scene.focus==='face'?'front':'face'));
  listen('strideView',()=>view($('view').value==='top'?'front':'top'));
  listen('inspectGrip',()=>view(scene.focus==='grip'?'front':'grip'));
  listen('swapLook',()=>{
   const next=pairs.get(doc.id);if(!next)return;
   const snapshot={...scene.cam},focus=scene.focus,angle=$('view').value,clip=doc.clip,tick=doc.tick;
   persist();const temp=load(next);temp.clip=clip;temp.tick=tick;
   enter(next,true);if(focus==='helmet')view('helmet');else if(focus&&!model.hands)view('front');else if(angle==='face')view('face');else{scene.focus=focus;Object.assign(scene.cam,snapshot);$('view').value=angle}
  });
  listen('mirror',()=>selectJoint(poseJoint.slice(0,-1)+(poseJoint.endsWith('L')?'R':'L')));
  listen('play',()=>play(!playing));listen('prev',()=>step(-1));listen('next',()=>step(1));
  listen('loop',()=>{repeat=!repeat;pressed($('loop'),repeat)});
  listen('spin',()=>turn(!spin));listen('fit',()=>view('front'));
  listen('rig',()=>{showRig=!showRig;syncRig();if(showRig)say('Drag a joint to rotate it. Hold Alt to twist.')});
  listen('resetPose',()=>{pause();history();delete doc.tracks[doc.clip];updateFields();updateTime();edited();say('Clip reset · Undo to restore')});
  listen('zero',()=>{pause();history();changePose(p=>{delete p[selection]})});
  listen('undo',()=>restore(past,future));listen('redo',()=>restore(future,past));
  listen('key',key);listen('dropKey',drop);listen('save',save);listen('photo',capture);
  listen('open',()=>$('importFile').click());
  $('importFile').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{if(f.size>10000000)throw Error('This file is too large.');importPose(JSON.parse(await f.text()))}catch(err){say('Could not open. Choose an exported studio JSON file.')}
   e.target.value=''
  };
  listen('help',()=>{
   $('storage').textContent=savedOk?'Studio keeps a draft in this browser. Save a file to keep a portable copy.':'Browser storage is unavailable. Use Save pose to keep a copy.';
   $('guide').showModal()
  });
  listen('close',()=>$('guide').close());
  document.addEventListener('keydown',e=>{
   if($('guide').open)return;
   const ctrl=e.ctrlKey||e.metaKey;
   if(ctrl&&e.code==='KeyS'){e.preventDefault();save();return}
   if(e.target.matches('input:not([type=range]),select'))return;
   if(e.target.matches('.axis input[type=range]')&&e.code.startsWith('Arrow'))return;
   if(ctrl&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();if(e.shiftKey||e.code==='KeyY')restore(future,past);else restore(past,future);return}
   if(ctrl||e.altKey||e.defaultPrevented)return;
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)play(!playing)}
   if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();step(e.code==='ArrowLeft'?-1:1)}
   if(e.repeat)return;
   if(e.code==='KeyR')$('rig').click();if(e.code==='KeyK')key();if(e.code==='KeyF')view('front')
  });
  window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();else{last=performance.now();dirty=true}});
  let initial='arachnid';

  try{
    const data=localStorage.getItem(locals+'shared-preview');
    if(data!==null){
     const preview=JSON.parse(data);
     linked=preview?validate({id:'human-hd',gear:preview,tracks:{},tick:0,clip:'idle'}).gear:null
    }
  }catch{}
  try{const id=localStorage.getItem(locals+'last');if(meta(id)&&localStorage.getItem(locals+'creatures'))initial=id;
   if(meta(location.hash.slice(1)))initial=location.hash.slice(1);localStorage.setItem(locals+'creatures','1')}catch{savedOk=false}
  enter(initial);redraw();$('loading').hidden=true;last=performance.now();requestAnimationFrame(frame)
 }
 setup();
 return {get state(){return packet()},get model(){return model},get playing(){return playing},get joint(){return selection},get thumbs(){return list.length-thumbs.length+previewId},enter,clip,scrub,play,redraw,gear,showTab,selectJoint,importPose,validate,list};
})();
