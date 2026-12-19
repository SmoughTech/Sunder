/* Single-hero creation and return. The server owns the hero, appearance and
   migration. Local edits remain a draft until an acknowledgement arrives. */
;globalThis.SunderCreator=(()=>{
 'use strict';
 const by=id=>document.getElementById(id), panel=by('charsel');
 const styles={fighter:['Warrior','Knight, Berserker, Duelist, Warlord, Brawler, Gladiator','M16 3L28 8V16Q27 23 16 30Q5 23 4 16V8ZM16 7V25M8 11L16 8L24 11'],
   ranger:['Wilds','Marksman, Beastmaster, Trapper, Gunslinger, Skirmisher','M4 27Q5 6 26 5L15 17ZM4 27L26 5M21 5H27V11M7 21L3 20M10 24L11 28'],
   rogue:['Shadow','Assassin, Thief, Shadowdancer, Poisoner, Swashbuckler','M4 27L13 18M7 14L18 25M11 17L27 3L24 14L16 21M17 14L26 5M3 24L8 29'],
   mage:['Arcane','Elementalist, Arcanist, Necromancer, Summoner, Warlock, Spellblade, Chronomancer','M16 2L19 13L30 16L19 19L16 30L13 19L2 16L13 13ZM6 6L11 11M21 21L26 26M6 26L11 21M21 11L26 6'],
   paladin:['Oath','Crusader, Templar, Inquisitor, Oathbreaker','M16 2L19 7V20H13V7ZM8 18L10 20H22L24 18M16 20V29M13 28H19M8 6Q-1 14 9 23M24 6Q33 14 23 23'],
   cleric:['Faith','Priest, Oracle, Druid, Shaman, Bard','M16 4L20 11L16 18L12 11ZM2 11Q2 21 13 23L16 29L19 23Q30 21 30 11L21 16L16 21L11 16ZM4 5L9 9M28 5L23 9']};
 const native={human:'Command',elf:'Glamour',dwarf:'Runecraft',orc:'Blood Rites',goblin:'Hexcraft',halfling:'Fortune',giant:'Geomancy',centaur:'Skycalling',reptilian:'Venomcraft',frogfolk:'Mire',troglodyte:'Deepdark',undead:'Necromancy',vampire:'Hemomancy',werewolf:'Moonlore',djinn:'Wishcraft','rat-king':'Swarmcraft',arachnid:'Silkweaving',gorgon:'Petrimancy'};
 const accent={elf:'#74d995',vampire:'#cf6c93',undead:'#ac7ee5',djinn:'#8cc5ff',gorgon:'#6cccbe',werewolf:'#e8b881','rat-king':'#da9764',arachnid:'#be98e9',dwarf:'#f3ac59',orc:'#b2c88b',frogfolk:'#88d08c',reptilian:'#7fc997',goblin:'#d5c870'};
 const marks={star:'M16 0L18.7 12.7L29 16L18.7 19.3L16 32L13.3 19.3L3 16L13.3 12.7ZM5 5L10 10M22 10L27 5M5 27L10 22M22 22L27 27',back:'M18 7L9 16L18 25M10 16H28',next:'M14 7L23 16L14 25M22 16H4',dice:'M5 8L18 3L28 10L26 24L13 29L3 22ZM4 8L14 15L28 10M14 15L13 29M14 8V8.7M9 20V20.7M18 22V22.7M23 16V16.7',left:'M20 6L10 16L20 26',right:'M12 6L22 16L12 26',plus:'M5 16H27M16 5V27',minus:'M5 16H27',check:'M5 17L12 24L27 8',reset:'M6 12A11 11 0 1 1 5 20M5 4V13H14',close:'M6 6L26 26M6 26L26 6'};
 const icon=(key,size=21)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 32 32" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+(marks[key]||styles[key]?.[2]||marks.star)+'"/></svg>';
 const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const hex=n=>'#'+n.toString(16).padStart(6,'0'),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const onlyShort=['orc','goblin','dwarf','giant','halfling'];
 const dyes=[null,0x871e37,0xd78031,0x437849,0x24708e,0x75408b,0x252230];
 const choose=list=>list[Math.floor(Math.random()*list.length)];
 const family=id=>SH.GALAXY.families?.[id]?.name||styles[id]?.[0]||id;
 const names=['Alden','Aster','Briar','Cairn','Corin','Darran','Eira','Fenn','Galen','Garrick','Halden','Iona','Kestrel','Lark','Maeve','Neris','Orrin','Rook','Sylva','Torren','Vesper','Wren'];
 const surnames=['Ash','Briar','Cairn','Crow','Dusk','Ember','Fen','Flint','Gale','Gray','Hearth','Hollow','Moon','Oak','Reed','Rowan','Sable','Snow','Vale','Ward'];
 let portraits={},hero=null,draft={},mode='create',step=0,legacy=[],selected=0,confirmed=false,busy=false,serverMessage='',deferAuto=false,delAsk=false;
 const active=()=>!panel.classList.contains('hidden');
 const edits=new Map();
 const current=()=>mode==='choose'?legacy[selected]:mode==='return'?hero:draft;
 const palette=id=>SH.RACES[id]?.skins||SKINS;
 const raceIds=()=>Object.keys(native).filter(key=>Object.hasOwn(SH.RACES,key));
 const getPortrait=id=>portraits[id==='frogfolk'?'frog-hd':id+'-hd']||portraits[id];
 const avatar=id=>getPortrait(id)?'<img src="'+getPortrait(id)+'" alt="" draggable="false">':icon('star',32);
 const actions=(a,label,title='',extra='')=>'<button type="button" data-cs="'+a+'" '+(title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+' '+extra+'>'+label+'</button>';
 const desc=(h,t)=>'<div class="csBlock"><div class="csLabel">'+h+'</div>'+t+'</div>';
 const dot='<i class="csGem"></i>';
 function dial(){
   const ticks=Array.from({length:120},(_,i)=>'<path transform="rotate('+3*i+')" d="M0 -232V-'+(i%10===0?218:i%5===0?224:229)+'"/>').join('');
   const stars=Array.from({length:12},(_,i)=>'<g transform="rotate('+i*30+') translate(0 -206)"><path d="M0 -9L2 0L0 9L-2 0ZM-6 0H6" fill="currentColor"/></g>').join('');
   return '<svg viewBox="-245 -245 490 490" class="csOrbit" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width=".78"><circle r="238"/><circle r="230" stroke-width=".3"/><circle r="208"/><circle r="198" stroke-width=".4"/>'+ticks+stars+'<g opacity=".48"><path d="M0 -198L171.5 99H-171.5ZM0 198L-171.5 -99H171.5Z"/><circle r="99"/><circle r="141" stroke-dasharray="1 7"/></g></g></svg>'
 }
 function dust(){
   let n=2479;
   const rnd=()=>(n=n*16807%2147483647)/2147483647;
   return Array.from({length:95},(_,i)=>'<i style="left:'+Math.round(rnd()*100)+'%;top:'+Math.round(rnd()*100)+'%;--glint:'+(.5+rnd()*1.6).toFixed(2)+'px;animation-delay:-'+(rnd()*9).toFixed(1)+'s"></i>').join('')
 }
 panel.innerHTML='<main class="csForge"><div class="csDust" aria-hidden="true">'+dust()+'</div>'+
   '<header class="csHeader"><div class="csMark">'+icon('star',34)+' Sunder</div><nav aria-label="Character creation" id="csPath"></nav>'+actions('leave','Disconnect','','id="csLeave"')+'</header>'+
   '<div class="csBody"><aside id="csOptions" class="csSide"></aside>'+
   '<section id="csPortrait" aria-label="Character portrait">'+dial()+'<div id="csView" tabindex="0" role="img" aria-label="Drag or use arrow keys to rotate. Scroll to zoom."><div id="csFallback"></div></div>'+
   '<div class="csTools">'+actions('left',icon('left',18),'Rotate left')+'<span>Drag to rotate</span>'+actions('right',icon('right',18),'Rotate right')+'<i></i>'+actions('out',icon('minus',17),'Zoom out')+actions('reset',icon('reset',17),'Reset view')+actions('in',icon('plus',17),'Zoom in')+'</div></section>'+
   '<aside id="csDetail" class="csSide" aria-live="polite"></aside></div>'+
   '<footer class="csFoot"><div id="csContext"></div><div id="csIdentity"><label for="cName">Name</label><input id="cName" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Name your character">'+actions('name',icon('dice',24),'Roll a name')+'</div><div id="csSummary"></div><div id="csCommit"></div></footer>'+
   '<div id="csErr" role="alert"></div></main>';
 for(const id of ['mChars','deathSel'])if(by(id))by(id).textContent='My character';
 const name=by('cName'),options=by('csOptions'),detail=by('csDetail'),view=by('csView');
 const notify=msg=>{by('csErr').textContent=msg||''};
 function raceOf(c){return c?.race||'human'}
 function familyOf(c){const id=c?.family||c?.cls||'fighter';return styles[id]?id:SH.GALAXY.classes?.[id]?.cls||'fighter'}
 function fresh(race,base){
   const R=SH.RACES[race]||SH.RACES.human;
   return {race,cls:familyOf(base),skin:palette(race).includes(base.skin)?base.skin:palette(race)[0],
     dye:race!=='arachnid'&&dyes.includes(base.dye)?base.dye:null,
     hair:HAIRS.includes(base.hair)?base.hair:HAIRS[0],hairStyle:R.bald?2:!base.hairStyle?0:base.hairStyle===2?2:onlyShort.includes(race)?0:1,
     beard:race==='dwarf'||(!R.bald&&race!=='goblin'&&!!base.beard)};
 }
 function scramble(){
   const race=draft.race;
   draft=fresh(race,{...draft,dye:choose(dyes),skin:choose(palette(race)),hair:choose(HAIRS),hairStyle:choose(onlyShort.includes(race)?[0,2]:[0,1,2]),beard:Math.random()<.4})
 }
 function raceOptions(){
   return '<div class="csLabel">Choose a race</div><div class="csRaces" id="cRace">'+raceIds().map(id=>actions('race',avatar(id)+'<span>'+esc(SH.RACES[id].name)+'</span>','','data-race="'+id+'" aria-pressed="'+(id===draft.race)+'"')).join('')+'</div>';
 }
 function swatches(k,title,items){
   return desc(title,'<div class="csColors" id="'+({skin:'cSkin',hair:'cHair',dye:'cDye'}[k])+'">'+items.map((n,i)=>actions(k,n==null?icon('reset',18):'<i style="background:'+hex(n)+'"></i>',n==null?'Original color':title+' '+(i+1),'data-n="'+n+'" aria-pressed="'+(draft[k]===n)+'"')).join('')+'</div>')
 }
 function looks(){
   const id=draft.race,R=SH.RACES[id],skin={djinn:'Essence','rat-king':'Fur',arachnid:'Silk',gorgon:'Scales',reptilian:'Scales',undead:'Bone'}[id]||'Skin tone';
   const hair=R.bald?'':swatches('hair','Hair color',HAIRS)+
    desc('Hairstyle','<div class="csPick">'+['Short','Long','Bald'].map((v,i)=>i===1&&onlyShort.includes(id)?'':actions('cut',v,'','data-n="'+i+'" aria-pressed="'+(draft.hairStyle===i)+'"')).join('')+'</div>')+
    (id==='dwarf'||id==='goblin'?'':desc('Facial hair','<div class="csPick">'+[false,true].map((v,i)=>actions('beard',v?'Beard':'Clean-shaven','','data-n="'+i+'" aria-pressed="'+(draft.beard===v)+'"')).join('')+'</div>'));
   return '<div class="csLabel">'+esc(R.name)+'</div><h2>Appearance</h2>'+swatches('skin',skin,palette(id))+hair+
    (id==='arachnid'?'':swatches('dye','Cloth dye',dyes))+
    '<div class="csInline">'+actions('random',icon('dice')+' Randomize')+actions('undo',icon('reset',17)+' Reset')+'</div>';
 }
 function choices(){
   return '<div class="csLabel">Choose a family</div><div id="cClass" class="csFamilies">'+Object.keys(styles).map(id=>actions('class',icon(id,33)+'<span>'+esc(family(id))+'<small>'+esc(SH.CLASSES[id].name)+'</small></span>'+icon('right',16),'','data-cls="'+id+'" aria-pressed="'+(draft.cls===id)+'"')).join('')+'</div>'
 }
 function ability(id,index){
   const a=SH.ABIL[id];if(!a)return '';
   return '<div class="csGift"><b>'+esc(a.name)+'</b><small>'+(a.cd!=null?esc(a.cd)+'s':'')+'</small><kbd>'+esc(Keys.label('ab'+index))+'</kbd><p>'+esc(a.desc)+'</p></div>'
 }
 function attributes(R){
   return '<div class="csValues">'+Object.entries(SH.ATTRS).map(([k,v])=>'<div tabindex="0" title="'+esc(v.name+' • '+v.desc)+'"><small>'+esc(v.short)+'</small><b>'+esc(R.attrs[k])+'</b></div>').join('')+'</div>'
 }
 function school(id){
   const sch=SH.magic?.schools?.find(s=>s.race===id),a=SH.magic?.spells?.[sch?.spells?.[0]];
   return desc('Native school','<div class="csMagic" title="'+esc(a?.desc||'')+'">'+icon('mage',21)+esc(sch?.name||native[id])+(a?'<span>'+esc(a.name)+'</span>':'')+'</div>');
 }
 function lineage(id){
   const R=SH.RACES[id]||SH.RACES.human;
   const mods=SH.describeMods(R.mods);
   return '<div class="csLabel">'+dot+' Ancestry</div><h2>'+esc(R.name)+'</h2><p>'+esc(R.desc)+'</p>'+
      (mods&&!/[+-]\d/.test(R.desc)?'<p class="csTraits">'+esc(mods)+'</p>':'')+attributes(R)+
      desc('Racial abilities',R.abil.map((v,i)=>ability(v,i+2)).join(''))+school(id)
 }
 function calling(id){
   const c=SH.CLASSES[id],branches=SH.GALAXY.families?.[id]?.classes?.map(k=>SH.GALAXY.classes[k].name)||styles[id][1].split(', ');
   return '<div class="csLabel">'+dot+' Starting class</div><h2>'+esc(c.name)+'</h2><p class="csTraits">'+esc(SH.describeMods(c.mods))+'</p>'+
    desc('Starting ability',ability(SH.CLASS_ABIL[id],1))+
    trees(id,branches)+
    '<p>Your first specialization in '+esc(family(id))+' becomes your main class. Only it can reach tier 5.</p>'
 }
 // The whole family at a glance: the starting tree everyone in it climbs, and every focused tree that grows out of it at level 12.
 const treeArt={},treeHues=['#f0c060','#7fd0ff','#ff8f7a','#9be08a','#d6a0ff','#ffd27a','#7af0d8','#ff9fd0'];
 function trees(id,fallback){
   const G0=SH.GALAXY,F=G0.families?.[id];
   if(!F||!G0.stars)return desc('Specialize at level 12','<div class="csBranches">'+fallback.map(v=>'<span>'+dot+esc(v)+'</span>').join('')+'</div>');
   if(treeArt[id])return treeArt[id];
   const stars=Object.values(G0.stars).filter(q=>q.cls===id),at={};for(const q of stars)at[q.id]=q;
   const hue=k=>k?treeHues[F.classes.indexOf(k)%treeHues.length]:(F.col||'#e8c880');
   let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of stars){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}
   const W=560,pad=26,k=(W-2*pad)/Math.max(.01,x1-x0),H=Math.round((y1-y0)*k+2*pad+14),X=q=>(pad+(q.x-x0)*k).toFixed(1),Y=q=>(pad+14+(q.y-y0)*k).toFixed(1);
   const size={class:6.5,branch:5.5,keystone:6,skill:4.2,slot:3.4,orb:3.2,notable:2.6,upgrade:2.6,attribute:2.2,memory:2.2,minor:1.5};
   let lines='',dots='',tags='';
   for(const q of stars){
     for(const l of q.links||[]){const o=at[l];if(o&&q.id<o.id)lines+='<path d="M'+X(q)+' '+Y(q)+'L'+X(o)+' '+Y(o)+'" stroke="'+hue(q.branch&&o.branch?q.branch:q.branch||o.branch)+'" stroke-opacity=".38" stroke-width="1"/>'}
     const big=['class','branch','keystone','skill'].includes(q.kind);
     dots+='<circle cx="'+X(q)+'" cy="'+Y(q)+'" r="'+(size[q.kind]||1.8)+'" fill="'+(big?hue(q.branch):'#141b26')+'" stroke="'+hue(q.branch)+'" stroke-width="'+(big?0:1)+'"><title>'+esc(q.name||'')+(q.lvl>1?' · level '+q.lvl:'')+'</title></circle>';
     if(q.kind==='keystone'){const C=G0.classes[q.branch];tags+='<text x="'+X(q)+'" y="'+(Y(q)-10)+'" text-anchor="middle" fill="'+hue(q.branch)+'" font-size="17" font-family="Georgia,serif">'+esc(C?.name||q.branch)+'</text>'}
     if(q.kind==='class')tags+='<text x="'+X(q)+'" y="'+(+Y(q)+19)+'" text-anchor="middle" fill="'+hue(null)+'" font-size="16" font-family="Georgia,serif">'+esc(family(id))+' · start</text>';
   }
   const names=(list,kinds)=>[...new Set(list.filter(q=>kinds.includes(q.kind)).sort((a,b)=>a.lvl-b.lvl).map(q=>q.name))];
   const trunk=stars.filter(q=>!q.branch),row=(col,head,sub,body)=>'<div style="margin:9px 0 0;padding:8px 10px;border-left:3px solid '+col+';background:#0b121b8c;border-radius:2px"><b style="color:'+col+';font:16px Georgia,serif">'+head+'</b>'+(sub?' <small style="opacity:.75">'+sub+'</small>':'')+body+'</div>';
   const line=(label,text)=>text?'<div style="font-size:13px;line-height:1.45;margin-top:3px"><span style="opacity:.6">'+label+'</span> '+text+'</div>':'';
   let list=row(hue(null),esc(family(id))+' starting tree','levels 1 to 11 · '+trunk.length+' stars',line('Skills',names(trunk,['class','skill']).map(esc).join(', ')));
   for(const key of F.classes){
     const C=G0.classes[key],mine=stars.filter(q=>q.branch===key),cap=mine.find(q=>q.kind==='keystone'),sig=String(C.desc||'').split(' — ');
     list+=row(hue(key),esc(C.name),'from level 12 · '+mine.length+' stars',
       line('Signature',esc(sig[0])+(sig[1]?': <span style="opacity:.8">'+esc(sig[1])+'</span>':''))+
       line('Skills',names(mine,['skill']).map(esc).join(', '))+
       (cap?line('Capstone',esc(cap.name)+' <span style="opacity:.8">('+esc(cap.desc||'')+')</span>'):''));
   }
   return treeArt[id]=desc('Skill trees','<svg viewBox="0 0 '+W+' '+H+'" style="display:block;width:100%;height:auto;margin:6px 0 2px;background:radial-gradient(ellipse at 50% 100%,#1a2434 0%,#0b1119 70%);border:1px solid #92794c55;border-radius:3px" role="img" aria-label="The '+esc(family(id))+' family of skill trees">'+lines+dots+tags+'</svg><small style="opacity:.65">The trunk at the bottom is where you start. Each coloured arm is a focused tree you can choose at level 12. Hover a star for its name.</small>'+list)
 }
 function who(c){return esc(SH.RACES[c.race]?.name||c.race)+' · '+esc(SH.CLASSES[c.cls]?.name||SH.GALAXY.classes?.[c.cls]?.name||family(familyOf(c)))}
 function migration(){
   return '<div class="csLabel">One character per account</div><h2>Choose your hero</h2><p>Keep one character active or begin again. All other characters will be archived.</p><div class="csSaved">'+legacy.map((c,i)=>actions('legacy',avatar(c.race)+'<span>'+esc(c.name)+'<small>Level '+esc(c.lvl)+' · '+who(c)+'</small></span>','','data-n="'+i+'" aria-pressed="'+(i===selected)+'"')).join('')+
    actions('legacy',icon('plus',23)+'<span>Start fresh<small>Archive every existing hero</small></span>','','data-n="-1" aria-pressed="'+(selected===-1)+'"')+'</div>'
 }
 function home(){
   return '<div class="csLabel">'+dot+' Level '+esc(hero.lvl)+'</div><h2>'+esc(hero.name)+'</h2><p>'+who(hero)+'</p>'+desc('Class family','<div class="csMagic">'+icon(familyOf(hero),28)+esc(family(familyOf(hero)))+'</div>')+desc('Starting ability',ability(SH.CLASS_ABIL[familyOf(hero)],1))+
      '<div class="csInline">'+actions('edit','Change appearance')+actions('delete',delAsk?'Yes, delete '+esc(hero.name)+' forever':'Delete hero',delAsk?'':'Erase this hero and start again','style="'+(delAsk?'background:#7a1f18;border-color:#d0584a;color:#fff':'color:#d89a8a')+'"')+'</div>'
 }
 const steps=['Ancestry','Appearance','Calling'];
 function layout(){
   const c=current(),create=mode==='create',id=raceOf(c),editing=mode==='edit',chooseHero=mode==='choose';
   const stage=create?step:editing?1:-1;
   panel.style.setProperty('--cs-halo',accent[id]||'#6abdc5');
   by('csPath').innerHTML=create?steps.map((s,i)=>actions('step','<i>'+(i<step?icon('check',14):'0'+(i+1))+'</i>'+s,'','data-n="'+i+'" aria-current="'+(i===step?'step':'false')+'"')).join(''):'<span>'+dot+(editing?'Change appearance':chooseHero?'Your legacy':'Your character')+dot+'</span>';
   const oldScroll=options.scrollTop;
   options.innerHTML=chooseHero?migration():mode==='return'?home():stage===0?raceOptions():stage===1?looks():choices();
   options.scrollTop=oldScroll;
   detail.innerHTML=chooseHero&&!c?'<div class="csLabel">New beginning</div><h2>Start fresh</h2><p>Choose a new ancestry, appearance and family. Archived names stay reserved.</p>':stage===2?calling(familyOf(c)):lineage(id);
   panel.dataset.page=mode;
   by('csIdentity').hidden=!create;
   by('csSummary').hidden=create;
   by('csSummary').textContent=create?'':(editing?hero.name:c?.name||'New character');
   by('csContext').innerHTML=editing?actions('cancel',icon('back')+' Cancel'):confirmed?actions('abort',icon('back')+' Reconsider'):
     create&&step>0?actions('back',icon('back')+' '+steps[step-1]):chooseHero?'<span>One-time choice</span>':create?'<span>One character per account</span>':'';
   const label=busy?'Please wait…':editing?'Save changes':chooseHero?(confirmed?'Confirm choice':c?'Keep this hero':'Archive & start fresh'):mode==='return'?'Enter world':step<2?steps[step+1]:'Create & enter';
   by('csCommit').innerHTML=actions('commit',label+icon(confirmed?'check':'next',23),'','id="csCreate"'+(busy?' disabled':''));
   notify(confirmed?c?'Keep '+c.name+' active and archive the others?':'Archive all current characters and start fresh?':serverMessage);
   showModel()
 }
 let pending=null;
 function transmit(m){
   if(busy)return;
   busy=true;pending=m.t;serverMessage='';
   confirmed=false;layout();send(m)
 }
 function enter(){
   if(busy)return;
   if(mode==='return')return transmit({t:'play',name:hero.name});
   if(mode==='choose'){
     if(!confirmed){confirmed=true;layout();return}
     return transmit(selected<0?{t:'chooseHero',fresh:true}:{t:'chooseHero',name:legacy[selected].name})
   }
   const {skin,hair,hairStyle,beard,race,cls,dye}=draft,app={skin,hair,hairStyle,beard,dye:dye??undefined};
   if(mode==='edit')return transmit({t:'appearance',name:hero.name,app});
   if(step<2)return move(step+1);
   const nm=name.value.trim();
   if(!/^[\w '\-]{2,16}$/.test(nm)){
     name.focus();notify('Use 2–16 letters, numbers, spaces, apostrophes, underscores or hyphens.');return
   }
   CharSel.pendingPlay=nm;
   transmit({t:'create',name:nm,race,cls,family:cls,app})
 }
 function move(s){
   step=s;options.scrollTop=detail.scrollTop=0;
   setZoom(s===1?1.72:1);layout();
   if(step===2&&!name.value.trim())name.focus()
 }
 function remember(c){
   Object.assign(UI.prof,{dye:null},c.app||{},{name:c.name,race:c.race,cls:familyOf(c)});
   try{localStorage.setItem('sunder.profile',JSON.stringify(UI.prof))}catch{}
 }
 function show(m){
   const last=pending;
   pending=null;busy=confirmed=false;serverMessage=m.err||'';
   const saved=CharSel.list=Array.isArray(m.list)?m.list:[];
   by('charsel').classList.remove('hidden');
   for(const id of ['connect','death','hotbar','abilbar','xpwrap','disc'])by(id).classList.add('hidden');
   Net.connected=false;Net.you=null;G.player=null;Level.toggle(false);
   const play=CharSel.pendingPlay;CharSel.pendingPlay=null;
   if(m.choose){
     mode='choose';legacy=saved;selected=0;
   }else if(saved.length){
     hero=saved[0];
     if(!m.err)remember(hero);
     mode=m.err&&last==='appearance'?'edit':'return';
     if(!m.err&&last==='appearance')serverMessage='Appearance saved.';
     if(!m.err&&(play===hero.name||UI.autoName===hero.name)){
       UI.autoName=null;return transmit({t:'play',name:hero.name})
     }
   }else{
     mode='create';
     if(!m.err||!draft.race){
       edits.clear();
       draft=fresh(Object.hasOwn(SH.RACES,UI.prof.race)?UI.prof.race:'human',UI.prof);
       step=0;name.value=last==='chooseHero'?'':UI.prof.name||''
     }
     if(!m.err&&UI.autoName){name.value=UI.autoName;UI.autoName=null;step=2;deferAuto=true}
   }
   options.scrollTop=detail.scrollTop=0;setZoom(mode==='edit'?1.72:1);layout();
   if(deferAuto){deferAuto=false;enter()}
 }
 CharSel.show=show;
 CharSel.render=layout;
 CharSel.showNew=()=>{if(active())layout()};
 name.oninput=()=>{serverMessage='';notify('')};
 panel.addEventListener('keydown',e=>{
   e.stopPropagation();
   if(e.key==='Enter'&&e.target===name){e.preventDefault();enter()}
   else if(e.key==='Escape'&&!busy){
     if(mode==='edit'){mode='return';move(0)}
     else if(confirmed){confirmed=false;layout()}
     else if(mode==='create'&&step>0)move(step-1)
   }
 });
 panel.addEventListener('click',e=>{
   const b=e.target.closest('button[data-cs]');if(!b)return;
   const act=b.dataset.cs,n=Number(b.dataset.n);
   if(act==='leave'){if(window.sunderShell?.leave)return window.sunderShell.leave();try{Net.ws?.close()}catch{}location.replace(location.pathname);return}
   if(busy)return;
   serverMessage='';
   if(act==='delete'&&mode==='return'&&hero){
     if(!delAsk){delAsk=true;layout();notify('This erases '+hero.name+' for good: level, items, cards, spells and bed. Buildings stay standing. Press the red button to confirm.');return}
     delAsk=false;return transmit({t:'delchar',name:hero.name})
   }
   delAsk=false;
   switch(act){
     case 'commit':return enter();
     case 'name':name.value=choose(names)+' '+choose(surnames);notify('');name.focus();return;
     case 'back':return move(step-1);
     case 'step':return move(n);
     case 'legacy':selected=n;confirmed=false;break;
     case 'abort':confirmed=false;break;
     case 'edit':mode='edit';draft=fresh(hero.race,{...hero.app,cls:familyOf(hero)});return move(1);
     case 'cancel':mode='return';return move(0);
     case 'race':{
       edits.set(draft.race,draft);
       const id=b.dataset.race;
       const base=edits.get(id)||UI.prof;
       draft=fresh(id,{...base,cls:draft.cls});break
     }
     case 'class':draft.cls=b.dataset.cls;break;
     case 'skin':case 'hair':draft[act]=n;break;
     case 'dye':draft.dye=Number.isInteger(n)?n:null;break;
     case 'beard':draft.beard=!!n;break;
     case 'cut':draft.hairStyle=n;break;
     case 'random':scramble();break;
     case 'undo':draft=fresh(draft.race,{...(mode==='edit'?hero.app:UI.prof),cls:draft.cls});break;
     case 'left':case 'right':yaw+=act==='left'?-.39:.39;return;
     case 'in':case 'out':return setZoom(zoom+(act==='in'?.22:-.22));
     case 'reset':yaw=baseYaw(raceOf(current()));return setZoom(1);
   }
   const ref=[...panel.querySelectorAll('[data-cs="'+act+'"]')].indexOf(b);
   layout();
   if(e.detail===0)panel.querySelectorAll('[data-cs="'+act+'"]')[ref]?.focus()
 });
 // One renderer per game window. The idle clock belongs to the portrait,
 // and the previous rig is explicitly disposed when changing appearance.
 const T=THREE;
 const baseYaw=id=>id==='centaur'?-.73:id==='arachnid'?-.45:-.29;
 let gpu,scene,camera,stand,shadow,bounds,model,signature='',loadedRace='',frame=0,last=0,clock=0,spin=null,yaw=0,zoom=1;
 function initView(){
   gpu=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   gfxRenderer(gpu);gpu.setClearColor(0,0);gpu.setPixelRatio(clamp(devicePixelRatio,1.25,2));
   scene=new T.Scene();scene.environment=makeEnv(gpu);
   scene.add(new T.HemisphereLight(0xfff3e6,0x938787,.95));
   for(const [rgb,str,x,y,z] of [[0xffebce,1.64,-3,5,4],[0xc2dcff,1.05,4,1,2],[0x7eefff,2.21,2,2,-3],[0xffd589,1.55,-1,1,-3]]){
     const lamp=new T.DirectionalLight(rgb,str);lamp.position.set(x,y,z);scene.add(lamp)
   }
   camera=new T.OrthographicCamera(-1,1,1,-1,.02,60);
   shadow=new T.Group();scene.add(shadow);
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const ctx=cv.getContext('2d'),gr=ctx.createRadialGradient(64,64,1,64,64,64);
   gr.addColorStop(0,'#030812f9');gr.addColorStop(.48,'#000614cc');gr.addColorStop(1,'#03061200');ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
   const disc=new T.Mesh(new T.PlaneGeometry(2.3,2.3),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false}));
   disc.rotation.x=-Math.PI/2;shadow.add(disc);
   for(const radius of [.79,.82,.93]){
     const ring=new T.Mesh(new T.RingGeometry(radius,radius+.004,120),new T.MeshBasicMaterial({color:radius===.82?0x96eadf:0xfada9d,transparent:true,opacity:radius===.82?.65:.24,depthWrite:false}));
     ring.rotation.x=-Math.PI/2;shadow.add(ring)
   }
   stand=new T.Group();scene.add(stand);view.append(gpu.domElement)
 }
 function release(){
   if(frame)cancelAnimationFrame(frame);
   frame=0;spin=null;signature='';
   if(model){stand.remove(model.root);model.release();model=null}
   gpu?.renderLists.dispose();gpu?.clear()
 }
 function fit(){
   if(!model||!view.clientHeight||!view.clientWidth)return;
   const aspect=view.clientWidth/view.clientHeight;
   gpu.setSize(view.clientWidth,view.clientHeight,false);
   const size=bounds.getSize(new T.Vector3()),dim=Math.max(size.x,size.z);
   const tilt=loadedRace==='arachnid'?.39:.16;
   const full=Math.max((size.y+dim*tilt*.52)*.544,dim*.565/aspect,.25);
   const h=full/zoom,y=bounds.max.y-size.y*.5+size.y*.42*(1-1/zoom);
   camera.left=-h*aspect;camera.right=h*aspect;camera.top=h;camera.bottom=-h;
   camera.position.set(0,y+8*tilt,8);camera.lookAt(0,y,0);camera.updateProjectionMatrix();
   shadow.scale.setScalar(Math.min(full*aspect,Math.max(size.y*.43,dim*.61)));
   shadow.position.y=bounds.min.y+.006
 }
 function setZoom(amount){zoom=clamp(amount,1,3.15);view.classList.toggle('csCropped',zoom>1.13);fit()}
 function animate(now){
   frame=0;
   if(!active()){release();return}
   if(!model)return;
   try{
     if(now-last>31||spin!==null){
       const dt=clamp((now-last)/1000,0,.066);last=now;clock+=dt;
       model.sample('idle',clock/4%1,dt);
       stand.rotation.y=yaw;gpu.render(scene,camera)
     }
     frame=requestAnimationFrame(animate)
   }catch(e){release();by('csFallback').hidden=false;console.warn('Character pose',e)}
 }
 function showModel(){
   if(!active()){release();return}
   const c=current(),a=c?.app||c,id=raceOf(c);
   const key=c?[id,a.skin,a.hair,a.hairStyle,+!!a.beard,a.dye].join('/'):'';
   if(key&&signature===key)return;
   release();
   const fallback=by('csFallback');
   fallback.innerHTML=c?avatar(id):icon('star',95);
   fallback.hidden=false;
   if(!c||!globalThis.PlayHD)return;
   try{
     if(!gpu)initView();
     model=globalThis.PlayHD.createRaceModel(id,a);
     if(loadedRace!==id)yaw=baseYaw(id);
     loadedRace=id;signature=key;clock=0;last=performance.now();
     model.sample('idle',0,.016);
     stand.rotation.y=0;stand.add(model.root);stand.updateMatrixWorld(true);
     bounds=new T.Box3().setFromObject(model.root);
     fit();fallback.hidden=true;animate(last+34)
   }catch(e){release();fallback.hidden=false;console.warn('Character preview',id,e)}
 }
 new ResizeObserver(fit).observe(view);
 new MutationObserver(()=>{if(!active()){release();loadedRace=''}}).observe(panel,{attributes:true,attributeFilter:['class']});
 view.addEventListener('pointerdown',e=>{spin=e.clientX;view.setPointerCapture(e.pointerId)});
 view.addEventListener('pointermove',e=>{if(spin!==null){yaw+=(e.clientX-spin)*.014;spin=e.clientX}});
 view.addEventListener('lostpointercapture',()=>{spin=null});
 view.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom-Math.sign(e.deltaY)*.15)},{passive:false});
 view.addEventListener('keydown',e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){yaw+=e.key==='ArrowLeft'?-.24:.24;e.preventDefault()}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){setZoom(zoom+(e.key==='ArrowUp'?.15:-.15));e.preventDefault()}
 });
 return Object.freeze({modelsLoaded(data){portraits=data;if(active())layout()}})
})();
