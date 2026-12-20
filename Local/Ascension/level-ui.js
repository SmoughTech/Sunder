(function installProgression(){
  'use strict';
  const E=v=>escH(String(v??'')), qty=(n,word)=>`${n} ${word}${n===1?'':'s'}`;
  const root=document.createElement('div');
  root.id='sundAtlas';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-label','Character progression');
  root.classList.add('hidden');
  document.body.appendChild(root);
  const $a=s=>root.querySelector(s), svg=(content,size=24,cls='')=>`<svg class="${cls}" height="${size}" width="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.35" aria-hidden="true">${content}</svg>`;
  const glyphs={
    galaxy:'M16 1L19 12L30 16L19 20L16 31L13 20L2 16L13 12Z M16 12V20M12 16H20 M10 8L5 5L8 10 M22 8L27 5L24 10 M10 24L5 27L8 22 M22 24L27 27L24 22',
    heritage:'M15 27L4 18L8 7L16 3L24 7L28 18L16 28L15 10L9 7M16 17L24 7M16 23L22 17L28 18M16 20L10 14L4 18M9 26L16 30L23 26',
    spellbook:'M16 9Q10 4 3 6V25Q10 23 16 28Q22 23 29 25V6Q22 4 16 9V27 M7 10L12 12M7 14L12 16M7 18L12 20M20 14L23 10L26 14L23 18Z',
    deck:'M10 5H25V28H10Z M6 24L3 7L8 6M27 8L30 9L27 23M17.5 9L22 16L17.5 23L13 16Z M16 16H19',
    stats:'M16 3L27 7V15Q27 24 16 29Q5 24 5 15V7Z M16 7L22 10V16L16 23L10 16V10Z M16 10V19',
    str:'M4 28L12 20M7 15L17 25M10 18L23 4L29 3L28 9L14 22 M15 17L25 7M3 24L8 29',
    con:'M16 28L5 17C-3 7 10 1 16 11C22 1 35 7 27 17Z M6 16H12L15 12L18 20L20 16H26',
    dex:'M3 29L28 4M21 4H28V11M9 28L11 21L4 23M8 4Q25 6 28 24L8 4M7 7Q20 10 25 25',
    int:'M16 2L28 14L16 30L4 14Z M4 14H28M16 3L11 14L16 29L21 14L16 3',
    wis:'M2 16Q16 0 30 16Q16 32 2 16Z M21 16A5 5 0 1 1 11 16A5 5 0 1 1 21 16 M16 4V1 M9 6L6 3M23 6L26 3M16 28V31',
    chr:'M3 9L10 16L16 5L22 16L29 9L25 23H7ZM8 27H24 M16 13L18 17L16 20L14 17Z',
    fighter:'M16 3L28 8V16Q27 23 16 30Q5 23 4 16V8ZM16 7V25M8 11L16 8L24 11',
    ranger:'M4 27Q5 6 26 5L15 17ZM4 27L26 5M21 5H27V11M7 21L3 20M10 24L11 28',
    rogue:'M4 27L13 18M7 14L18 25M11 17L27 3L24 14L16 21M17 14L26 5M3 24L8 29',
    mage:'M16 2L19 13L30 16L19 19L16 30L13 19L2 16L13 13ZM6 6L11 11M21 21L26 26M6 26L11 21M21 11L26 6',
    paladin:'M16 2L19 7V20H13V7ZM8 18L10 20H22L24 18M16 20V29M13 28H19M8 6Q-1 14 9 23M24 6Q33 14 23 23',
    cleric:'M16 4L20 11L16 18L12 11ZM2 11Q2 21 13 23L16 29L19 23Q30 21 30 11L21 16L16 21L11 16ZM4 5L9 9M28 5L23 9',
    close:'M7 7L25 25M7 25L25 7',next:'M12 7L21 16L12 25',back:'M20 7L11 16L20 25',
    search:'M22 13A9 9 0 1 1 4 13A9 9 0 1 1 22 13M20 20L28 28',plus:'M7 16H25M16 7V25',
    lock:'M7 14H25V28H7Z M11 14V9A5 5 0 1 1 21 9V14 M16 19V23',
    reset:'M9 3H3V9 M23 3H29V9M9 29H3V23M23 29H29V23M16 9L23 16L16 23L9 16Z'
  };
  const icon=(k,size=23)=>svg(`<path d="${glyphs[k]||glyphs.galaxy}"/>`,size);
  const label=(title,value='')=>`<div class="alabel">${title}<strong>${value}</strong></div>`;
  const slots=[0,3,4], key=i=>E(Keys.label('ab'+(i+1))), roman=['','I','II','III','IV','V'];
  const nameOf=(id)=>SH.GALAXY.classes[id]?.name||SH.GALAXY.families[id]?.name||SH.RACES[id]?.name||id;
  const col=k=>SH.GALAXY.col[k]||'#dec086';
  const action=(name,body,cls='',extra='')=>`<button type="button" data-act="${name}" class="${cls}" ${extra}>${body}</button>`;
  const set=(sel,html)=>{$a(sel).innerHTML=html;};
  const gear=()=>Object.entries(Net.you?.eqx||{}).reduce((n,[slot,g])=>n+(Net.you?.equip?.[slot]&&['might','balanced'].includes(g?.en?.k)?g.en.t>=5?3:g.en.t>=3?2:1:0),0);
  const packs=p=>p.pack ? 'Resume reveal' : p.packs ? `Open ${p.packs>1?'a':'your'} pack` : '';
  const packCount=p=>Net.you?.inv?(p.packReserve||0)+Net.you.inv.reduce((n,it)=>n+(it?.id==='card_pack'?it.n||1:0),0):p.packs||0;
  const cd=(skill,id,st)=>Math.round(skill.cd*(1-(st.upgrades[id]||0))*100)/100;
  function crest(cls,lvl) {
    const seal=Array.from({length:72},(_,i)=>`<path transform="rotate(${i*5})" d="M0 -95V-${i%6?92:86}" opacity="${i%6?.5:1}"/>`).join('');
    return `<svg class="acrest" aria-hidden="true" viewBox="-110 -110 220 220" fill="none" stroke="currentColor">
    <circle r="98" opacity=".55"/><circle r="89" opacity=".3"/><circle r="78" stroke-dasharray="1 4" />
    <g class="aprecess">${seal}</g>
    <path opacity=".4" d="M0 -89L77 44H-77ZM0 89L77 -44H-77Z M-60 -60L60 60M60 -60L-60 60"/>
    <path d="M0 -106L6 -89L0 -73L-6 -89Z M-106 0L-89 -6L-73 0L-89 6Z M106 0L89 -6L73 0L89 6Z" fill="#112234"/>
    <path d="M0 -67Q26 -48 56 -48L52 5Q46 38 0 60Q-46 38 -52 5L-56 -48Q-26 -48 0 -67Z" fill="#0b1420" stroke-width="1.5"/>
    <path d="M0 -58Q24 -42 49 -42L45 5Q40 32 0 52Q-40 32 -45 5L-49 -42Q-24 -42 0 -58Z" opacity=".68" fill="var(--atint)" />
    <path transform="translate(-38 -43) scale(2.38)" d="${glyphs[cls]||glyphs.galaxy}" stroke-linecap="round" stroke-linejoin="round" stroke-width=".95" />
    <path d="M0 98L-27 71L0 44L27 71Z" fill="#0b1420"/>
    <text x="0" y="77" font-family="Georgia" font-size="21" fill="#f7e9c7" stroke="none" text-anchor="middle">${lvl}</text></svg>`;
  }
  const A=Level.atlas={
    icon,packCount,page:null, st:null, sel:null, family:null, branch:null, query:'', modal:null, camera:null,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
    paused:matchMedia('(prefers-reduced-motion: reduce)').matches,
    show(page){
      cancelAnimationFrame(this.queued);this.queued=null;
      this.hover=this.hoverFamily=this.drag=null;this.lastFrame=0;this.holdUntil=0;
      if(!page||!Level.p||Level.p.moba||Net.you?.dead){
        if(!this.page)return;
        this.page=null;
        root.classList.add('hidden');
        Level.open=Galaxy.open=false;
        root.querySelector(':focus')?.blur();
        UI.focus();
        return;
      }
      this.page=page;
      this.sel=this.family=this.branch=this.modal=this.camera=null;
      this.query='';
      this.tier=0;
      this.orb=null;
      this.drag=null;
      Input.lDown=Input.rDown=Input.lPress=Input.rPress=false;
      Input.keys={}; Input.pressed={};
      Level.open=page==='stats'; Galaxy.open=!Level.open;
      G.uiFocus=true;
      root.classList.remove('hidden');
      root.innerHTML=`<header></header><main class="${page==='stats'?'astats':'amap'}"></main><footer></footer><div class="amodal" hidden></div>`;
      if(Galaxy.open){
        set('main',`<aside class="abrowse"><div class="asearch">${icon('search',19)}<input placeholder="Find a star or skill" aria-label="Search stars and skills" maxlength="60" autocomplete="off"></div><div class="abrowselist"></div></aside>
        <section class="aspace"><canvas aria-label="${page==='galaxy'?'Drag to rotate and tilt. Right-drag or Shift-drag to pan.':'Drag to pan.'} Scroll to zoom. Browse individual stars using the side panels."></canvas>
        <div class="ahover" hidden></div><div class="amaptools">${page==='galaxy'?action('spin',this.spinIcon()):''}${action('in','+','','aria-label="Zoom in"')}${action('out','-','','aria-label="Zoom out"')}${action('fit',icon('reset',16)+' Fit')}</div>
        <div class="amapguide">${page==='galaxy'?'Drag to rotate &nbsp;·&nbsp; Right-drag to pan':'Drag to pan'} &nbsp;·&nbsp; Scroll to zoom</div></section>
        <aside class="ainspect"></aside>`);
        if(page==='galaxy')this.spiral??=createSunderSpiral(SH.GALAXY,glyphs);
        this.wireMap();
      }
      this.refresh();
    },
    refresh(previous){
      const p=Level.p;
      if(!this.page)return;
      if(!p||p.moba) return this.show(null);
      this.st=SH.starState(p);
      this.byId=SH.GALAXY.stars;
      this.stars=Object.values(this.byId).filter(s=>!s.race||s.race===p.race);
      this.checks=new Map();
      this.gear=gear();
      const family=p.cls||this.byId[(p.stars||[]).find(id=>this.byId[id]?.kind==='class')]?.cls;
      this.home=family;
      this.role=E(nameOf(this.st.main||family)||'Unsworn');
      root.style.setProperty('--aclass',col(family));
      root.style.setProperty('--atint',col(family)+'20');
      const tabs=[['stats','Attributes',p.pts],['galaxy','Galaxy',this.st.avail],['heritage','Heritage',this.st.heritage],['spellbook','Spellbook'],['deck','Deck']];
      set('header',`<div class="amark">${icon('galaxy',36)}<span><b>${E(Net.name||'Sunder')}</b><small>Level ${p.lvl} &nbsp;·&nbsp; ${this.role}</small></span></div>
      <nav>${tabs.map(([id,txt,n])=>action(id,icon(id,20)+txt+(n>0?`<em>${n}</em>`:''),this.page===id?'acurrent':'')).join('')}</nav>
      ${action('close',icon('close',23),'aclose','title="Close (Esc)" aria-label="Close"')}`);
      this.renderSkills();
      if(this.page==='stats')this.stats();
      else {
        const prevCount=previous?.stars?.length||0;
        if(previous && prevCount>p.stars.length){this.sel=null;this.camera=null;this.family=this.branch=null;}
        if(this.page==='heritage'&&!this.sel)this.sel=this.stars.find(s=>s.race&&!this.block(s))||this.stars.find(s=>s.race);
        this.browse(); this.inspect(); this.draw();
        if(previous && p.stars.length>prevCount && this.sel && this.st.own.has(this.sel.id)){
          const panel=$a('.ainspect');
          panel.animate([{boxShadow:'inset 0 0 36px #70dfcf55'},{boxShadow:'inset 0 0 0 transparent'}],{duration:700});
          if(typeof SFX!=='undefined'&&SFX.ctx)SFX.tone({f:523,f2:784,dur:.23,v:.12,type:'sine'});
        }
      }
    },
    syncGear(){
      if(Net.you?.dead) return this.show(null);
      if(this.page==='stats'&&(this.gear!==gear()||this.rewardCount!==packCount(Level.p)))this.refresh();
    },
    stats(){
      this.rewardCount=packCount(Level.p);
      const p={...Level.p,packs:this.rewardCount},rc=SH.RACES[p.race],st=this.st,ga=SH.starAttrs(p),ge=this.gear;
      const percent=p.max?100:Math.min(100,100*p.xp/Math.max(1,p.need));
      const mem=SH.magic?.memory(p);
      const progress=(id,title,body,num)=>action(id,`${icon(id,29)}<span><b>${title}</b><small>${body}</small></span>${num!=null?`<em>${num}</em>`:''}${icon('next',16)}`,'aroute');
      const cr=SH.cardRules;
      const oldScroll=$a('.astatrows')?.scrollTop||0;
      set('main',`<section class="abanner">
        ${crest(this.home,p.lvl)}
        <div class="aname"><span>${E(rc.name)} &nbsp;·&nbsp; ${this.role}</span><h2>${E(Net.name||'Sunder')}</h2></div>
        <div class="axp">${label('Level '+p.lvl,p.max?'Max level':`${p.xp.toLocaleString()} / ${p.need.toLocaleString()} XP`)}<div><i style="width:${percent}%"></i></div></div>
        <p>${E(st.legacy||rc.desc)}</p>
        ${action('bonuses','View all bonuses '+icon('next',15),'atext')}
      </section>
      <section class="apoints"><div class="atop"><h2>Attributes</h2><span>${qty(p.pts||0,'point')} available</span></div>
        <div class="astatrows">${Object.entries(SH.ATTRS).map(([k,info])=>{
          const star=ga[k]||0, v=(p.attrs[k]||0)+star+ge;
          return `<div class="astat" title="${E(info.desc)}${star||ge?` Base ${p.attrs[k]} · Stars ${star} · Gear ${ge}`:''}">
            ${icon(k,30)}<b>${v}</b><span>${E(info.name)}${star||ge?` <i>+${star+ge}</i>`:''}<small>${E(SH.describeMods(info.per))}</small></span>
            ${action('attr',icon('plus',19),'asquare',`data-key="${k}" title="Add 1 ${E(info.name)}" aria-label="Add 1 ${E(info.name)}" ${p.pts?'':'disabled'}`)}
          </div>`;
        }).join('')}</div>
        <div class="anote">Each row shows the bonus per point. ${ge?'Equipped gear grants +'+ge+' to all attributes.':''}</div>
      </section>
      <section class="aroutes">
        ${label('Progression')}
        ${progress('galaxy','Galaxy',st.main?`${this.role} · ${qty(st.avail,'star point')}`:'Develop your class',st.avail||null)}
        ${progress('heritage',E(rc.name)+' heritage',E(st.legacy||'Trace your lineage'),st.heritage||null)}
        ${progress('spellbook','Spellbook',mem?`${mem.used} / ${mem.max} memory`:'Review your magic')}
        ${progress('deck','Active deck',cr?`${cr.spent(p.cards||[])} / ${cr.budget(p.lvl)} deck points`:qty(p.cards?.length||0,'card'))}
        <div class="areward">${label('Level rewards',p.pack?'Revealing':qty(p.packs||0,'pack'))}
          ${packs(p)?action('pack',icon('deck',23)+packs(p),'aprimary'):'<small>'+(p.max?'You have reached the final level.':'Your next card pack arrives at level '+(p.lvl+1)+'.')+'</small>'}
        </div>
      </section>`);
      $a('.astatrows').scrollTop=oldScroll;
    },
    renderSkills(){
      const p=Level.p,st=this.st,abilities=SH.RACES[p.race].abil;
      const usable=[...st.skills].filter(id=>SH.ABIL[id]);
      if(SH.magic)for(const id of Object.keys(SH.magic.spells))
        if(!st.skills.has(id)&&SH.magic.ready(p,id,st))usable.push(id);
      const tip=id=>SH.ABIL[id]?E(`${SH.ABIL[id].desc} (${cd(SH.ABIL[id],id,st)}s)`):'';
      set('footer',`<div class="afootlabel">Active skills<small>Change a slot</small></div>`+slots.map((n,i)=>{
        const sk=p.slots?.[i],open=st.slots>i;
        const ids=sk&&!usable.includes(sk)?[sk,...usable]:usable;
        return `<label class="aslot ${open?'':'alocked'}"><kbd>${key(n)}</kbd>${open?`<select title="${tip(sk)||'Assign a skill'}" aria-label="Assign skill to ${key(n)}" data-slot="${i}"><option value="">Empty</option>${ids.map(id=>`<option value="${id}" ${id===sk?'selected':''} title="${tip(id)}">${E(SH.ABIL[id]?.name||id)}</option>`).join('')}</select>`:icon('lock',17)+`<small>Discipline ${i===1?'II':'III'}</small>`}</label>`;
      }).join('')+`<div class="afootlabel">Birthright<small>${E(SH.RACES[p.race].name)}</small></div>`+abilities.slice(0,2).map((sk,i)=>`<span class="aslot" title="${tip(sk)}"><kbd>${key(i+1)}</kbd>${E(SH.ABIL[sk]?.name||sk)}</span>`).join(''));
    },
    block(s){
      if(this.st.own.has(s.id))return 'Acquired';
      if(!this.checks.has(s.id))this.checks.set(s.id,SH.starBlock(Level.p,s.id,this.st));
      return this.checks.get(s.id);
    },
    starBtn(s){
      const owned=this.st.own.has(s.id),why=this.block(s);
      return action('star',`<i>${owned?'✓':!why?'✧':roman[s.tier]||'·'}</i><span>${E(s.name)}</span>`, `astarbtn ${owned?'aowned':why?'':'afree'} ${this.sel===s?'achosen':''}`,`data-id="${s.id}" title="${E(why||s.desc)}"`);
    },
    browse(){
      const list=$a('.abrowselist'),oldY=list.scrollTop,tree=SH.GALAXY;
      const reset=action('all',icon('back',15)+' All families','atext');
      let html='';
      if(this.query){
        const match=this.stars.filter(s=>`${s.name} ${s.kind==='class'?SH.CLASSES[s.cls].name:''} ${s.desc} ${nameOf(s.branch)||''} ${nameOf(s.cls)||''} ${s.kind}`.toLowerCase().includes(this.query));
        html=label('Results',match.length)+match.slice(0,180).map(s=>this.starBtn(s)).join('')+(match.length>180?'<p>Narrow your search to see more.</p>':match.length?'':'<p>No matching stars.</p>');
      } else if(this.page==='heritage'){
        const stars=this.stars.filter(s=>s.race);
        for(const [i,title] of ['Birthright','Heritage','Legacy'].entries()){
          const a=stars.filter(s=>s.tier===i+1);
          html+=label(title,'Lv. '+[1,15,35][i])+a.map(s=>this.starBtn(s)).join('');
        }
      } else if(this.branch){
        const outer=this.branch==='trunk',nodes=this.stars.filter(s=>s.cls===this.family&&(outer?!s.branch:s.branch===this.branch));
        html=action('family',icon('back',15)+E(nameOf(this.family)),'atext',`data-id="${this.family}"`);
        html+=`<h2>${E(nameOf(outer?this.family:this.branch))}</h2>`;
        for(const i of outer?[1]:[2,3,4,5]){
          const at=nodes.filter(s=>s.tier===i);
          html+=label(`Tier ${roman[i]}`,'Lv. '+[0,1,12,24,36,48][i])+at.map(s=>this.starBtn(s)).join('');
        }
      } else if(this.family){
        const f=tree.families[this.family];
        const row=(id,text,i)=>action('branch',`<span>${text}</span>${i?icon('next',17):'<em>Main</em>'}`,'afamily',`data-id="${id}"`);
        html=reset+`<h2>${E(f.name)}</h2>`+label('Shared path','Lv. 1')+row('trunk',f.name,true)+label('Classes','Lv. 12')+f.classes.map(k=>row(k,nameOf(k),k!==this.st.main)).join('');
      } else {
        html=label('Families','6')+tree.arms.map(f=>action('family',`${icon(f,24)}<span>${E(nameOf(f))}</span>${this.home===f?'<em>Home</em>':icon('next',16)}`,'afamily',`style="--family:${col(f)}" data-id="${f}"`)).join('');
        html+=label('Lineage')+action('heritage',icon('heritage',24)+`<span>${E(SH.RACES[Level.p.race].name)}</span>`+icon('next',16),'afamily');
      }
      list.innerHTML=html;
      list.scrollTop=oldY;
    },
    inspect(){
      const s=this.sel,p=Level.p,st=this.st,tree=SH.GALAXY,herit=this.page==='heritage',h=herit?st.heritage:st.avail;
      let html=`<div class="abalance">${icon(herit?'heritage':'galaxy',26)}<span>${herit?'Heritage':'Star'} points</span><b>${h}</b></div>`;
      if(!s){
        html+=`<h2>The Galaxy</h2><p>Follow a spiral arm to explore a family. Select a star to see its power and cost, or the central sun to open Heritage.</p>${label('Next steps')}`;
        const available=this.stars.filter(s=>!s.race&&(s.cls===this.home||!this.home)&&!this.block(s));
        html+=available.length?available.slice(0,5).map(x=>this.starBtn(x)).join(''):'<p>Earn star points by leveling. Open Heritage to spend your separate lineage points.</p>';
        html+='<p>Only your first class in your home family reaches tier V. Transposition orbs borrow one earlier tier from a different family.</p>';
      }else{
        const owned=st.own.has(s.id),why=owned?null:this.block(s),skill=s.skill&&SH.ABIL[s.skill];
        const subj=s.race?s.legacy||SH.RACES[p.race].name:nameOf(s.kind==='branch'?s.cls:s.branch||s.cls);
        const kind=s.kind==='class'?'Shared path':s.kind==='branch'?'Focus':s.kind;
        const price=s.kind==='class'&&!st.classes?0:s.cost??1;
        html+=`<div class="akind" style="color:${col(s.cls)}">${s.kind==='class'?'':E(subj)+' &nbsp;·&nbsp; '}${E(kind)} &nbsp;${roman[s.tier]||''}</div><h2>${E(s.name)}</h2>${s.name===s.desc?'':'<p>'+E(s.desc||skill?.desc)+'</p>'}`;
        const favored=tree.classes[s.branch]?.favored;
        if(s.kind==='branch'&&favored?.length)html+=`<p>Favored schools &nbsp; ${E(favored.map(k=>SH.magic?.schools?.find(sc=>sc.id===k)?.name||k).join(', '))}</p>`;
        if(skill)html+=`<small>${cd(skill,s.skill,st)}s cooldown${skill.mana?' &nbsp;·&nbsp; '+skill.mana+' mana':''}</small>`;
        if(!owned&&s.skill&&st.skills.has(s.skill))html+='<small>Already learned. A second copy reduces its cooldown by 5%, up to 40%.</small>';
        if(owned){
          html+='<strong class="aacquired">✓ &nbsp; Acquired</strong>';
          if(skill)html+=`<div class="aassign">${slots.slice(0,st.slots).map((n,i)=>action('slot',`Slot ${key(n)}`,'',`data-slot="${i}"`)).join('')}</div>`;
          const dest=p.orbs?.[s.id];
          if(dest){
            html+=action('dest','Visit '+E(nameOf(dest))+' '+roman[s.tier-1],'aprimary',`data-id="${dest}"`);
            if(tree.reclaimable?.(p,s.id))html+=action('reclaim','Reclaim orb','atext');
          }
          if(s.id==='human:r8'){
            const opts=Object.keys(SH.RACES).filter(id=>id!=='human'&&this.byId[id+':r2']);
            html+=label('Copy a passive')+`<select data-passive aria-label="Choose a racial passive"><option value="">Choose a race…</option>${opts.map(id=>`<option value="${id}" ${p.passive===id?'selected':''}>${E(nameOf(id)+' · '+this.byId[id+':r2'].name)}</option>`).join('')}</select>`;
            if(p.passive)html+=`<p>${E(this.byId[p.passive+':r2']?.desc)}</p>`;
          }
        }else{
          html+=label('Level '+s.lvl,price?qty(price,'point'):'Free');
          if(why)html+=`<div class="awhy">${icon('lock',17)}<span>${E(why)}</span></div>`;
          else{
            if(s.kind==='branch'&&!st.main&&s.cls===this.home) html+='<p>This becomes your main class, the only path that can reach tier V.</p>';
            if(s.legacy&&!st.legacy)html+='<p>Choosing this Legacy closes the other path.</p>';
            if(s.kind==='orb'){
              const opts=tree.targets(p,s.id);
              html+=`<select data-orb aria-label="Choose a transposition target"><option value="">Borrow tier ${roman[s.tier-1]} from…</option>${opts.map(id=>`<option value="${id}" ${this.orb===id?'selected':''}>${E(nameOf(id))}${tree.classes[id]?' · '+E(nameOf(tree.classes[id].cls)):''}</option>`).join('')}</select>`;
            }
            html+=action('buy',icon('galaxy',20)+(s.kind==='orb'?'Open tier':'Take star'),'aprimary',s.kind==='orb'&&!this.orb?'disabled':'');
          }
        }
        const adj=(s.links||[]).map(id=>this.byId[id]).filter(x=>x&&(!x.race||x.race===p.race));
        if(adj.length)html+=label('Linked stars',adj.length)+adj.map(x=>this.starBtn(x)).join('');
      }
      html+=`<div class="arespec">${action('respec','Reset progression','atext')}${action('help','Guide','atext')}</div>`;
      set('.ainspect',html);
    }
  };

  Object.assign(A,{
    spinIcon(){
      return svg(this.paused?'<path fill="currentColor" d="M9 5L26 16L9 27Z"/>':'<path d="M11 6V26M21 6V26" stroke-width="4"/>',16);
    },
    updateSpin(){
      const b=$a('[data-act="spin"]');if(!b)return;
      b.innerHTML=this.spinIcon();
      b.title=this.paused?'Resume rotation':'Pause rotation';
      b.setAttribute('aria-label',b.title);
    },
    centerAt(s,zoom=6){
      const cam=this.camera||this.spiral.initial();
      this.camera={...cam,...this.spiral.position(s,cam),z:zoom};
    },
    jump(s,focus=true){
      if(!s)return;
      const page=s.race?'heritage':'galaxy';
      if(this.page!==page)this.show(page);
      this.clearHover();this.sel=s;this.orb=null;
      if(focus&&!s.race){ this.family=s.cls; this.branch=s.branch||'trunk'; this.centerAt(s,Math.max(this.camera?.z||1,6)); }
      if(s.race&&focus)this.camera=null;
      this.browse(); this.inspect(); $a('.ainspect').scrollTop=0;
      $a('.abrowselist .achosen')?.scrollIntoView({block:'nearest'});
      this.draw();
    },
    branchView(family,branch,tier=0){
      if(this.page!=='galaxy')this.show('galaxy');
      this.family=family;this.branch=branch;
      this.query=$a('input').value='';
      const all=this.stars.filter(s=>s.cls===family&&(!branch||(branch==='trunk'?!s.branch:s.branch===branch))&&(!tier||s.tier===tier));
      if(!all.length)return;
      this.camera=this.bounds(all);
      const chosen=all.find(s=>!this.block(s))||all.find(s=>s.kind==='class'||s.kind==='branch')||all[0];
      if(branch==='trunk'||tier)this.centerAt(chosen,7);
      this.jump(chosen,false);
      if(!tier)$a('.abrowselist').scrollTop=0;
    },
    bounds(points){
      const w=$a('canvas').clientWidth,h=$a('canvas').clientHeight;
      const spiral=this.page==='galaxy',cam=spiral?(this.camera||this.spiral.initial()):{};
      if(spiral)points=points.map(s=>this.spiral.position(s,cam));
      const xs=points.map(x=>x.x),ys=points.map(x=>x.y);
      const minX=Math.min(...xs),minY=Math.min(...ys),maxX=Math.max(...xs),maxY=Math.max(...ys);
      const z=spiral?Math.min((w-80)/(maxX-minX+.001),(h-128)/(maxY-minY+.001))/this.spiral.size(w,h):
         1.82*Math.min(w/(maxX-minX+.001),h/(maxY-minY+.001))/Math.min(w,h);
      return {...cam,x:(minX+maxX)/2,y:(minY+maxY)/2,z:Math.max(.7,Math.min(13,z))};
    },
    zoom(factor,x=0,y=0){
      this.clearHover();this.holdUntil=performance.now()+3400;
      const cam=this.camera,z=Math.max(.65,Math.min(28,cam.z*factor));
      const delta=(1-cam.z/z)/this.scale;
      cam.x=Math.min(1.18,Math.max(-1.18,cam.x+x*delta));cam.y=Math.min(1.18,Math.max(-1.18,cam.y+y*delta));cam.z=z;
      this.draw();
    },
    clearHover(){
      this.hover=this.hoverFamily=null;
      const tip=$a('.ahover');
      if(tip)tip.hidden=true;
    },
    wireMap(){
      const cv=$a('canvas'),tip=$a('.ahover'),spiral=this.page==='galaxy';
      const pos=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
      const hit=(x,y)=>{
        for(const b of this.labels)if(Math.abs(b.x-x)<b.w/2&&Math.abs(b.y-y)<(b.race?b.w/2:12))return b;
        let found,dist=Infinity;
        for(const q of this.dots){
          const d=(x-q.x)**2+(y-q.y)**2;
          if(spiral&&(q.s.kind==='class'||q.s.kind==='branch')&&d<=q.radius*q.radius)return q;
          const reach=spiral?Math.max(5,Math.min(15,q.radius+3+this.camera.z*.85)):14;
          if(d<reach*reach&&d<dist){found=q;dist=d;}
        }
        return found;
      };
      this.updateSpin();
      cv.oncontextmenu=e=>e.preventDefault();
      cv.onpointerdown=e=>{
        if(this.drag||!this.camera||e.button>2)return;
        e.preventDefault();cv.setPointerCapture(e.pointerId);
        this.drag={x:e.clientX,y:e.clientY,cam:{...this.camera},pan:!spiral||e.shiftKey||e.button!==0,pointer:e.pointerId};
        this.clearHover();
      };
      cv.onpointermove=e=>{
        if(this.drag){
          const d=this.drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
          if(d.pointer!==e.pointerId)return;
          if(Math.abs(dx)+Math.abs(dy)>4)d.moved=true;
          if(d.moved){
            cv.style.cursor='grabbing';
            if(d.pan){
              this.camera.x=Math.min(1.18,Math.max(-1.18,d.cam.x-dx/this.scale));
              this.camera.y=Math.min(1.18,Math.max(-1.18,d.cam.y-dy/this.scale));
            }else this.spiral.turn(this.camera,d.cam,d.cam.spin-dx*.006,d.cam.tilt+dy*.0046);
            this.holdUntil=performance.now()+5200;
            this.schedule();
          }
          return;
        }
        const [x,y]=pos(e),q=hit(x,y);
        this.hover=q;this.hoverFamily=q?.family;
        cv.style.cursor=q?'pointer':'grab';
        tip.hidden=!(q?.s||q?.race);
        if(!tip.hidden){
          const s=q.s;
          tip.innerHTML=q.race?'<b>Heritage</b><span>Open your race constellation.</span>':
            '<b style="color:'+col(s.cls)+'">'+E(s.name)+'</b><span>'+E(s.desc)+'</span><small>'+E(this.block(s)||'Available')+'</small>';
          const tx=x+tip.offsetWidth+16>cv.clientWidth?x-tip.offsetWidth-16:x+16;
          tip.style.left=Math.max(6,Math.min(cv.clientWidth-tip.offsetWidth-6,tx))+'px';
          tip.style.top=Math.max(6,Math.min(cv.clientHeight-tip.offsetHeight-6,y>cv.clientHeight/2?y-tip.offsetHeight-12:y+12))+'px';
        }
        if(spiral)this.schedule();
      };
      cv.onpointerleave=()=>{this.clearHover();if(spiral)this.schedule();};
      cv.onpointercancel=cv.onlostpointercapture=e=>{
        if(e.pointerId===this.drag?.pointer){this.drag=null;cv.style.cursor='grab';this.schedule();}
      };
      cv.onpointerup=e=>{
        const d=this.drag;
        if(!d||e.pointerId!==d.pointer)return;
        this.drag=null;
        cv.style.cursor='grab';
        if(d.moved||e.button!==0||e.shiftKey){if(spiral)this.schedule();return;}
        const [x,y]=pos(e),q=hit(x,y);
        if(q?.family)return this.branchView(q.family,null);
        if(q?.race)return this.show('heritage');
        if(q?.s){
          if(spiral){this.family=q.s.cls;this.branch=q.s.branch||'trunk';}
          this.jump(q.s,false);
        }else if(spiral){
          this.family=this.branch=this.sel=this.orb=null;
          this.clearHover();this.browse();this.inspect();this.draw();
        }
      };
      cv.ondblclick=e=>{
        if(!spiral||e.button!==0||e.shiftKey)return;
        const s=hit(...pos(e))?.s;
        if(s&&s===this.sel&&s.kind!=='orb'&&s.kind!=='branch'&&s.kind!=='class'&&!this.block(s))
          send({t:'lvl',op:'star',id:s.id});
      };
      cv.addEventListener('wheel',e=>{
        e.preventDefault();if(this.drag)return;
        const [x,y]=pos(e),w=cv.clientWidth,h=cv.clientHeight,center=spiral?this.spiral.origin(w,h):{x:w/2,y:h/2};
        this.zoom(Math.exp(Math.max(-.32,Math.min(.32,-e.deltaY*.0025))),x-center.x,y-center.y);
      },{passive:false});
      $a('input').oninput=e=>{this.query=e.target.value.trim().toLowerCase();this.browse();$a('.abrowselist').scrollTop=0;};
    },
    schedule(){
      if(this.queued)return;
      this.queued=requestAnimationFrame(t=>{
        this.queued=null;
        if(!Galaxy.open)return;
        if(this.page==='galaxy'&&this.camera){
          const idle=!this.drag&&!this.hover&&!this.sel&&!this.family&&!this.modal&&!this.paused&&
            t>this.holdUntil&&this.camera.z<=1.25;
          if(idle&&!this.reduced&&t-this.lastFrame<32)return this.schedule();
          const dt=Math.max(0,Math.min(90,t-(this.lastFrame||t)));
          if(idle)this.camera.spin+=dt*.000028;
          this.lastFrame=t;
        }
        this.draw();
      });
    },
    sky(w,h){
      if(this.bg?.width===w&&this.bg.height===h)return this.bg;
      const b=document.createElement('canvas');b.width=w;b.height=h;
      const c=b.getContext('2d');
      let seed=73411;
      const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      c.fillStyle='#060e1a';c.fillRect(0,0,w,h);
      for(let i=0;i<60;i++){
        const t=R(),x=w*t,y=h*(.8-.6*t+(R()-.5)*.5),r=(.05+R()*.35)*h;
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,['#38508014','#2d6a7810','#67395714'][i%3]);g.addColorStop(1,'#00000000');
        c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
      }
      for(let i=0;i<w*h/250;i++){
        c.globalAlpha=.08+R()*.4;c.fillStyle=i%5?'#ddeefa':'#e7bc7f';
        const x=R()*w,y=R()*h,r=R()**4*1.25+.45;c.fillRect(x,y,r,r);
        if(i%81===0){c.fillRect(x-3,y,7,.6);c.fillRect(x,y-3,.6,7);}
      }
      this.bg=b;return b;
    },
    draw(){
      const cv=$a('canvas');if(!cv)return;
      const c=cv.getContext('2d'),w=cv.clientWidth,h=cv.clientHeight,dpr=Math.min(devicePixelRatio,2),tau=2*Math.PI;
      if(!w||!h)return;
      if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
      c.setTransform(dpr,0,0,dpr,0,0);c.globalAlpha=1;
      if(this.page==='galaxy'){
        this.camera??=this.spiral.initial();
        this.spiral.draw(c,this,w,h,this.reduced?0:performance.now());
        if(!this.reduced&&!this.paused&&!this.hover&&!this.drag&&!this.sel&&!this.family&&!this.modal&&this.camera.z<=1.25)
          this.schedule();
        return;
      }
      c.drawImage(this.sky(w,h),0,0);
      const all=this.stars.filter(s=>s.race);
      if(!this.camera)this.camera=this.bounds(all);
      const {x,y,z}=this.camera;
      const scale=this.scale=.425*Math.min(w,h)*z,cx=w*.5-x*scale,cy=h*.5-y*scale;
      const line=(u,v,x,y)=>{c.beginPath();c.moveTo(u,v);c.lineTo(x,y);c.stroke();};
      const circle=(x,y,r,fill=false)=>{c.beginPath();c.arc(x,y,r,0,tau);if(fill)c.fill();else c.stroke();};
      const halo=(x,y,r,color,alpha)=>{
        c.globalAlpha=alpha;
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,color+'ac');g.addColorStop(.4,color+'52');g.addColorStop(1,color+'00');
        c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1;
      };
      const star=(x,y,r,n)=>{
        c.beginPath();
        for(let i=0;i<n*2;i++){
          const a=i*Math.PI/n-Math.PI/2,len=i%2?r*.45:r;
          c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);
        }
        c.closePath();c.fill();
      };
      this.labels=[];this.dots=[];
      c.lineWidth=1;
      c.strokeStyle='#e7c48635';
      for(const r of [.055,.112,.15])circle(cx,cy,r*scale);
      halo(cx,cy,.17*scale,'#dba676',.17);
      const own=this.st.own;
      for(const s of all){
        const u=cx+s.x*scale,v=cy+s.y*scale;
        if(u<-160||v<-160||u>w+160||v>h+160)continue;
        const lit=own.has(s.id),color=col(s.cls);
        for(const link of s.links||[]){
          const end=this.byId[link];if(!end||link<s.id)continue;
          const bright=lit&&own.has(link),sel=this.sel===s||this.sel===end;
          c.lineWidth=bright?2:sel?1.4:1;c.strokeStyle=bright?'#ffe4a3':sel?'#71dfcf':color+'76';
          line(u,v,cx+end.x*scale,cy+end.y*scale);
        }
        if(u<-10||v<-10||u>w+10||v>h+10)continue;
        this.dots.push({s,x:u,y:v,lit,color});
      }
      const titles=[];
      for(const {s,x:u,y:v,lit,color} of this.dots){
        const active=this.sel===s,major=['class','branch','keystone','orb','signature'].includes(s.kind);
        const can=!lit&&(s.race||s.lvl<=Level.p.lvl)&&!this.block(s);
        const r=Math.max(1.2,Math.min(8,((major?3.8:['skill','notable'].includes(s.kind)?2.55:1.55)*Math.sqrt(z))));
        const ink=lit?'#ffe1a0':can?'#70dfcf':color;
        if(lit||can||active||major)halo(u,v,r*(active?5:3.3),ink,lit||can||active?.9:.35);
        c.globalAlpha=active||can||lit?1:.82;
        c.fillStyle=ink;c.lineWidth=1;c.strokeStyle=ink;
        if(s.kind==='keystone'||s.kind==='signature')star(u,v,r*1.4,6);
        else if(s.kind==='skill'||s.kind==='branch')star(u,v,r*1.45,4);
        else if(s.kind==='orb'){circle(u,v,r+1);circle(u,v,r/2,true);}
        else circle(u,v,r,true);
        c.globalAlpha=1;
        if(lit||can){circle(u,v,r+2.5);c.fillStyle='#fff';circle(u,v,Math.max(1,r*.38),true);}
        if(active){c.strokeStyle='#fff4d0';c.lineWidth=1.5;circle(u,v,r+6);c.lineWidth=.75;circle(u,v,r+9);}
        titles.push({s,x:u,y:v+r+15,ink,priority:active?3:can?2:major?1:0});
      }
      {
        c.font='12px Segoe UI';c.textBaseline='middle';c.textAlign='center';
        const setRects=[];
        for(const t of titles.sort((a,b)=>b.priority-a.priority)){
          const len=c.measureText(t.s.name).width+12;
          const x=Math.max(4+len/2,Math.min(w-4-len/2,t.x)),y=t.y;
          if(y+10>=h||setRects.some(q=>Math.abs(x-q.x)<(len+q.len)/2&&Math.abs(y-q.y)<21))continue;
          if(this.dots.some(q=>q.s!==t.s&&Math.abs(x-q.x)<len/2+5&&Math.abs(y-q.y)<16))continue;
          c.fillStyle='#081421e8';c.fillRect(x-len/2,y-10,len,20);c.fillStyle=t.ink;c.fillText(t.s.name,x,y);
          this.labels.push({x,y,w:len,s:t.s});setRects.push({x,y,len});
        }
      }
    },
    pop(id){
      this.modal=id;
      const box=$a('.amodal');box.hidden=!id;
      if(!id){box.innerHTML='';if(this.page==='galaxy')this.schedule();return;}
      const p=Level.p;
      const content={
        bonuses:()=>`<h2>Current bonuses</h2><p>Includes attributes, active cards, stars and equipped gear.</p><div class="amods">${(SH.describeMods(p.mods)||'No modifiers yet').split(', ').map(m=>`<span>${E(m)}</span>`).join('')}</div>`,
        help:()=>`<h2>Reading the Galaxy</h2><p>Gold stars are yours. Turquoise rings mark available choices. Select a star to see its cost and linked neighbors. Use the family list to browse every star.</p><p>Drag to turn and tilt. Shift-drag or right-drag to move. Scroll to zoom. Click empty sky to clear the current selection. Double-click an available ordinary star to take it.</p>
        <p>Your family shares its first tier. Class branches open at levels 12, 24, 36 and 48. Only your main class unlocks tier V. Other families open at levels 5, 20, 35, 45 and 55.</p>
        <p>Spend three points on an orb to enter a single earlier tier in another family. You cannot chain orbs from borrowed stars.</p>
        <p>Heritage uses a separate point pool. At level 35 choose one of two Legacy paths. Its final star opens at 45.</p>`,
        respec:()=>{
          const gold=Math.floor((Net.you?.inv||[]).reduce((n,q)=>n+(q?.id==='gold_coin'?10*q.n:q?.id==='silver_coin'?q.n:0),0)/10);
          const fee=SH.GALAXY.respecCost(p);
          const error=!this.st.spent&&!this.st.heritageSpent?'No points to refund.':gold<fee?'You need '+(fee-gold)+' more gold in your bag.':'';
          return `<h2>Reset your stars?</h2><p>Spend ${fee} gold to refund class and heritage points, including orbs and Legacy choices. You keep your home family and attributes. Reassign your skills afterward.</p>${error?'<p>'+error+'</p>':action('confirm','Confirm reset','aprimary')}${action('cancel','Keep current build','atext')}`;
        }
      };
      box.innerHTML=`<section>${action('cancel',icon('close',20),'aclose','aria-label="Dismiss"')}${content[id]()}</section>`;
      box.querySelector('button').focus();
    }
  });
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(e.target===$a('.amodal'))return A.pop(null);
    if(!btn||btn.disabled)return;
    const {act,id,slot}=btn.dataset,s=A.sel;
    const star=(id,extra={})=>send({t:'lvl',op:'star',id,...extra});
    switch(act){
      case 'close':return A.show(null);
      case 'stats':case 'galaxy':case 'heritage':return A.show(act);
      case 'all':return A.show('galaxy');
      case 'bonuses':case 'respec':case 'help':return A.pop(act);
      case 'cancel':return A.pop(null);
      case 'confirm':A.pop(null);return star('respec');
      case 'deck':A.show(null);return window.openDeck();
      case 'pack':A.show(null);return window.openPack();
      case 'spellbook':A.show(null);return window.openSpellbook();
      case 'attr':return send({t:'lvl',op:'attr',a:btn.dataset.key});
      case 'slot':return send({t:'lvl',op:'slot',i:+slot,skill:s.skill});
      case 'family':return A.branchView(id,null);
      case 'branch':return A.branchView(A.family,id);
      case 'star':return A.jump(A.byId[id]);
      case 'buy':if(s&&!A.block(s))star(s.id,s.kind==='orb'?{target:A.orb}:{});return;
      case 'dest':return A.branchView(SH.GALAXY.classes[id]?.cls||id,SH.GALAXY.classes[id]?id:'trunk',s.tier-1);
      case 'reclaim':return star('reclaim',{orb:s.id});
      case 'spin':
        A.paused=!A.paused;A.updateSpin();
        if(!A.paused){A.holdUntil=0;A.reduced=false;}
        return A.draw();
      case 'fit':
        A.camera=null;A.clearHover();A.holdUntil=0;
        if(A.page==='galaxy'){
          A.sel=A.family=A.branch=A.orb=null;A.query=$a('input').value='';
          A.browse();A.inspect();
        }
        return A.draw();
      case 'in':return A.zoom(1.6);
      case 'out':return A.zoom(1/1.6);
    }
  });
  root.addEventListener('change',e=>{
    const el=e.target;
    if(!el.matches('select'))return;
    if('slot' in el.dataset)send({t:'lvl',op:'slot',i:+el.dataset.slot,skill:el.value||null});
    if('orb' in el.dataset){A.orb=el.value;$a('[data-act="buy"]').disabled=!A.orb;}
    if('passive' in el.dataset&&el.value)send({t:'lvl',op:'star',id:'borrowPassive',target:el.value});
  });
  addEventListener('keydown',e=>{
    if(!A.page)return;
    e.stopImmediatePropagation();
    if(e.code==='Escape'){
      e.preventDefault();
      if(A.modal)return A.pop(null);
      if(A.query){A.query=$a('input').value='';A.browse();return;}
      return A.show(null);
    }
    if(A.modal||e.repeat||e.target.tagName==='INPUT')return;
    if(e.code==='KeyK'||e.code==='KeyJ'){
      const page=e.code==='KeyK'?'stats':'galaxy';
      A.show(A.page===page?null:page);
    }
    if(e.ctrlKey&&e.code==='KeyF'&&Galaxy.open){e.preventDefault();$a('input').focus();}
  },true);
  addEventListener('resize',()=>{if(Galaxy.open)A.schedule();});
  $('xpwrap').addEventListener('click',()=>{if(!G.uiFocus&&!Level.p?.moba)A.show('stats');});
  $('abilbar').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||G.uiFocus||Level.p?.moba)return;
    if(b.dataset.i==null)A.show('galaxy');
    else Abil.use(+b.dataset.i);
  });
  const overlays=new MutationObserver(()=>{
    if(A.page&&['disc','death','charsel'].some(id=>!$(id).classList.contains('hidden')))A.show(null);
  });
  for(const id of ['disc','death','charsel'])overlays.observe($(id),{attributes:true,attributeFilter:['class']});
})();
