;(()=>{
 'use strict';
 const M=SH.magic, book=document.createElement('dialog');
 const esc=s=>escH(String(s??''));
 const sprites={};
 const runes=(g,tier=1)=>{
   const points=Array.from({length:12},(_,j)=>'<path transform="rotate('+j*30+')" d="M0 -32v'+(j%3?3:6)+'"/>').join('');
   const diamonds=Array.from({length:tier},(_,j)=>'<path transform="translate('+((2*j-tier+1)*4.3)+' 26)" d="M0 -3L2 0 0 3 -2 0Z" fill="currentColor"/>').join('');
   return '<svg viewBox="-37 -37 74 74" aria-hidden="true" style="color:'+g.color+'"><g fill="none" stroke="currentColor"><circle r="32" opacity=".36"/><path d="M0 -35L34 0 0 35 -34 0Z" opacity=".38"/><circle r="22" opacity=".66"/>'+points+diamonds+'</g><text text-anchor="middle" y="8" font-size="25" font-family="Segoe UI Symbol,Georgia" fill="currentColor">'+g.glyph+'</text></svg>';
 };
 for(const g of M.groups)for(const id of g.spells){
   const a=M.spells[id];sprites[id]=runes(g,a.tier);
   if(!a.item)continue;
   const art=a.tier===1?
     '<path d="M14 9L58 6v49L14 60Q7 59 7 54V15Q7 10 14 9Z" fill="#192331" stroke="'+g.color+'" stroke-width="2"/><path d="M11 55L55 50V8L12 12Z" fill="'+g.color+'" opacity=".24"/><path d="M12 56L56 52M15 54V11" fill="none" stroke="#e8cba0" stroke-width="2"/>':
     '<path d="M14 9H52L47 53H9Z" fill="#d7b884"/><path d="M13 8H55M7 53H48" stroke="#88603a" stroke-linecap="round" stroke-width="7"/><path d="M14 7H54M8 52H47" stroke="#ffdda2" stroke-linecap="round" stroke-width="3"/><circle cx="32" cy="31" r="17" fill="#1b2534"/>';
   ICONS[a.item]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="96" height="96">'+art+'<g transform="translate(13 12)">'+sprites[id].replace('<svg ','<svg width="38" height="38" ')+'</g></svg>');
 }
 book.id='grimoire';
 book.setAttribute('aria-labelledby','gr-title');
 const study=document.createElement('dialog');
 study.id='study-manuscript';
 study.setAttribute('aria-labelledby','gr-item-title');
 document.body.append(book,study);
 book.innerHTML='<header><div><small>Sunder &nbsp; / &nbsp; Progression</small><h1 id="gr-title">Spellbook</h1></div><div class="gr-memory"></div><button data-action="atlas">Progression</button><button data-action="close" title="Close (Esc)" aria-label="Close">×</button></header>'+
   '<section><aside><input type="search" autocomplete="off" aria-label="Search learned magic" placeholder="Search learned magic"><small class="gr-count" aria-live="polite"></small><div class="gr-list"></div></aside><main></main><article></article></section><footer></footer>';
 const get=sel=>book.querySelector(sel),count=id=>(Net.you?.inv||[]).reduce((sum,it)=>sum+(it?.id===id?it.n:0),0);
 let current=null,fromInv=false,studying=null,retry=null;
 const labels={enemy:'Aim at an enemy',ally:'Aim at a friend or yourself',area:'Target area',zone:'Lingering area',self:'Self',summon:'Summon',party:'Nearby allies',blink:'Aim at the ground'};
 const tier=a=>['I','II','III','IV'][a.tier-1];
 const qty=(n,word)=>n+' '+word+(n===1?'':'s');
 const action=(key,title,disabled=false)=>'<button class="gr-action" data-action="'+key+'" '+(disabled?'disabled':'')+'>'+title+'</button>';
 const costs=(a,fee)=>'<div class="gr-cost">'+[[a.mana,'Mana'],[a.cd+'s','Cooldown'],[fee||'Free','Memory']].map(([n,t])=>'<div>'+n+'<small>'+t+'</small></div>').join('')+'</div>';
 function paint(){
   const p=Level.p;
   if(!book.open)return;
   if(!p||p.moba||Net.you?.dead)return close();
   const st=SH.starState(p),{used,max}=M.memory(p,st);
   const known=id=>M.known(p,id,st),ready=id=>M.ready(p,id,st);
   const native=M.native(p),schoolText=g=>g.id===native?'Native school':g.cleric?'Faith':g.race?SH.RACES[g.race].name:'Arcane school';
   const listing=get('.gr-list'),scroll=listing.scrollTop;
   const query=get('input').value.trim().toLowerCase();
   // Filter the source before searching, selecting a school, counting or rendering.
   // A respec can revoke a grant while its page is already selected.
   const results=M.groups.map(group=>({
     ...group,
     spells:group.spells.filter(known).filter(id=>!query||
       [group.name,M.spells[id].name,schoolText(group)].join(' ').toLowerCase().includes(query))
   })).filter(group=>group.spells.length).sort((x,y)=>Number(y.id===native)-Number(x.id===native));
   const g=results.find(group=>group.spells.includes(current))||results[0];
   if(g&&!g.spells.includes(current))current=g.spells[0];
   book.style.setProperty('--tone',g?.color||'var(--gold)');
   get('.gr-memory').innerHTML='<small>Spell memory</small><div><strong>'+used+'</strong> / '+max+'</div><i><b style="width:'+100*used/Math.max(1,max)+'%"></b></i>';
   get('.gr-count').textContent=qty(results.length,'school')+' · '+qty(results.reduce((n,gr)=>n+gr.spells.length,0),'spell');
   listing.innerHTML=results.map(gr=>
     '<button data-sel="'+gr.spells[0]+'" aria-pressed="'+(gr===g)+'"><span style="color:'+gr.color+'">'+gr.glyph+'</span><div>'+gr.name+'<small>'+schoolText(gr)+'</small></div><em>'+gr.spells.length+'</em></button>'
   ).join('');
   listing.scrollTop=scroll;
   if(!g){
     if(!known(current))current=null;
     get('main').innerHTML='<div class="gr-empty" role="status"><h2>'+(query?'No matching spells':'Your spellbook is empty')+'</h2>'+
       (query?action('clear','Clear search'):'<p>Spells appear here as you learn them.</p>')+'</div>';
     get('article').replaceChildren();get('footer').replaceChildren();return;
   }
   const a=M.spells[current],active=ready(current),fee=M.cost(p,current,st),canFit=used+fee<=max;
   get('main').innerHTML='<div class="gr-title"><small>'+schoolText(g)+'</small><h2>'+g.name+'</h2><span>'+(st.favored?.includes(g.id)?'Favored · reduced cost':g.id===native&&st.affinity?'Ancestral affinity':'')+'</span></div>'+
     '<div class="gr-chain">'+g.spells.map(id=>{
       const A=M.spells[id],status=ready(id)?(p.slots.includes(id)?'Slotted':'Prepared'):'Learned';
       return '<button data-sel="'+id+'" aria-pressed="'+(current===id)+'">'+sprites[id]+'<div><small>Tier '+tier(A)+'</small><strong>'+A.name+'</strong></div><em class="'+(ready(id)?'gr-lit':'')+'">'+status+'</em></button>'
     }).join('')+'</div><div class="gr-emblem" aria-hidden="true">'+sprites[current]+'</div>';
   let help='',cta='';
   if(active){
     help=(a.cleric?'Granted by Faith. No focus needed.':fee===0?'Ancestral magic is always prepared.':'Unprepare to free memory. You keep the spell.')+' Select a slot below to assign this spell.';
     if(fee)cta=action('unprepare','Unprepare');
   }else{
     help=canFit?'Prepare this spell to assign it to a skill slot.':'Free '+(used+fee-max)+' more memory by unpreparing another spell.';
     cta=action('prepare','Prepare spell',!canFit);
   }
   get('article').innerHTML='<div class="gr-detail">'+sprites[current]+'<h3>'+a.name+'</h3><small>'+labels[a.target]+(['area','zone','enemy','ally','blink'].includes(a.target)?' · '+a.range+' m':'')+(['area','zone','party'].includes(a.target)?' · '+a.r+' m radius':'')+'</small><p>'+a.desc+'</p></div>'+costs(a,fee)+'<div class="gr-bottom"><p>'+esc(help)+'</p>'+cta+'</div>';
   const focus=SH.WEAPONS[Net.you?.equip?.main]?.focus,primary=focus?M.primary(p):null;
   get('footer').innerHTML='<div><small>'+(focus?'Focus &nbsp; · &nbsp; Left click':'Casting focus')+'</small><span>'+(focus?(known(primary)?M.spells[primary].name:'No spell assigned'):'Equip a wand, staff or crystal ball')+'</span></div>'+
     [0,1,2].map(i=>{
       const key=p.slots[i],locked=i>=st.slots;
       const visible=M.spells[key]?known(key):st.skills.has(key);
       return '<button '+(locked||!active?'disabled':'')+' data-slot="'+i+'" aria-pressed="'+(key===current)+'" title="'+(locked?'Earn another skill slot in the Galaxy':key===current?'Remove from slot':'Assign selected spell')+'"><kbd>'+esc(Keys.label(['ab1','ab4','ab5'][i]))+'</kbd> '+(locked?'Locked':esc(visible&&SH.ABIL[key]?.name||'Empty slot'))+'</button>'
     }).join('')+(typeof FBar==='undefined'?'':'<div style="flex:1 0 100%;display:flex;gap:4px;align-items:center"><small style="flex:0 0 auto;margin-right:6px">Spell bar</small>'+FBar.slots.map((id,i)=>
       '<button '+(active?'':'disabled')+' data-fslot="'+i+'" aria-pressed="'+(id===current)+'" title="'+(id===current?'Remove from F'+(i+1):'Put the selected spell on F'+(i+1))+'" style="flex:1 1 0;min-width:0;padding:5px 4px;font-size:11px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;justify-content:center"><kbd>F'+(i+1)+'</kbd> '+esc(M.spells[id]?.name||'')+'</button>').join('')+'</div>');
   get('footer').style.flexWrap='wrap';
 }
 function lockInput(){
   Input.lDown=Input.rDown=Input.lPress=Input.rPress=false;Input.keys={};G.uiFocus=true;
 }
 function close(){
   if(!book.open)return;
   book.close();UI.focus();
   if(fromInv&&Net.connected&&!Net.you?.dead)UI.toggleInv(true);
   fromInv=false;
 }
 window.openSpellbook=id=>{
   const p=Level.p;if(!p||p.moba||Net.you?.dead)return;
   const st=SH.starState(p);
   current=[id,current,M.primary(p)].find(key=>M.known(p,key,st))||null;
   if(!book.open)fromInv=!!G.invOpen;
   if(G.invOpen)UI.toggleInv(false);
   if(Level.atlas?.page)Level.atlas.show(null);
   get('input').value='';
   lockInput();
   if(!book.open)book.showModal();
   paint();get('input').blur();
   get('.gr-list [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
   SFX.play('book_open',null,{v:.34,jit:.08});
 };
 book.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.dataset.sel){current=b.dataset.sel;paint();return}
   if(b.dataset.slot!=null){const i=+b.dataset.slot;send({t:'lvl',op:'slot',i,skill:Level.p.slots[i]===current?null:current});return}
   if(b.dataset.fslot!=null){const i=+b.dataset.fslot;FBar.set(i,FBar.slots[i]===current?null:current);paint();return}
   switch(b.dataset.action){
     case 'close':return close();
     case 'clear':get('input').value='';paint();return get('input').focus();
     case 'atlas':fromInv=false;close();return Level.atlas.show('stats');
     case 'prepare':case 'unprepare':return send({t:'prepare',id:current,on:b.dataset.action==='prepare'});
   }
 });
 get('input').addEventListener('input',()=>{get('.gr-list').scrollTop=0;paint()});

 // Studying a physical item is separate from reviewing a learned spell.
 // Open the spellbook only when the host confirms the character knows it.
 function closeStudy(){
   if(!study.open)return;
   clearTimeout(retry);retry=null;studying=null;study.close();UI.focus();
 }
 function paintStudy(){
   const p=Level.p,a=M.spells[studying];
   if(!study.open)return;
   if(!a||!p||p.moba||Net.you?.dead||!G.invOpen)return closeStudy();
   if(M.known(p,a.id)){closeStudy();return openSpellbook(a.id)}
   const item=SH.ITEMS[a.item],n=count(a.item),fee=M.cost(p,a.id);
   const reason=M.canLearn(p,a.id);
   const help=!n?'This item is no longer in your inventory.':reason||'Learning this spell consumes one '+(item.book?'tome':'scroll')+' and prepares it.';
   study.style.setProperty('--tone',a.color);
   study.innerHTML='<small>Inventory &nbsp; / &nbsp; '+(item.book?'Tome':'Scroll')+'</small>'+
     '<h2 id="gr-item-title">'+esc(item.name)+'</h2>'+
     '<div class="gr-page">'+sprites[a.id]+'<div><small>Tier '+tier(a)+'</small><strong>'+esc(a.name)+'</strong></div></div>'+
     '<p>'+esc(a.desc)+'</p>'+costs(a,fee)+'<p role="status">'+esc(help)+'</p>'+
     '<div class="gr-actions"><button data-action="close">Back to inventory</button>'+action('learn',retry?'Studying…':'Learn spell',!n||!!reason||!!retry)+'</div>';
 }
 study.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   if(b.dataset.action==='close')return closeStudy();
   const a=M.spells[studying];
   if(!a||retry||!count(a.item)||M.canLearn(Level.p,a.id))return paintStudy();
   retry=setTimeout(()=>{retry=null;paintStudy()},4000);
   paintStudy();send({t:'learn',id:a.id});
 });
 $('invPanel').addEventListener('dblclick',e=>{
   const item=Net.you?.inv?.[e.target.closest('.cell')?.dataset.idx],id=SH.ITEMS[item?.id]?.learn;
   if(!id||!G.invOpen||!Level.p||Level.p.moba||Net.you?.dead)return;
   e.stopImmediatePropagation();e.preventDefault();
   if(M.known(Level.p,id))return openSpellbook(id);
   UI.tip(null);lockInput();studying=id;study.showModal();paintStudy();
   study.querySelector('[data-action=close]')?.focus();
 },true);
 for(const dialog of [book,study]){
   dialog.addEventListener('cancel',e=>{e.preventDefault();dialog===study?closeStudy():close()});
   for(const type of ['pointerdown','mousedown','wheel','contextmenu'])dialog.addEventListener(type,e=>e.stopPropagation());
 }
 addEventListener('keydown',e=>{
   if(!book.open&&!study.open)return;
   e.stopImmediatePropagation();
   if(e.code==='Escape'){e.preventDefault();study.open?closeStudy():close()}
 },true);
 const old=Level.onProg;
 Level.onProg=function(p){const result=old.apply(this,arguments);if(study.open)paintStudy();else if(book.open)paint();return result};
 const oldTip=UI.tip;
 UI.tip=function(id){
   oldTip.apply(this,arguments);
   const key=SH.ITEMS[id]?.learn;
   if(key)$('tip').insertAdjacentHTML('beforeend','<div style="color:#dec086">'+(M.known(Level.p,key)?'Double-click to review this spell.':'Double-click to study this item.')+'</div>');
 };
 const reset=()=>{fromInv=false;current=null;closeStudy();close()};
 const overlays=new MutationObserver(()=>{
   if((study.open||book.open||current)&&['disc','death','charsel'].some(id=>!$(id).classList.contains('hidden')))reset();
 });
 for(const id of ['disc','death','charsel'])overlays.observe($(id),{attributes:true,attributeFilter:['class']});
})();

