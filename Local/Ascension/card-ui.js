;(()=>{ 
  'use strict';
  // The server owns purchases and outcomes. Only animations and selection live here.
  const rules=SH.cardRules, catalog=SH.CARDS;
  const colors={common:'#d4dbdf',uncommon:'#7ee0ac',rare:'#80c4ff',epic:'#d29bff',legendary:'#ffcf6d'};
  const families={fighter:'Warrior',ranger:'Wilds',mage:'Arcane',rogue:'Shadow',paladin:'Oath',cleric:'Faith'};
  const skies={fighter:['#873b2e','#e88650'],ranger:['#18534f','#7cd69c'],mage:['#253a7e','#78b6ec'],rogue:['#4a296e','#be82b6'],paladin:['#846139','#f3cd79'],cleric:['#334f66','#afe8db']};
  const rank=c=>rules.rarities.indexOf(c.rarity);
  const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const svg=(w,h,content)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${content}</svg>`;
  const uri=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
  const star='M0-10L2-2L8 0L2 2L0 10L-2 2L-8 0L-2-2Z';
  const sun=(n,r,l)=>'<path stroke="currentColor" stroke-width=".75" d="'+many(n,i=>{
    const a=i*2*Math.PI/n,x=Math.sin(a),y=Math.cos(a),t=r+l*(i%4?i%2?.43:.78:1);
    return 'M'+(r*x).toFixed(1)+' '+(r*y).toFixed(1)+'L'+(t*x).toFixed(1)+' '+(t*y).toFixed(1);
  })+'"/>';
  const lock=svg(18,18,'<g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 8V6a4 4 0 0 1 8 0v2M3 8H15V16H3ZM9 11v3"/></g>');
  // Heraldry drawn on a common 64-unit grid.
  const sigils=[
    [/ironhide|shield|ward|aegis|bastion|sanctuary|bulwark/, 'M0-27Q10-20 23-20V-5Q23 15 0 28Q-23 15-23-5V-20Q-10-20 0-27ZM0-20V20Q16 8 16-6V-14Z'],
    [/blood|berserk|bleeder|hardtokill|martyr/, 'M0-28C7-12 21-4 21 8A21 21 0 0 1-21 8C-21-4-7-12 0-28ZM-9-3Q-23 16-2 20Q-14 13-9-3Z'],
    [/deadeye|steadyaim|hunter|vigil|focus/, 'M-29 0Q0-37 29 0Q0 37-29 0ZM-22 0Q0 27 22 0Q0-27-22 0ZM0-11A11 11 0 1 0 0 11A11 11 0 1 0 0-11ZM0-6L-3 0L0 6L3 0ZM-2-20L0-30L2-20ZM-2 20L0 30L2 20Z'],
    [/healgift|medic|mending|devotion|oath|prayer|blessing/, 'M-6-24H6V-6H24V6H6V24H-6V6H-24V-6H-6ZM0-14L2-2L14 0L2 2L0 14L-2 2L-14 0L-2-2Z'],
    [/frost|purity/, many(6,i=>{const a=i*Math.PI/3;return [[0,0],[-1,-6],[-8,-15],[-5,-17],[-2,-13],[-2,-23],[0,-28],[2,-23],[2,-13],[5,-17],[8,-15],[1,-6]].map(([x,y],j)=>(j?'L':'M')+Math.round(x*Math.cos(a)-y*Math.sin(a))+' '+Math.round(x*Math.sin(a)+y*Math.cos(a))).join('')+'Z'})],
    [/fleet|nimble|draw|swift|lightstep|evasion|marathon|slippery|frugal|quickstrikes|pilgrim/, 'M-24 24L-12 4Q-16-23 28-26L22-13L10-9L18-8L10 3L-1 5L5 7Q0 13-11 11L-20 25ZM-10 8L17-19L-4-4Z'],
    [/pyro|fire|zeal|smiter/, 'M-9 25Q-29 13-15-11L-10-1Q-1-9-5-29Q12-20 11-2L18-12Q32 14 9 25Q16 13 2 1Q5 13-4 16L-7 10Q-11 18-9 25Z'],
    [/fletcher|thrower|pouch|strongarms/, 'M-25 25L-21 11L-14 4L-15 11L9-13L4-15L26-26L15-4L13-9L-11 15L-4 14L-11 21Z'],
    [/storm|cast|forcemaster|powder/, 'M5-27H22L5-5H18L-14 29L-6 6H-20Z'],
    [/backstab|night|shadow|tumble/, 'M9-24A25 25 0 1 0 24 13A21 21 0 0 1 9-24ZM14-16L17-8L24-6L17-4L14 4L12-4L4-6L12-8Z'],
    [/poisoner|fasting|temperance|deepwell/, 'M-11-25H11V-20H7V-9A19 19 0 1 1-7-9V-20H-11ZM-3-20V-6Q-12-4-14 4Q-4-4 2 2T14 4Q12-4 3-6V-20ZM-11 11Q-8 18 0 19L-5 15L-8 10Z'],
    [/champion|king|veteran|judgement|pickpocket|crusader/, 'M-27-15L-11-4L0-23L11-4L27-15L19 12H-19ZM-18 15H18V20H-18ZM0-7L5 1L0 8L-5 1Z'],
    [/scholar|shepherd|survivor|breath/, 'M0-14Q-13-24-26-19V16Q-12 12 0 21Q12 12 26 16V-19Q13-24 0-14ZM3-10V13Q13 8 22 10V-15Q14-17 3-10ZM-2 14V-10Q-15-17-22-15V10Q-14 8-2 14Z'],
    [/halo|grace|ley|battlemage|steadfast|surefoot/, 'M0-30L7-8L23-19L12-3L28 0L12 4L23 19L7 8L0 30L-7 8L-23 19L-12 4L-28 0L-12-3L-23-19L-7-8ZM0-14L-6 0L0 14L6 0Z'],
    [/.*/, 'M0-30L7-19L5 7L17 3L16 11L4 12L3 23L6 24L0 30L-6 24L-3 23L-4 12L-16 11L-17 3L-5 7L-7-19ZM0-20V7H2L4-16Z']
  ];
  const glyph=id=>`<path fill="currentColor" fill-rule="evenodd" d="${sigils.find(([rx])=>rx.test(id))[1]}"/>`;
  const starfield=(count,w,h,seed)=>{
    let n=seed; const rnd=()=>((n=(n*1664525+1013904223)>>>0)/4294967296);
    return many(count,i=>`<circle cx="${Math.floor(rnd()*w)}" cy="${Math.floor(rnd()*h)}" r="${i%11?.7:1.5}" opacity="${(.3+rnd()*.7).toFixed(2)}"/>`);
  };
  const landscapes={};
  function plate(id) {
    if (landscapes[id]) return landscapes[id];
    const c=catalog[id], [sky,light]=skies[c.deck]||skies.mage;
    const seed=Array.from(id).reduce((n,a)=>31*n+a.charCodeAt(),1)>>>0;
    const trees=many(33,i=>{
      const x=i*7,h=(4+(seed+i*29)%25)*(.5+Math.abs(16-i)/9);
      return `<path transform="translate(${x} ${144-Math.abs(16-i)*.8}) scale(${(h/30).toFixed(2)})" d="M0-30L-4-19H-2L-7-10H-4L-9-1H-1V10H1V-1H9L4-10H7L2-19H4Z"/>`;
    });
    return landscapes[id]=uri(svg(224,160,`
      <defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#091527"/><stop offset=".45" stop-color="${sky}"/><stop offset=".83" stop-color="${light}"/></linearGradient>
        <radialGradient id="e"><stop offset=".4" stop-color="${light}" stop-opacity=".5"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs>
      <rect width="224" height="160" fill="url(#a)"/><g fill="#ffedce">${starfield(64,224,100,seed)}</g>
      <circle cx="112" cy="65" r="82" fill="url(#e)"/>
      <g transform="translate(112 64)" color="#ffe6a2"><g opacity=".8">${sun(64,42,30)}</g>
        <circle fill="${light}" r="40"/><circle fill="#0d1729" r="36"/>
        <circle fill="none" stroke="currentColor" r="33" stroke-width=".8"/><g color="#ffebbb">${glyph(id)}</g></g>
      <g ${seed%2?'transform="translate(224) scale(-1 1)"':''}>
        <path fill="${sky}" opacity=".72" d="M0 74L24 93L49 81L72 102L79 97L108 119L125 101L138 107L179 82L191 86L224 55V160H0Z"/>
        <path fill="#172032" opacity=".8" d="M0 53L20 81L31 85L52 105L64 107L104 133L145 112L159 114L186 96L192 100L224 87V160H0Z"/>
        <path fill="${light}" opacity=".7" d="M0 53L20 81L31 85L52 105L28 89L34 100L15 81L19 91ZM177 101L186 96L192 100L184 99L179 104Z"/>
        <path fill="#0c1a28" d="M0 104L31 117L63 122L99 144L131 138L147 130L180 126L224 104V160H0Z"/>
        <g fill="#08121e">${trees}<path d="M0 129L112 141L224 128V160H0Z"/></g></g>`));
  }
  const compass=svg(200,200,`<g transform="translate(100 100)" color="#d9ba80" stroke="currentColor" fill="none">
    <circle r="92" stroke-dasharray="1 4"/><circle r="88"/><circle r="79" stroke-width=".5"/>
    ${sun(72,43,35)}${many(8,i=>'<path d="M0-88L16-23L0-35L-16-23Z" transform="rotate('+(45*i)+')" fill="#102439"/>')}
    <circle r="38" fill="#102439"/><circle r="32"/><path d="M-27 0Q0-32 27 0Q0 32-27 0Z"/>
    <path d="${star}" transform="scale(1.6)" fill="#9fe7de" stroke="none"/></g>`);
  const crest=uri(svg(124,124,`${many(3,i=>`<g transform="rotate(${(i-1)*16} 62 100)"><rect x="30" y="13" width="64" height="95" rx="5" stroke="#f3da9f" fill="#102439" stroke-width="3"/><rect x="35" y="18" width="54" height="85" stroke="#bf9d61" fill="none"/></g>`)}<g transform="translate(62 61) rotate(16)" fill="#f5de9d"><path d="${star}" transform="scale(2.6)"/></g>`));
  // Distinct silhouettes for a sealed packet, the loose stack and the deck.
  ICONS.card_pack=uri(svg(112,112,`<g transform="rotate(-8 56 56)">
    <path d="M23 8H89V104H23Z" fill="#69452c" stroke="#efc37d" stroke-width="3"/>
    <path d="M26 18H86V94H26Z" fill="#11243a" stroke="#efc37d" stroke-width="2"/>
    <path d="M26 18L56 72L86 18Z" fill="#396076" stroke="#ffd88d" stroke-width="3"/>
    <circle cx="56" cy="62" r="18" fill="#9f3f31" stroke="#f7cb81" stroke-width="3"/>
    <path d="${star}" fill="#ffe3a7" transform="translate(56 62) scale(1.3)"/>
  </g>`));
  ICONS.card_stack=uri(svg(120,120,`<g stroke-linejoin="round">
    ${['#d09efa','#8acaff','#82e6d4'].map((color,i)=>`<g transform="translate(55 96) rotate(${(i-1)*24})">
      <rect x="-25" y="-84" width="50" height="80" rx="4" fill="${['#483962','#203f67','#10343e'][i]}" stroke="${color}" stroke-width="4"/>
      <path d="M-17-76H17V-12H-17Z" stroke="${color}" stroke-width="1.6" fill="none"/>
      <path d="${star}" fill="#fff1bd" transform="translate(0 -45) scale(1.7 2.15)"/>
    </g>`).join('')}</g>`));
  // The client has its own item registry for tooltips, hotbar and trade.
  for (const [id,def] of Object.entries(SH.ITEMS)) {
    if (id==='card_stack'||id==='card_pack'||def.card) defItem(id,{...def,slot:null});
  }
  for (const [id,c] of Object.entries(catalog)) {
    const tint=colors[c.rarity];
    ICONS['card_'+id]=uri(svg(112,112,`<g transform="translate(56 56) rotate(-10)" color="${tint}">
      <rect x="-33" y="-48" width="66" height="96" rx="4" fill="#102439" stroke="currentColor" stroke-width="3"/>
      <path d="M-27-42H27V42H-27Z" stroke="currentColor" fill="none"/>
      <g transform="translate(0 -5) scale(.8)">${glyph(id)}</g><text fill="currentColor" x="0" y="37" text-anchor="middle" font-size="20" font-weight="bold">${c.cost}</text></g>`));
  }
  rules.bindShop?.(Shop,send,icon);


  const prog=()=>Level.p||{lvl:1,cards:[]};
  const sealed=()=>Net.you?.inv
    ? (prog().packReserve||0)+Net.you.inv.reduce((n,it)=>n+(it?.id==='card_pack'?it.n||1:0),0)
    : prog().packs||0;
  function inventory(){
    const bag=new Map();
    for(const it of Net.you?.inv||[]) {
      if(!it)continue;
      for(const q of it.id==='card_stack'?it.inv||[]:[it]){
        const id=q&&SH.ITEMS[q.id]?.card;
        if(id&&catalog[id])bag.set(id,(bag.get(id)||0)+(q.n||1));
      }
    }
    return bag;
  }
  function face(id) {
    const c=catalog[id], r=rank(c);
    return `<span class="sd-face sd-${c.rarity}" style="--hue:${colors[c.rarity]}">
      <img class="sd-art" draggable="false" alt="" src="${plate(id)}">
      <span class="sd-cost" title="Deck points"><b>${c.cost}</b></span>
      <span class="sd-rank">${esc(c.rarity)}</span>
      <strong>${esc(c.name)}</strong>
      <span class="sd-bonus" ${c.desc.length>65?'style="font-size:5.3cqw"':''}>${esc(c.desc)}</span>
      <span class="sd-house">${families[c.deck]||'Sunder'}</span>
      <span class="sd-corners">${many(4,()=>'<i></i>')}</span>
      ${r>1?'<span class="sd-foil"></span>':''}
    </span>`;
  }
  const back=`<span class="sd-back"><span>✦</span>${compass}<span>✦</span></span>`;
  const coronet=`<span class="sd-coronet">${svg(120,32,`
    <g stroke="#f6cf79" fill="#725021">
      <path d="M37 26L30 9L46 17L60 2L74 17L90 9L83 26Z"/>
      <path d="M15 29H105M42 25L36 16L48 21L60 9L72 21L84 16L78 25Z" fill="#fed885"/>
      <path d="M60 12L65 19L60 25L55 19Z" fill="#774a25"/>
      <path d="M4 20L28 23M116 20L92 23M17 12L25 17M103 12L95 17" fill="none"/>
      <circle cx="30" cy="8" r="2"/><circle cx="90" cy="8" r="2"/><circle cx="60" cy="2" r="1.8"/>
    </g>`)}</span>`;
  const modal=document.createElement('dialog');
  modal.id='sd-modal';
  modal.setAttribute('aria-label','Sunder card deck');
  modal.style.setProperty('--sd-stars',`url("${uri(svg(700,500,`<g fill="#eec898">${starfield(138,700,500,71)}</g>`))}")`);
  document.body.append(modal);
  const deckSlot=document.createElement('button'), packSlot=document.createElement('button');
  deckSlot.id='sd-slot';
  deckSlot.title='Open your active deck. Only active cards are safe on death.';
  packSlot.id='sd-packs';
  packSlot.title='Open your card packs';
  $('invSort').before(deckSlot,packSlot);
  const toast=document.createElement('button');
  toast.id='sd-reward'; toast.hidden=true;
  document.body.append(toast);
  let mode='', selection='', fromBag=false, swapping=false, dropping=false, sort='rarity', message='', stamp='', claimToken=null, torn=0, packet=null, timer, rewardTimer, pending=null, previouslyFocused=false;
  const get=sel=>modal.querySelector(sel);
  const hasPack=()=>prog().pack||sealed();
  const packLabel=()=>prog().pack?'Resume pack':`Open pack · ${sealed()}`;
  function slots(){
    const p=prog(), spent=rules.spent(p.cards), cap=rules.budget(p.lvl);
    const key=[spent,cap,!!p.pack,sealed()].join();
    if(deckSlot.dataset.cache===key)return;
    deckSlot.dataset.cache=key;
    deckSlot.innerHTML=`<img alt="" src="${crest}"><span>Deck <b>${spent} / ${cap}</b></span>`;
    packSlot.hidden=!hasPack();
    packSlot.textContent=packLabel();
    if(!hasPack())toast.hidden=true;
  }
  function show(type){
    if(!modal.open){
      previouslyFocused=G.uiFocus;
      Input.keys={}; Input.pressed={}; Input.lDown=Input.lPress=Input.rDown=Input.rPress=false;
      G.uiFocus=true;
      modal.showModal();
    }
    clearTimeout(timer);
    toast.hidden=true;
    mode=type; stamp=''; message=''; swapping=dropping=false; packet=null; claimToken=null; pending=null;
    modal.dataset.view=type;
  }
  function close(){
    if(!modal.open)return;
    clearTimeout(timer);
    // Closing during the final celebration must not cancel collection.
    const finishing=timer&&mode==='pack'&&packet&&prog().pack?.token===claimToken
      &&packet.up.length===packet.ids.length&&!message;
    modal.close();
    modal.replaceChildren();
    mode=''; packet=null; claimToken=null; pending=null;
    G.uiFocus=previouslyFocused;
    if(finishing)request('packClaim',{token:prog().pack.token});
  }
  const closeButton='<button class="sd-close" data-act="close" aria-label="Close" title="Close (Esc)">×</button>';
  function request(op,args={}){
    message='';
    if(mode==='deck'&&(op.startsWith('deck')||op==='cardDrop')){
      // The host sends inventory before progression. Avoid briefly showing
      // stale deck contents beside the new bag while those two messages arrive.
      pending={id:args.id,fromBag:op==='deckRemove'||op==='cardDrop',drop:op==='cardDrop'};
      clearTimeout(timer);
      timer=setTimeout(()=>{pending=null;drawDeck();},3500);
    }
    send({t:'lvl',op,...args});
  }
  function openDeck(preselect,loose=false){
    show('deck');
    selection=rules.valid(preselect)?preselect:'';
    fromBag=loose||!!selection;
    drawDeck();
  }
  function drawDeck(){
    const p=prog(), deck=p.cards||[], bag=inventory(), cap=rules.budget(p.lvl), spent=rules.spent(deck);
    const current=JSON.stringify([deck,Array.from(bag),p.lvl,packLabel(),selection,fromBag,swapping,dropping,message,sort]);
    if(current===stamp)return;
    stamp=current;
    const available=Array.from(bag.keys()).sort((a,b)=>{
      const x=catalog[a],y=catalog[b];
      return (sort==='cost'?x.cost-y.cost:sort==='rarity'?rank(y)-rank(x):0)||x.name.localeCompare(y.name);
    });
    if(!selection || !(fromBag?bag.has(selection):deck.includes(selection))){
      fromBag=!!available.length&&(fromBag||!deck.length);
      selection=(fromBag?available[0]:deck[0])||'';
      swapping=dropping=false;
    }
    const currentCard=catalog[selection], duplicate=fromBag&&deck.includes(selection);
    const delta=currentCard?spent+currentCard.cost-cap:0;
    const isValidTarget=(id,inBag)=>{
      const incoming=inBag?id:selection, outgoing=inBag?selection:id;
      return inBag!==fromBag&&!deck.includes(incoming)&&spent-catalog[outgoing].cost+catalog[incoming].cost<=cap;
    };
    const entries=(ids,inBag)=>ids.map(id=>{
      const c=catalog[id], checked=selection===id&&inBag===fromBag;
      const target=swapping&&isValidTarget(id,inBag), stack=inBag?bag.get(id):0;
      return `<button class="sd-entry ${target?'sd-target':''}" data-card="${id}" data-bag="${+inBag}" aria-pressed="${checked}" title="${esc(c.desc)}" style="--hue:${colors[c.rarity]}" ${swapping&&!target?'disabled':''}>
        <img src="${plate(id)}" alt=""><span><strong>${esc(c.name)}</strong>
        <small>${esc(c.rarity)}${stack>1?' · ×'+stack:''}</small></span>
        <b title="Deck points">${c.cost}</b></button>`;
    }).join('');
    const emptyText=deck.length?'Find more cards in level-up packs or trade with other players.':'Earn a five-card pack every time you level up.';
    const replacement=!!currentCard&&(fromBag?deck:available).some(id=>isValidTarget(id,!fromBag));
    const prevDeck=get('.sd-active')?.scrollTop||0,prevBag=get('.sd-stock')?.scrollTop||0;
    const advice=dropping?`Drop one copy of ${currentCard.name} on the ground?`
      : swapping?`Select a highlighted card ${fromBag?'in your deck':'in your stack'} to swap.`
      : duplicate?'One copy is already active.'
      : fromBag&&delta>0?`You need ${delta} more deck point${delta===1?'':'s'}.`
      : fromBag?'Add this card to activate its effect.':'Removing this card returns it to your loose stack.';
    modal.innerHTML=`
      <div class="sd-table">
        <header><img src="${crest}" alt=""><div><div class="sd-kicker">Level ${p.lvl}</div><h2>Card Deck</h2></div>
          <div class="sd-points"><div><span class="sd-kicker">Deck points</span><span><b>${spent}</b> / ${cap}</span></div>
            <div class="sd-gauge">${many(cap,i=>`<i class="${i<spent?'used':''}"></i>`)}</div>
          </div>
          ${hasPack()?`<button data-act="pack" class="sd-gold">${packLabel()}</button>`:''}
          ${closeButton}
        </header>
        <div class="sd-center">
          <div class="sd-lists">
            <section>
              <div class="sd-caption"><h3>Active deck <small>${deck.length}</small></h3><span>${lock} Safe on death</span></div>
              <div class="sd-scroll sd-active">${entries(deck,false)||'<div class="sd-blank">Add a loose card to activate its bonus.</div>'}</div>
            </section>
            <section>
              <div class="sd-caption"><h3>Loose cards <small>${Array.from(bag.values()).reduce((a,b)=>a+b,0)}</small></h3><button data-act="sort" title="Change sort order">Sort by ${sort} ↓</button></div>
              <div class="sd-scroll sd-stock">${entries(available,true)||`<div class="sd-blank">${emptyText}</div>`}</div>
            </section>
          </div>
          <aside>
            <div class="sd-preview">${currentCard?face(selection):back}</div>
            <div class="sd-advice" role="status">${message?`<span class="sd-error">${esc(message)}</span>`:currentCard?esc(advice):'Your first card awaits.'}</div>
            <div class="sd-actions">
            ${dropping?'<button data-act="confirmDrop">Drop one</button><button data-act="cancel" class="sd-gold">Keep</button>':swapping?'<button data-act="cancel">Cancel swap</button>':currentCard?`
              <button data-act="move" class="sd-gold" ${duplicate||(fromBag&&delta>0)?'disabled':''}>${fromBag?'Add to deck':'Remove'}</button>
              <button data-act="swap" ${replacement?'':'disabled'}>Swap</button>
              ${fromBag?'<button data-act="drop" title="Drop one loose copy">Drop</button>':''}`:''}
            </div>
          </aside>
        </div>
        <footer>Loose cards share one inventory slot. Trade them with players or bank and sell them at a merchant.${fromBag&&currentCard?' <b>'+currentCard.price+' silver each</b>':''}</footer>
      </div>`;
    get('.sd-active').scrollTop=prevDeck;
    get('.sd-stock').scrollTop=prevBag;
  }
  function choose(id,isBag){
    dropping=false;
    if(swapping){
      const incoming=isBag?id:selection, outgoing=isBag?selection:id;
      selection=incoming; fromBag=false; swapping=false;
      request('deckSwap',{id:incoming,out:outgoing});
    } else {
      selection=id; fromBag=isBag; message=''; drawDeck();
    }
  }
  function move(){
    const id=selection,op=fromBag?'deckAdd':'deckRemove';
    fromBag=!fromBag;
    request(op,{id});
  }


  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function burst(el,n,spread) {
    if(reduced())return;
    for(let i=0;i<n;i++){
      const a=2*Math.PI*(i+Math.random())/n;
      const spark=document.createElement('i');
      spark.className='sd-spark';
      spark.style.setProperty('--dx',Math.sin(a)*spread*(.3+Math.random())+'px');
      spark.style.setProperty('--dy',Math.cos(a)*spread*(.5+Math.random())+'px');
      spark.style.animationDelay=(Math.random()*.25)+'s';
      spark.onanimationend=()=>spark.remove();
      el.append(spark);
    }
  }
  function reveal(el,id) {
    const c=catalog[id], tier=rank(c);
    el.style.setProperty('--hue',colors[c.rarity]);
    el.querySelector('.sd-turn').insertAdjacentHTML('beforeend',face(id));
    el.disabled=true;
    el.setAttribute('aria-label',`${c.name}, ${c.rarity}, ${c.cost} deck points. ${c.desc}`);
    void el.offsetWidth;
    el.classList.add('sd-up');
    // Drop the two composited backfaces once the turn has landed. A static
    // face stays readable on slower GPUs even with the world rendering below.
    const settle=()=>{if(el.isConnected)el.classList.add('sd-settled')};
    el.querySelector('.sd-turn').addEventListener('transitionend',settle,{once:true});
    setTimeout(settle,reduced()?0:750);
    SFX.noise({f:1350,f2:4200,dur:.14,v:.12});
    setTimeout(()=>{
      if (!el.isConnected) return;
      const notes=[392,493.88,587.33,784,987.77,1174.66,1568];
      notes.slice(0,[1,2,3,5,7][tier]).forEach((f,i)=>setTimeout(()=>{
        if (el.isConnected) SFX.tone({f,dur:.46+tier*.14,v:.085,type:'sine'});
      },i*80));
      if(tier>=2) {
        el.classList.add('sd-bright');
        if(tier===4)el.insertAdjacentHTML('beforeend',coronet);
        if(tier>=3){
          el.insertAdjacentHTML('beforeend',`<span class="sd-corona">${svg(400,400,`<g transform="translate(200 200)">${sun(tier===4?96:52,72,122)}</g>`)}</span>`);
          SFX.tone({f:98,f2:196,dur:1.2,v:.105,type:'triangle'});
        }
      }
      burst(el,[3,9,21,36,64][tier],90+32*tier);
    },reduced()?10:240);
  }
  const packWrap=`<span class="sd-seal"><span>Sunder</span>${compass}<small>V &nbsp; ◆ &nbsp; CARDS</small></span>`;
  function openPack(){
    if(!hasPack())return openDeck();
    show('pack');
    torn=0;
    modal.innerHTML=`<div class="sd-ceremony">
      ${closeButton}<div class="sd-kicker">Level ${prog().lvl} &nbsp; ◆ &nbsp; Card pack</div>
      <h2>Break the seal</h2>
      <div class="sd-stage"><button class="sd-wrapper" aria-label="Rip open pack" data-act="rip">
        <span class="sd-body">${packWrap}</span><span class="sd-lid">${packWrap}</span>
      </button></div>
      <div class="sd-captionline" role="status">Five cards, with at least one rare or better. Take the top corner and drag across to tear it open.</div>
      <div class="sd-actions"><button data-act="rip" class="sd-gold">Rip open</button></div>
      </div>`;
    grip(get('.sd-wrapper'));
    if(prog().pack)deal(prog().pack);
  }
  // Take the strip above the tear line by either corner and drag it across: it peels as far as you have pulled,
  // crackling as it goes, and comes away once most of it is free. Let go early and it lies back down.
  function grip(w){
    const lid=w.querySelector('.sd-lid'); let from=0,x0=0,p=0,last=0,moved=false;
    const set=v=>{p=v;lid.style.transformOrigin=(from>0?'0%':'100%')+' 13%';lid.style.transform=v?`rotate(${-from*v*38}deg) translateY(${-v*9}%)`:'';};
    w.addEventListener('pointerdown',e=>{
      if(torn||e.button)return; const r=w.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
      if(v>.3||(u>.4&&u<.6))return;
      from=u<.5?-1:1;x0=e.clientX;moved=false;lid.style.transition='none';w.setPointerCapture(e.pointerId);w.classList.add('sd-grip');
    });
    w.addEventListener('pointermove',e=>{
      if(!from||torn)return; const r=w.getBoundingClientRect(),v=Math.max(0,Math.min(1,(x0-e.clientX)*from/(r.width*.72)));
      if(Math.abs(e.clientX-x0)>4)moved=true;
      if(v>last+.07){last=v;SFX.noise({dur:.07,f:1500+v*2600,v:.1+v*.08});}
      if(v<last-.07)last=v;
      set(v); if(v>=1){lid.style.setProperty('--sd-from',lid.style.transform);lid.style.setProperty('--sd-dir',from);w.classList.add('sd-pulled');from=0;w.classList.remove('sd-grip');rip();}
    });
    const drop=()=>{if(!from)return;from=0;last=0;w.classList.remove('sd-grip');if(!torn){lid.style.transition='transform .25s';set(0);}};
    w.addEventListener('pointerup',drop);w.addEventListener('pointercancel',drop);
    w.addEventListener('click',e=>{if(moved){moved=false;e.stopPropagation();e.preventDefault();}},true);
  }
  function rip(){
    if(torn)return;
    torn=performance.now()||1;
    get('.sd-wrapper').classList.add('sd-torn');
    get('.sd-actions button').disabled=true;
    SFX.noise({f:3200,f2:790,dur:.52,v:.21});
    for(let i=0;i<7;i++)setTimeout(()=>SFX.noise({dur:.11,f:1700+i*380,v:.14}),32*i);
    burst(get('.sd-wrapper'),40,215);
    request('packOpen');
    timer=setTimeout(()=>{if(prog().pack)deal(prog().pack); else if(mode==='pack'){openPack();get('.sd-captionline').textContent='The pack is still sealed. Try again.';}},4500);
  }
  function deal(pack){
    if(!pack||mode!=='pack')return;
    clearTimeout(timer);
    if(torn&&!reduced()&&performance.now()-torn<550){
      timer=setTimeout(()=>deal(prog().pack),565-(performance.now()-torn));
      return;
    }
    packet=pack;
    get('.sd-stage').innerHTML=`<div class="sd-fan">${pack.ids.map((id,i)=>{
      const known=pack.up.includes(i),c=catalog[id];
      return `<button class="sd-flip ${known?'sd-up sd-settled':''}" ${known?'disabled':''} data-turn="${i}" aria-label="${known?esc(c.name):'Reveal card '+(i+1)}" style="--index:${i};--off:${(2-i)*110}%;--hue:${known?colors[c.rarity]:'#dec086'}">
        <span class="sd-turn">${back}${known?face(id):''}</span>${known&&rank(c)===4?coronet:''}
      </button>`;
    }).join('')}</div>`;
    if(torn) for(let i=0;i<pack.ids.length;i++)setTimeout(()=>{if(mode==='pack')SFX.noise({f:1900,f2:450,dur:.22,v:.08});},i*87);
    updatePack(pack);
  }
  function updatePack(pack){
    if(!packet)return;
    if(pack){
      for(const i of pack.up){
        const el=get(`[data-turn="${i}"]`);
        if(el&&!el.classList.contains('sd-up'))reveal(el,pack.ids[i]);
      }
      packet=pack;
    }
    const left=packet.ids.length-packet.up.length;
    const title=get('h2'), line=get('.sd-captionline'), actions=get('.sd-actions');
    if(!pack) {
      actions.dataset.sealed=String(sealed());
      title.textContent='Cards collected';
      line.textContent='All five cards joined your loose stack.';
      actions.innerHTML=`<button class="sd-gold" data-act="deck">Manage deck</button>${sealed()?`<button data-act="pack">${packLabel()}</button>`:''}<button data-act="close">Done</button>`;
      return;
    }
    title.textContent=left?'Reveal your cards':'Pack revealed';
    line.textContent=left?'Click each card to turn it over.':'Adding cards to your loose stack…';
    actions.innerHTML=`<div class="sd-track" aria-label="${packet.up.length} revealed">${many(packet.ids.length,i=>`<i class="${packet.up.includes(i)?'used':''}"></i>`)}</div>`;
    if(message){
      line.innerHTML=`<span class="sd-error">${esc(message)}</span>`;
      if(!left)actions.innerHTML='<button data-act="claim" class="sd-gold">Collect again</button><button data-act="close">Later</button>';
    }else if(!left&&claimToken!==pack.token){
      claimToken=pack.token;
      timer=setTimeout(()=>{timer=null;request('packClaim',{token:pack.token});},reduced()?80:870);
    }
  }
  function refreshDeck(){
    slots();
    if(!modal.open)return;
    if(Net.you?.dead){close();return;}
    if(mode==='deck'&&!pending)drawDeck();
    // Do not rebuild the Done button under the cursor every server tick.
    if(mode==='pack'&&packet&&!prog().pack&&get('.sd-actions')?.dataset.sealed!==String(sealed()))updatePack(null);
  }
  function receive(m,prev){
    slots();
    if(m.lvl>prev?.lvl && (m.packs||m.pack)){
      clearTimeout(rewardTimer);
      toast.innerHTML=`<img src="${crest}" alt=""><span>Level ${m.lvl}<b>${m.lvl-prev.lvl>1?(m.lvl-prev.lvl)+' new packs':'New card pack'}</b></span>`;
      toast.hidden=modal.open;
      rewardTimer=setTimeout(()=>toast.hidden=true,10500);
      SFX.tone({f:784,v:.05,dur:.8});
    }
    if(!modal.open)return;
    // A normal XP update must not dismiss the retry action for a full bag.
    message=m.cardError||(mode==='pack'&&m.pack&&m.pack.token===claimToken ? message:'');
    if(mode==='deck'){
      if(pending){
        clearTimeout(timer);
        selection=pending.id; fromBag=m.cardError&&!pending.drop?!pending.fromBag:pending.fromBag;
        pending=null;
      }
      if(prev&&String(prev.cards)!==String(m.cards))SFX.pickup();
      return drawDeck();
    }
    if(packet){
      if(!m.pack&&get('.sd-actions')?.dataset.sealed===String(sealed()))return;
      return updatePack(m.pack);
    }
    if(m.pack)return deal(m.pack);
    if(message){
      const reason=message;
      openPack();
      if(mode==='pack')get('.sd-captionline').textContent=reason;
    }
  }
  modal.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(!el||el.disabled)return;
    const {act,turn,card,bag}=el.dataset;
    if(turn!=null && packet)return request('packFlip',{token:packet.token,i:Number(turn)});
    if(pending&&act!=='close')return;
    if(card)return choose(card,bag==='1');
    switch(act){
      case 'pack': return openPack();
      case 'deck': return openDeck();
      case 'close': return close();
      case 'rip': return rip();
      case 'claim': return request('packClaim',{token:packet.token});
      case 'sort': sort=sort==='rarity'?'cost':sort==='cost'?'name':'rarity';return drawDeck();
      case 'swap': message=''; swapping=true; return drawDeck();
      case 'drop': if(fromBag){message='';dropping=true;drawDeck();}return;
      case 'confirmDrop':
        if(!dropping||!fromBag||!inventory().has(selection))return;
        dropping=false;request('cardDrop',{id:selection});drawDeck();return;
      case 'cancel': message=''; swapping=dropping=false; return drawDeck();
      case 'move': return move();
    }
  });
  modal.oncancel=e=>{e.preventDefault();close();};
  addEventListener('keydown',e=>{
    if(!modal.open)return;
    e.stopImmediatePropagation();
    if(e.code==='Escape'){e.preventDefault();if(swapping||dropping){swapping=dropping=false;drawDeck();}else close();}
    else if(mode==='pack'&&/^Digit[1-5]$/.test(e.code)&&!e.repeat)get(`[data-turn="${Number(e.code.slice(-1))-1}"]`)?.click();
  },true);
  modal.onwheel=e=>e.stopPropagation();
  deckSlot.onclick=()=>openDeck();
  packSlot.onclick=toast.onclick=openPack;
  const oldHotbar=Hotbar.use;
  Hotbar.use=function(i){
    const key=this.slots[i];
    if(!key?.startsWith('card_'))return oldHotbar.apply(this,arguments);
    if(!Net.you||Net.you.dead)return;
    if(key==='card_pack')return openPack();
    return openDeck(SH.ITEMS[key]?.card,true);
  };
  let movedStack=false;
  const grid=$('grid');
  grid.addEventListener('pointerdown',()=>{movedStack=false});
  function openStack(e){
    const cell=e.target.closest('.sd-card-stack');
    if(!cell||Net.you?.inv[cell.dataset.idx]?.id!=='card_stack'||Net.you.dead||modal.open)return;
    if(e.type==='click'&&e.detail&&movedStack)return;
    e.preventDefault();e.stopPropagation();openDeck(null,true);
  }
  grid.addEventListener('click',openStack);
  grid.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')openStack(e)});
  $('invPanel').addEventListener('dblclick',e=>{
    const cell=e.target.closest('.cell'),it=cell&&Net.you?.inv[cell.dataset.idx];
    if(!it||!it.id.startsWith('card_'))return;
    e.stopImmediatePropagation();
    if(it.id==='card_pack')openPack();else openDeck(SH.ITEMS[it.id]?.card,true);
  },true);
  const oldDrop=UI.handleDrop,oldRefresh=UI.refresh,oldProg=Level.onProg,oldTip=UI.tip;
  UI.handleDrop=function(dr,el){
    if(dr.id==='card_stack'){
      movedStack=true;
      if(el?.closest('#sd-slot'))return openDeck(null,true);
      // Only a chosen copy may be dropped. Never discard a whole collection.
      if(!el?.closest('#invPanel,#hotbar'))return feed('Open Loose Cards and choose a copy to drop.','info');
    }
    const id=SH.ITEMS[dr.id]?.card;
    if(el?.closest('#sd-slot')&&id)return request('deckAdd',{id});
    return oldDrop.apply(this,arguments);
  };
  UI.tip=function(id,inst){
    if(!id)this.hoverKey=null;
    if(id==='card_stack'){
      const bag=inventory(),total=Array.from(bag.values()).reduce((a,b)=>a+b,0);
      $('tip').innerHTML=`<div class="n">Loose Cards</div><div class="c">${total} card${total===1?'':'s'} · ${bag.size} distinct</div>
        <div class="s">Click to browse cards and change your deck.</div>
        <div style="margin-top:6px;color:#dec086">Only active cards are safe on death.</div>`;
      return;
    }
    oldTip.apply(this,arguments);
    if(!id?.startsWith('card_'))return;
    $('tip').insertAdjacentHTML('beforeend',`<div style="color:#dec086">Double-click to ${id==='card_pack'?'open this pack':'manage this card in your deck'}.</div>`);
  };
  UI.refresh=function(){
    const r=oldRefresh.apply(this,arguments);
    if(this.hoverKey?.startsWith('card_stack#')){
      const s=Net.you?.inv[this.hoverKey.split('#')[1]];
      this.tip(s?.id,s);
      if(s?.id!=='card_stack')this.hoverKey=null;
    }
    refreshDeck();return r;
  };
  Level.onProg=function(m){const prev=this.p;const r=oldProg.apply(this,arguments);receive(m,prev);return r;};
  window.openDeck=openDeck;
  window.openPack=openPack;
  slots();

})();