// In-world casts use the original particle pool and terrain surface. Persistent
// rings live only for the duration of their zone and never apply damage locally.
;(()=>{
  const oldFx=Abil.fx, active=new Set(), TAU=Math.PI*2;
  const floor=(x,z,y)=>{const h=GH(x,z);return Number.isFinite(h)&&Math.abs(h-y)<1.6?h:y};
  function seal(p,r,color,seconds,tier,linger){
    if(active.size>=20)active.values().next().value.end();
    const geometry=new THREE.BufferGeometry(),pts=[];
    const at=(a,d)=>{
      const x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
      return [x,floor(x,z,p.y)+.085,z];
    };
    for(let i=0;i<72;i++){
      const a=i*TAU/72,b=a+TAU/72;
      pts.push(...at(a,r),...at(b,r));
      if(i%3===0)pts.push(...at(a,r*.97),...at(a,r*(i%9===0?.81:.9)));
      if(i%2)pts.push(...at(a,r*.87),...at(b,r*.87));
    }
    const points=4+tier;
    for(let n=0;n<points;n++){
      const a=n*TAU/points;
      pts.push(...at(a,r*.77),...at(a+2*TAU/points,r*.77));
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    const mat=new THREE.LineBasicMaterial({color,transparent:true,opacity:.82,blending:THREE.AdditiveBlending,depthWrite:false});
    const ring=new THREE.LineSegments(geometry,mat);ring.frustumCulled=true;scene.add(ring);
    const born=performance.now();
    let raf,last=0;
    function end(){cancelAnimationFrame(raf);scene.remove(ring);geometry.dispose();mat.dispose();active.delete(handle)}
    const handle={end};active.add(handle);
    function step(now){
      const t=(now-born)/1000;
      if(!Net.connected||t>=seconds)return end();
      mat.opacity=Math.min(1,(seconds-t)*3)*(.68+.16*Math.sin(t*6));
      if(linger&&now-last>125){
        last=now;
        for(let j=0;j<6;j++){
          const [x,y,z]=at(Math.random()*TAU,Math.sqrt(Math.random())*r);
          FXS.spawn(new V3(x,y,z),0,.6+Math.random()*1.6,0,color,.65);
        }
      }
      raf=requestAnimationFrame(step);
    }
    raf=requestAnimationFrame(step);
  }
  Abil.fx=function(e){
    const a=e.a==='magic'&&SH.magic.spells[e.s];
    if(!a)return oldFx.apply(this,arguments);
    if(!Number.isFinite(e.x)||!Number.isFinite(e.z))return;
    const color=parseInt(a.color.slice(1),16),center=new V3(e.x,e.y??GH(e.x,e.z),e.z);
    const from=Net.chars.get(e.id)?.c?.pos,area=['area','party','zone'].includes(a.target);
    if(from && from.distanceToSquared(center)>2){
      const start=from.clone();start.y+=1.12;
      const end=center.clone();end.y+=area?.15:1;
      const sides=a.tier>2?2:1;
      for(let j=0;j<sides;j++)for(let i=0;i<30;i++){
        const t=i/30,phase=t*TAU*2+j*Math.PI;
        const q=start.clone().lerp(end,t);
        q.y+=Math.sin(t*Math.PI)*.55+Math.sin(phase)*.09;
        FXS.spawn(q,Math.cos(phase)*.4,Math.sin(phase)*.35,0,color,.18+t*.25);
      }
    }
    const lingering=a.target==='zone';
    seal(center,area?a.r:1+a.tier*.12,color,lingering?a.dur:.68+a.tier*.08,a.tier,lingering);
    const burst=q=>{const pos=q.clone();pos.y+=.8;FXS.burst(pos,10+a.tier*6,1.3+a.tier*.41,color,.45,1.9)};
    burst(center);
    for(const id of (e.targets||[]).slice(0,10)){
      const target=Net.chars.get(id)?.c?.pos;if(target&&target.distanceToSquared(center)>.7)burst(target)
    }
    const n=a.cleric?496:a.target==='summon'?147:218;
    if(/sanctuary/i.test(a.name||'')&&typeof holyChime==='function'){holyChime(center);return}
    SFX.tone({f:n*(1+.11*a.tier),f2:n*(a.dmg?.62:2.04),type:'sine',pos:center,dur:.42,v:.14});
    if(a.tier>=3)SFX.tone({f:n*1.5,f2:n*2.5,type:'triangle',pos:center,dur:.58,v:.09,a:.06});
  }
})();
