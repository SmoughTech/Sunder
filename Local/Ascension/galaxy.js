'use strict';

// The layout is deterministic. Saves contain stable node ids, never screen coordinates.
// The same predicates run in the renderer for previews and on the host for purchases.
function installGalaxy(S) {
  if (S.GALAXY && S.GALAXY.ensure) return S;
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const arms = ['fighter','ranger','rogue','mage','paladin','cleric'];
  const col = {fighter:'#ed936f',ranger:'#95d6a1',rogue:'#c199ea',mage:'#85bffa',paladin:'#f3ce74',cleric:'#9bdde5'};
  const families = {}, classes = Object.create(null), races = Object.create(null), stars = Object.create(null);
  const levels = [0,1,12,24,36,48];
  S.CLASS_ABIL.cleric = 'sanctuary';
  S.ABIL.miracle.name = 'Radiant Grace';
  const fmt = mods => Object.entries(mods).map(([key,n])=>{
    const [phrase,unit] = S.MOD_TEXT[key] || [key,''];
    return (n>0?'+':'') + +(n * (unit==='%' ? 100 : 1)).toFixed(2) + unit + ' ' + phrase;
  }).join(', ');
  const add = (id,cfg) => {
    if(stars[id]) throw Error('Duplicate galaxy star '+id);
    const st = stars[id] = {id,kind:'minor',tier:1,cost:1,cls:null,branch:null,links:[],requires:[],...cfg};
    if(!st.lvl) st.lvl=levels[st.tier];
    if(!st.desc) st.desc = st.attrs ? Object.entries(st.attrs).map(([k,n])=>'+'+n+' '+S.ATTRS[k].name).join(', ') : fmt(st.mods || {});
    if(!st.name) st.name=st.desc;
    return st;
  };
  function edge(from,to){
    stars[from].links.push(to); stars[to].links.push(from); stars[to].requires.push(from);
  }
  const ability = skill => ({kind:'skill',name:S.ABIL[skill].name,desc:S.ABIL[skill].desc,skill});
  const buff = (dur,mods,allies=0,cd=30) => ({fx:'buff',dur,mods,allies,cd,desc:(allies?'You and allies within '+allies+' m gain ':'Gain ')+fmt(mods)+' for '+dur+' s.'});
  const strike = (n,dmg,extra={}) => ({fx:'strike',cd:14,n,dmg,gap:.14,...extra});
  const blast = (r,dmg,extra={}) => ({fx:'nova',cd:21,r,dmg,...extra});
  const zone = (r,dmg,extra={}) => ({fx:'ring',cd:18,r,t:.75,dmg,...extra});
  const att = (k) => ({kind:'attribute',attrs:{[k]:1},name:S.ATTRS[k].name});
  const minor = {dmg:1,melee:2,ranged:2,magic:2,hp:3,block:2,kdres:3,knock:4,sta:4,atk:1,draw:3,reload:3,far:3,beast:4,comp:4,gun:3,keep:3,
    speed:1,sprint:3,exec:4,evade:1,flag:3,price:2,party:3,rage:4,bleed:4,mana:4,cost:1,cdr:1,heal:4,res:1,shield:1,band:4,hunger:3,
    fire:4,frost:4,storm:4,force:4,leech:1,xp:2,hold:4,jump:3};
  const mod = (k,n=1)=>({[k]: +(minor[k]*n/(k==='hp'?1:100)).toFixed(3)});
  const family=(id,name,attr,pool,skills)=>{
    families[id]={id,cls:id,name,attr,pool:pool.split(' '),skills:skills.split(' '),classes:[],col:col[id]};
  };
  family('fighter','Warrior','str','melee hp sta knock block kdres bleed atk','dual_strike shield_bash war_cry whirlwind iron_skin cleave earthshaker last_stand');
  family('ranger','Wilds','dex','ranged draw sta far sprint reload beast hold','volley snare_trap piercing_shot evasive_leap hunters_focus camouflage rain_of_arrows call_of_the_wild');
  family('rogue','Shadow','dex','atk exec melee speed sprint price flag keep','flurry shadowstep poison_blade smoke_bomb fan_of_knives backflip assassinate blade_dance');
  family('mage','Arcane','int','magic mana fire frost storm force cost cdr','fireball frost_nova chain_lightning arcane_missiles mana_shield flame_wave meteor');
  family('paladin','Oath','con','melee hp block bleed magic heal kdres sta','judgment divine_shield hammer_throw lay_on_hands consecrate aura_of_courage holy_charge avenging_wrath');
  family('cleric','Faith','wis','heal mana band party hp comp magic cost','holy_light sacred_flame purify blessing haste divine_wrath spirit_ward miracle');

  // Every branch has a distinct combat technique and keystone. These techniques use
  // the native combat resolver, so collision, immunity, friendly fire and FX still apply.
  function branch(cls,name,focus,tech,fx,key,mods,favored=''){
    const id=name.toLowerCase(), skill='stellar_'+id;
    const K=S.ABIL[skill]=S.SKILLS[skill]={name:tech,ico:'✦',...fx};
    classes[id]={id,name,cls,focus:focus.split(' '),skill,key,mods,desc:tech+' — '+K.desc,favored:favored?favored.split(' '):[]};
    families[cls].classes.push(id);
  }
  branch('fighter','Knight','block hp res','Hold the Pass',buff(8,{block:.5,res:.18,kdres:.8},0,42),'Iron Citadel',{hp:40,res:.1,block:.22});
  branch('fighter','Berserker','rage atk melee','Red Haze',buff(9,{atk:.24,rage:.55,res:-.1}),'Avatar of War',{melee:.2,hp:50,res:.1});
  branch('fighter','Duelist','atk evade exec','Riposte',strike(2,18,{stagger:1,self:{evade:.16},sdur:3,desc:'Two 18 damage thrusts stagger your foe and grant 16% evasion for 3 s.'}),'Perfect Tempo',{atk:.18,evade:.06,exec:.19});
  branch('fighter','Warlord','party comp sta','Marching Orders',buff(10,{speed:.15,sta:.36,melee:.1},12,46),'Banner of Kings',{party:.25,comp:.35,melee:.1});
  branch('fighter','Brawler','knock kdres sta','Haymaker',strike(1,34,{kd:1,kind:'blunt',desc:'One crushing 34 damage punch that knocks down a foe.'}),'Bare Knuckle',{knock:.4,melee:.16,sta:.22});
  branch('fighter','Gladiator','melee exec hp','Arena Sweep',{fx:'cone',cd:17,r:3.1,arc:-.2,dmg:26,stagger:1,desc:'Sweep a broad arc for 26 damage and stagger everyone caught.'},'Last Champion',{hp:30,exec:.3,leech:.04});

  branch('ranger','Marksman','draw far ranged','Heartseeker',{fx:'proj',cd:16,proj:'arrow',sp:82,dmg:48,desc:'Loose a single high-velocity arrow for 48 damage.'},'Eagle Lord',{ranged:.25,far:.3,speed:.06});
  branch('ranger','Beastmaster','comp beast party','Pack Call',buff(12,{atk:.14,speed:.13,regen:2},10,48),'Alpha Bond',{comp:.45,beast:.3,hp:18});
  branch('ranger','Trapper','far beast sprint','Barbed Net',zone(3,13,{slow:.7,sdur:5,desc:'Cast a 3 m net for 13 damage, slowing victims by 70% for 5 s.'}),'Deadfall',{beast:.42,ranged:.12,far:.18});
  branch('ranger','Gunslinger','gun reload keep','High Noon',buff(8,{gun:.24,reload:.38,save:.2},0,36),'The Last Round',{gun:.26,reload:.22,save:.12});
  branch('ranger','Skirmisher','speed sprint ranged','Running Volley',{fx:'proj',cd:14,proj:'arrow',sp:45,dmg:14,n:3,spread:.16,self:{speed:.22},sdur:4,desc:'Fire three arrows for 14 damage each and gain 22% speed for 4 s.'},'Outrider',{speed:.08,ranged:.16,sta:.25});

  branch('rogue','Assassin','exec melee atk','Mercy Stroke',strike(1,25,{exec:3,kind:'pierce',desc:'Stab for 25 damage, tripled below 35% health.'}),'Shadow Sovereign',{atk:.2,exec:.4,evade:.08});
  branch('rogue','Thief','price flag keep','Cut and Run',{fx:'hide',cd:36,dur:4,self:{speed:.26},sdur:5,desc:'Hide for 4 s and sprint 26% faster for 5 s.'},'King of Thieves',{price:.25,flag:.35,evade:.06});
  branch('rogue','Shadowdancer','evade speed atk','Slipstream',{fx:'tp',range:6,cd:17,hide:2,desc:'Step up to 6 m and hide for 2 s.'},'Living Shadow',{evade:.1,speed:.08,atk:.1});
  branch('rogue','Poisoner','exec atk melee','Choking Dust',blast(4,12,{weak:.3,slow:.35,sdur:6,desc:'Deal 12 damage within 4 m, weakening foes by 30% and slowing them by 35% for 6 s.'}),'Black Lotus',{exec:.38,leech:.045,atk:.12});
  branch('rogue','Swashbuckler','atk sta gun','Boarding Rush',{fx:'dash',cd:19,dur:.4,sp:14,dmg:19,desc:'Rush forward 5.6 m and knock down enemies in your path for 19 damage.'},'Dread Captain',{melee:.13,gun:.19,sta:.24});

  branch('mage','Elementalist','fire frost storm','Scalding Gale',blast(4,26,{mana:26,fire:1,slow:.4,sdur:4,desc:'Burn foes for 26 damage in 4 m and slow them by 40% for 4 s.'}),'Primal Confluence',{fire:.28,frost:.28,storm:.28,magic:.1},'pyromancy cryomancy stormlight');
  branch('mage','Arcanist','magic mana force','Ley Ward',buff(10,{force:.38,cost:.2,shield:.25},0,44),'Archmage',{magic:.3,mana:.3,cdr:.15},'spellbreaking divination runecraft');
  branch('mage','Necromancer','magic comp mana','Siphon Soul',strike(1,31,{mana:19,drain:.75,desc:'Drain a foe for 31 magic damage and heal for 75% of damage dealt.'}),'Lich Sovereign',{magic:.2,comp:.3,regen:1},'necromancy hemomancy deepdark');
  branch('mage','Summoner','comp mana cost','Binding Circle',zone(3,22,{mana:22,weak:.35,slow:.55,sdur:5,desc:'Bind a 3 m area for 22 damage, slowing foes by 55% and weakening them by 35% for 5 s.'}),'Legion of Echoes',{comp:.46,mana:.32,cost:.1},'swarmcraft wishcraft command');
  branch('mage','Warlock','magic exec rage','Dark Bargain',buff(9,{magic:.35,cost:.2,res:-.12}),'Pact of Ash',{magic:.26,leech:.05,rage:.2},'eldritch deepmagic hexcraft');
  branch('mage','Spellblade','melee magic force','Rune Edge',strike(2,17,{mana:20,fire:1,desc:'Two flaming cuts for 17 magic damage each, igniting the target.'}),'Runic Fusion',{melee:.18,magic:.18,atk:.1},'transmutation translocation bloodrites');
  branch('mage','Chronomancer','cdr mana speed','Lost Hour',blast(5,8,{mana:24,slow:.75,sdur:5,self:{speed:.15},desc:'Deal 8 damage within 5 m. Foes slow 75% while you gain 15% speed for 5 s.'}),'Borrowed Time',{cdr:.2,speed:.06,mana:.2},'chronomancy fortune divination');

  branch('paladin','Crusader','melee hp knock','Sun Hammer',strike(1,29,{evil:2,kd:1,kind:'blunt',desc:'Knock down one foe for 29 damage, doubled against the unholy.'}),'Lightbringer',{res:.15,heal:.3,melee:.12,hp:30});
  branch('paladin','Templar','block kdres res','Unbroken Vow',buff(8,{kdres:1,res:.2,regen:2},0,44),'Sanctum',{res:.12,block:.26,hp:34});
  branch('paladin','Inquisitor','exec magic melee','Exorcism',blast(4,25,{mana:24,evil:2,desc:'Strike enemies within 4 m for 25 holy damage, doubled against the unholy.'}),'Verdict',{exec:.32,magic:.17,melee:.08});
  branch('paladin','Oathbreaker','rage exec atk','Forfeit',strike(1,26,{drain:.6,exec:2,desc:'A 26 damage blow, doubled below 35% health. Heal for 60% of damage.'}),'Forsaken Crown',{rage:.28,leech:.07,exec:.22});
  branch('cleric','Priest','heal mana band','Benediction',{fx:'heal',mana:28,cd:32,pct:.22,allies:8,cleanse:1,desc:'Cleanse and heal yourself and allies within 8 m for 22% health.'},'Saint',{heal:.5,mana:.4,regen:2});
  branch('cleric','Oracle','magic mana cdr','Foresight',buff(8,{evade:.17,cdr:.16},9,48),'Second Sight',{evade:.08,cdr:.16,mana:.24});
  branch('cleric','Druid','comp heal beast','Wildspring',{fx:'circle',cd:45,mana:30,r:5,dur:7,mods:{sta:.28},allies:7,desc:'Grow a 5 m healing spring and bolster nearby allies’ stamina recovery by 28% for 7 s.'},'Elder Grove',{comp:.3,regen:2,hp:24});
  branch('cleric','Shaman','magic shield comp','Ancestor Ward',buff(9,{shield:.22,mana:.45},8,38),'Veilwalker',{shield:.16,magic:.16,mana:.28});
  branch('cleric','Bard','party mana sta','Ballad of Valor',buff(12,{atk:.14,sta:.27,draw:.24},14,40),'Immortal Chorus',{party:.38,sta:.3,regen:1});

  const xy=(a,r)=>({x:Math.cos(a)*r,y:Math.sin(a)*r});
  const groups = S.magic?.groups?.filter(g=>g.cleric) || [];
  // In the six-family Lane the original rank tables continue to work; Sanctuary
  // and the new Faith curriculum only change a persistent character's build.
  const faith=groups.length===6?groups.map(g=>g.spells):Array(6).fill(families.cleric.skills);
  const faithPairs=[[0,3],[1,4],[3,2],[4,5],[2,0]];
  const slotStar = n=>({kind:'slot',slot:n,name:n===1?'Second discipline':'Third discipline',desc:'Open the '+(n===1?'Y':'U')+' slot for a skill or prepared spell. One unlock per character.'});
  const mem=n=>({kind:'memory',memory:n,name:'Mind Palace',desc:'+'+n+' spell memory. Each point over 25 grants +1% experience instead.'});
  // Each row names the four mandatory skills in acquisition order. Avoid
  // sending anyone back through the two skills just granted by their trunk.
  const tracks={
    fighter:['2457','3547','3257','2467','5367','3456'],
    ranger:['2456','5347','5346','3456','3547'],
    rogue:['2356','4537','2457','3546','5347'],
    mage:['2546','3426','4326','3456','5236','3452','4253'],
    paladin:['2467','3547','2456','2637']
  };
  function technique(id,rank){
    const b=classes[id], a=S.ABIL[b.skill];
    return {kind:'upgrade',name:a.name+' '+['I','II','III','IV'][rank-2],upgrade:b.skill,desc:'Reduce '+a.name+' cooldown by an additional 10%.'};
  }
  const focusStar = (b,i,n,title)=>({name:title,kind:'notable',mods:{...mod(b.focus[i%3],n),...mod(b.focus[(i+1)%3],n-1)}});
  function placeClass(cls,index){
    const f=families[cls],a=index*Math.PI/3-Math.PI/2, root=cls+':0';
    const sig=S.CLASS_ABIL[cls];
    const trunk=[
      {kind:'class',name:S.CLASSES[cls].name,desc:fmt(S.CLASSES[cls].mods)+'. Learn '+S.ABIL[sig].name+'.',skill:sig},
      {mods:mod(f.pool[0])}, ability(f.skills[0]),att(f.attr),{mods:mod(f.pool[1])},
      cls==='mage'?mem(2):['cleric','paladin'].includes(cls)?mem(1):{mods:mod(f.pool[2])},
      {mods:mod(f.pool[3])}, ability(f.skills[1]),{mods:mod(f.pool[4])},
      {kind:'notable',name:f.name+' discipline',mods:{...mod(f.pool[0],2),...mod(f.pool[2],2)}},
      cls==='cleric'?ability(faith[0][0]):{kind:'notable',name:f.name+' initiation',mods:mod(f.pool[7],2)}, {mods:mod(f.pool[5],2)}
    ];
    trunk.forEach((cfg,j)=>{
      const hop=j===10?2:j===11?7:j;
      add(cls+':'+j,{cls,...xy(a+(j<10?0:j===10?-.14:.14),.17+.0165*hop),...cfg});
      if(j) edge(cls+':'+(j<10?j-1:hop),cls+':'+j);
    });
    f.root=root;
    f.classes.forEach((id,bi)=>{
      const b=classes[id],w=.975/f.classes.length,theta=a+w*(bi-(f.classes.length-1)/2);
      b.angle=theta;
      let previous=cls+':9';
      const core = cls==='cleric' ? faith[faithPairs[bi][0]].slice() :
        Array.from(tracks[cls][bi],n=>f.skills[Number(n)]);
      const gained=new Set(trunk.filter(s=>s.skill).map(s=>s.skill));
      const repeats = id=>gained.has(id);
      // For Faith, favor another spell of the same rank when the trunk
      // already grants one of this group's prayers.
      if(cls==='cleric')core.forEach((sk,i)=>{
        if(repeats(sk)) core[i]=faith.map(g=>g[i]).find(k=>!repeats(k)&&!core.includes(k))||sk;
      });
      for(const sk of core)gained.add(sk);
      const extra=(sk,fallback)=>{
        if(!sk||repeats(sk))return fallback;
        gained.add(sk);
        return ability(sk);
      };
      for(let t=2;t<=5;t++){
        const prefix=id+':'+t+':', offset=t-2,skills=f.skills;
        const aSkill=core[offset];
        const bSkill=cls==='cleric'?faith[faithPairs[bi][1]][offset]:skills.find(k=>!repeats(k));
        const node=[
          t===2 ? {kind:'branch',name:b.name+' class',desc:b.desc,skill:b.skill} :
            {kind:'notable',name:b.name+' '+['','','','Adept','Master','Paragon'][t],mods:mod(b.focus[offset%3],2)},
          {mods:mod(f.pool[(bi+t)%8])},ability(aSkill),{mods:mod(b.focus[0])},
          focusStar(b,t,2,b.name+' '+['Instinct','Resolve','Fervor','Supremacy'][offset]),
          {mods:mod(f.pool[(t+2)%8])},
          cls==='mage'?mem([4,4,5,5][offset]):['cleric','paladin'].includes(cls)?mem(1):{mods:mod(b.focus[2])},
          {mods:mod(b.focus[1])},att(t%2?f.attr:['con','wis','dex','str','int','chr'][(index+t)%6]),
          {mods:mod(f.pool[(bi+5)%8])},
          t===5?{kind:'keystone',name:b.key,mods:b.mods}:focusStar(b,t+1,3,b.name+' '+['Oath','Prowess','Triumph'][offset]),
          {kind:'orb',name:'Transposition Orb',desc:'Borrow tier '+(t-1)+' from another family. Its stars cost points. Borrowed powers cannot reach a new tier or activate orbs.',cost:3},
          extra(bSkill,{mods:mod(f.pool[(bi+6)%8],2)}),t<4?slotStar(t-1):{mods:mod(f.pool[(bi+2)%8],2)},technique(id,t),
          extra(cls==='cleric'&&faith[5][offset],{mods:mod(b.focus[offset%3],2)}),
          extra(cls==='cleric'&&skills[2+((bi+offset)%6)],{mods:mod(f.pool[(bi+t+3)%8],2)})
        ];
        node.forEach((cfg,j)=>{
          const hop=j<11?j:(j-11)*2, side=j<11?0:j%2?-1:1;
          const s=add(prefix+j,{cls,branch:id,tier:t,...xy(theta+side*w*.30,.34+.165*offset+hop*.0148),...cfg});
          edge(j<11?previous:prefix+hop,s.id);
          if(j<11)previous=s.id;
        });
      }
    });
  }
  arms.forEach(placeClass);

  // Each silhouette is a pair of 8-point trails, joined by the signature star.
  // Starting nodes are the innate X/T abilities. The upgrade, affinity and
  // Legacy branches all draw on a pool separate from the class Galaxy.
  const lineage={
    human:['Jack of All Trades','Envoy','Pioneer','chr','xp party price','sta dmg hp','Crown'],
    elf:['Moonlit Quiver','Starseer','Grove Warden','dex','draw ranged far','mana magic speed','Bow'],
    dwarf:['Forge Heart','Ironthane','Runesmith','con','block kdres hp','force melee sta','Anvil'],
    orc:['Blood Frenzy','Warmonger','Mountain Breaker','str','melee atk rage','hp knock kdres','Axe'],
    goblin:['Escape Artist','Saboteur','Broker','dex','sprint evade speed','price flag reload','Dagger'],
    halfling:['Second Helping','Fortune Seeker','Hearthkeeper','chr','keep price xp','hunger heal band','Clover'],
    giant:['Fault Line','Worldbreaker','Stone Sentinel','str','knock melee hp','kdres res block','Mountain'],
    centaur:['Open Plains','Windrider','Sky Archer','dex','speed sprint sta','far ranged draw','Arrow'],
    reptilian:['Molt','Marsh Hunter','Scale Guard','con','exec melee speed','bleed hp res','Scale'],
    frogfolk:['Spring Tide','Mire Walker','Bog Oracle','wis','jump speed sta','mana heal cdr','Lily'],
    troglodyte:['Caveborn','Deep Crusher','Burrow King','str','rage melee knock','hp res sta','Fang'],
    undead:['Grave Pact','Deathless','Soulbinder','int','hp bleed kdres','magic comp mana','Skull'],
    vampire:['Crimson Feast','Blood Lord','Nightstalker','dex','leech melee exec','evade speed atk','Bat'],
    werewolf:['Moonbound','Pack Leader','Lone Wolf','str','party comp melee','rage speed atk','Moon'],
    djinn:['Windborne','Tempest','Wishweaver','int','storm magic speed','mana cost cdr','Lamp'],
    'rat-king':['The Many','Swarm Lord','Sewer Prince','chr','comp party hp','speed evade flag','Tail'],
    arachnid:['Spinneret','Broodmother','Widow','dex','comp hp res','exec atk evade','Web'],
    gorgon:['Shattered Mirror','Stone Queen','Serpent Oracle','wis','res block hp','magic mana cdr','Serpent']
  };
  const shapes={
    Crown:[[-1,8],[-5,8],[-7,4],[-9,-4],[-4,-1],[-4,-7],[-2,-4],[-1,-10]],
    Bow:[[-2,10],[-6,6],[-8,2],[-9,-1],[-8,-5],[-6,-7],[-3,-8],[-1,-10]],
    Anvil:[[-1,8],[-7,8],[-4,5],[-3,1],[-6,-1],[-10,-6],[-4,-6],[-1,-6]],
    Axe:[[-2,9],[-5,6],[-2,3],[-2,-4],[-7,-8],[-9,-3],[-8,2],[-5,-1]],
    Dagger:[[-1,10],[-2,7],[-2,3],[-7,2],[-3,-1],[-3,-5],[-2,-8],[-1,-11]],
    Clover:[[-1,8],[-5,8],[-6,4],[-3,2],[-9,1],[-9,-4],[-4,-4],[-2,-9]],
    Mountain:[[-1,7],[-6,7],[-11,7],[-8,2],[-7,-3],[-4,1],[-3,-4],[-1,-9]],
    Arrow:[[-2,9],[-6,10],[-4,5],[-2,1],[-9,-2],[-5,-4],[-3,-7],[-1,-10]],
    Scale:[[-1,9],[-4,7],[-7,4],[-9,-1],[-8,-5],[-4,-4],[-3,-8],[-1,-10]],
    Lily:[[-2,8],[-7,6],[-10,1],[-5,2],[-7,-5],[-3,-3],[-3,-7],[-1,-10]],
    Fang:[[-2,10],[-5,7],[-7,3],[-8,-3],[-5,-9],[-5,-3],[-3,3],[-1,5]],
    Skull:[[-1,9],[-4,9],[-4,4],[-8,1],[-8,-5],[-4,-8],[-2,-5],[-5,-2]],
    Bat:[[-1,9],[-4,4],[-8,5],[-7,0],[-11,-4],[-8,-8],[-3,-3],[-2,-7]],
    Moon:[[-4,9],[-8,5],[-10,0],[-8,-5],[-5,-8],[-1,-10],[3,-10],[6,-8]],
    Lamp:[[-1,9],[-5,8],[-3,5],[-7,2],[-10,-2],[-5,-2],[-3,-5],[-1,-9]],
    Tail:[[-1,10],[-6,9],[-8,5],[-6,1],[-3,2],[-3,-3],[-7,-6],[-4,-9]],
    Web:[[-2,10],[-4,5],[-9,6],[-5,0],[-10,-2],[-4,-4],[-7,-8],[-2,-10]],
    Serpent:[[-2,10],[-7,7],[-6,4],[-3,1],[-5,-3],[-8,-4],[-5,-9],[-2,-6]]
  };
  const roleSkills={vampire:'blood_drain',undead:'blood_drain',centaur:'primal_roar',frogfolk:'primal_roar',reptilian:'primal_roar',dwarf:'stone_fist',giant:'stone_fist',orc:'stone_fist',troglodyte:'stone_fist'};
  const rhythm={
    elf:{draw:.36,far:.2},dwarf:{block:.45,regen:2},orc:{atk:.22,rage:.3},goblin:{evade:.14,sprint:.4},halfling:{regen:3,heal:.3},
    giant:{knock:.55,melee:.15},centaur:{speed:.18,sta:.4},reptilian:{bleed:.65,regen:3},frogfolk:{jump:.35,regen:3},
    troglodyte:{res:.15,sta:.45},undead:{leech:.1,magic:.24},vampire:{leech:.14,exec:.25},
    djinn:{speed:.18,magic:.24},arachnid:{atk:.2,exec:.32},gorgon:{res:.16,magic:.22}
  };
  const sigDesc={human:'Choose another race’s first passive to copy.',werewolf:'At night gain +10% attack speed, +6% move speed and +8% melee damage.','rat-king':'Your rats bolster your damage resistance and stamina recovery.'};
  function placeRace(race){
    const [signature,left,right,attr,first,second,shape]=lineage[race];
    const sides=[first.split(' '),second.split(' ')], defs=S.RACES[race];
    if(!defs) throw Error('Install local race definitions before the Galaxy: '+race);
    const ids=races[race]=Array.from({length:17},(_,j)=>race+':r'+j);
    const addR=(j,cfg)=>{
      let point=[0,0];
      if(j!==8){
        const side=j===9?0:j===10?1:j>=11?+(j>=14):j%2;
        const idx=j<8?Math.floor(j/2):j<11?4:5+((j-11)%3);
        const p=shapes[shape][idx];
        point=side===0?p:shape==='Moon'?[[4,8],[1,6],[-2,4],[-4,1],[-3,-3],[0,-6],[3,-7],[7,-6]][idx]:[-p[0],p[1]];
      }
      add(ids[j],{race,tier:j<4?1:j<11?2:3,lvl:j<4?1:j<11?15:j===13||j===16?45:35,x:point[0]*.0097,y:point[1]*.0097,...cfg});
    };
    for(let i=0;i<2;i++){
      const skill=defs.abil[i],A=S.ABIL[skill];
      addR(i,{kind:'birthright',cost:0,name:A.name,desc:A.desc,innate:skill});
      addR(i+2,{kind:'passive',name:defs.name+(i?' instinct':' blood'),mods:mod(sides[i][0],3)});
      addR(i+4,{kind:'upgrade',name:A.name+' mastery',desc:'Reduce the cooldown of '+A.name+' by 25%.',upgrade:skill});
    }
    addR(6,{kind:'affinity',name:'Affinity',desc:'Your native school costs 1 less spell memory.'});
    addR(7,{kind:'native',name:'Ancestral teaching',desc:'Learn the second spell of your native school without a scroll.'});
    addR(8,{kind:'signature',cost:2,name:signature,desc:sigDesc[race] || 'After using a racial ability, gain '+fmt(rhythm[race])+' for 6 s.'});
    addR(9,att(attr));
    addR(10,roleSkills[race]?ability(roleSkills[race]):{kind:'notable',name:defs.name+' lineage',mods:mod(sides[1][1],3)});
    for(let i=0;i<2;i++){
      const legacy=i?right:left,ix=11+i*3,k=sides[i];
      addR(ix,{kind:'legacy',legacy,name:legacy,mods:mod(k[0],3)});
      addR(ix+1,{kind:'notable',legacy,name:legacy+' oath',mods:mod(k[1],3)});
      addR(ix+2,{kind:'keystone',legacy,name:legacy+' ascendant',cost:2,mods:{...mod(k[0],4),...mod(k[2],5)}});
      edge(ids[i],ids[i+2]);edge(ids[i+2],ids[i+4]);edge(ids[i+4],ids[i+6]);edge(ids[i+6],ids[8]);
      edge(ids[8],ids[9+i]);edge(ids[9+i],ids[ix]);edge(ids[ix],ids[ix+1]);edge(ids[ix+1],ids[ix+2]);
    }
  }
  Object.keys(lineage).forEach(placeRace);

  // Buying the entry of a borrowed tier does not create a normal path. Normal
  // provenance is reconstructed from actual prerequisites every time. This is
  // important when the player opens the same family in the ordinary way later.
  const heritageAt = lvl=>1+Math.floor(Math.min(60,lvl||1)/5);
  const respecCost = p=>5+Math.floor((p.lvl||1)/2);
  function state(p={}){
    const owned = new Set(p.stars||[]), race=p.race||'human';
    const levelsEarned = Math.max(1,Math.min(60,p.lvl||1));
    const skills=new Set(), regular=new Set(), loans=new Set(), upgrades=Object.create(null);
    const openings = [], discipline=new Set();
    if(!p.moba) { owned.add(race+':r0'); owned.add(race+':r1'); }
    let main=null,legacy=null,spent=0,heritageSpent=0,memory=1+Math.floor(levelsEarned/15);
    const natural = s=>{
      if(!s || s.race || !owned.has(s.id))return false;
      if(regular.has(s.id))return true;
      if(s.kind!=='class'&&!s.requires.some(id=>natural(stars[id])))return false;
      regular.add(s.id);return true;
    };
    for(const id of owned){
      const s=stars[id];
      if(!s || (s.race&&s.race!==race))continue;
      if(s.race){
        heritageSpent+=s.cost;
        if(s.legacy)legacy=s.legacy;
      }else{
        const regularRoute=natural(s);
        if(s.kind==='class')openings.push(s.cls);
        if(s.kind==='branch'&&regularRoute&&s.cls===p.cls&&!main)main=s.branch;
        if(s.kind==='orb'&&regularRoute&&p.orbs?.[id])loans.add(p.orbs[id]+':'+(s.tier-1));
        if(s.kind!=='class'||s.cls!==p.cls)spent+=s.cost;
      }
      if(s.skill){
        if(skills.has(s.skill))upgrades[s.skill]=Math.min(.4,(upgrades[s.skill]||0)+.05);
        skills.add(s.skill);
      }
      if(s.slot)discipline.add(s.slot);
      if(s.memory)memory+=s.memory;
      if(s.upgrade)upgrades[s.upgrade]=(upgrades[s.upgrade]||0)+(s.race ? .25 : .1);
    }
    const total=S.starPointsAt(levelsEarned)+(p.sbonus||0),budget=heritageAt(levelsEarned);
    return {own:owned,regular,loans,main,legacy,skills,classes:openings.length,openings,spent,total,avail:total-spent,
      slots:1+discipline.size,heritage:budget-heritageSpent,heritageSpent,heritageTotal:budget,upgrades,
      favored:classes[main]?.favored||[],memory:Math.min(25,memory),overflow:Math.max(0,memory-25),affinity:owned.has(race+':r6'),
      native2:owned.has(race+':r7'),signature:owned.has(race+':r8')};
  }
  function targets(p,id,st=state(p)){
    const orb=stars[id];if(orb?.kind!=='orb')return [];
    const t=orb.tier-1;
    if(t===1)return arms.filter(f=>f!==orb.cls&&!st.openings.includes(f)&&!st.loans.has(f+':1'));
    return Object.keys(classes).filter(b=>classes[b].cls!==orb.cls&&!st.loans.has(b+':'+t)&&!stars[b+':'+t+':0'].requires.some(k=>st.regular.has(k)));
  }
  function reclaimable(p,id,st=state(p)){
    const s=stars[id],target=p.orbs?.[id];
    if(!target||s?.kind!=='orb'||!st.own.has(id))return false;
    for(const k of st.own){
      const n=stars[k];
      if(n&&(n.branch||n.cls)===target && n.tier===s.tier-1 && !st.regular.has(k))return false;
    }
    return true;
  }
  function block(p,id,st){
    const s=stars[id];
    if(!s)return 'No such star.';
    if(!p||p.moba)return 'Unavailable in the Lane.';
    if(!st?.own)st=state(p);
    if(st.own.has(id))return 'Already yours.';
    if(s.race && s.race!==(p.race||'human'))return 'Only for '+S.RACES[s.race].name+'.';
    if(s.tier===5&&s.branch!==st.main)return 'Tier V is reserved for your main class.';
    if((p.lvl||1)<s.lvl)return 'Requires level '+s.lvl+'.';
    if(s.race){
      if(s.legacy&&st.legacy&&s.legacy!==st.legacy)return 'Bound to '+st.legacy+'.';
      if(!s.requires.some(k=>st.own.has(k)))return 'Take a preceding heritage star first.';
      return st.heritage<s.cost?'Requires '+s.cost+' heritage point'+(s.cost===1?'':'s')+'.':null;
    }
    if(s.kind==='class'){
      if(st.classes===0)return !p.cls||s.cls===p.cls?null:'Choose your home family first.';
      const need=S.CLASS_LV[st.classes]||99;
      if((p.lvl||1)<need)return 'Another family opens at level '+need+'.';
    }else if(!s.requires.some(k=>st.regular.has(k))){
      if(!st.loans.has((s.branch||s.cls)+':'+s.tier))return 'Reach this star along a connected path first.';
      if(s.kind==='orb')return 'Borrowed tiers cannot open orbs.';
      if(!s.requires.some(k=>st.own.has(k)&&stars[k].tier===s.tier)&&!(s.id===(s.branch?s.branch+':'+s.tier+':0':s.cls+':1')))return 'Begin at the borrowed tier’s first star.';
    }
    if(s.kind==='orb'&&!targets(p,id,st).length)return 'No foreign tier available.';
    if(s.kind==='slot'&&[...st.own].some(k=>stars[k]?.slot===s.slot))return 'You have this discipline already.';
    if(s.slot===2&&st.slots<2)return 'Unlock the second discipline first.';
    if(s.upgrade&&!st.skills.has(s.upgrade))return 'Learn '+S.ABIL[s.upgrade].name+' before mastering it.';
    return st.avail<s.cost?'Requires '+s.cost+' star point'+(s.cost===1?'':'s')+'.':null;
  }
  function ensure(p){
    if(!p||p.moba)return p;
    if(!p.galaxyVersion){
      // Old arm ids overlap new trunk ids. Keep a recovery record and return
      // the old spend to the level budget instead of silently remapping perks.
      if(p.stars?.length) p.preGalaxy={stars:p.stars.slice(),slots:(p.slots||[]).slice(),sfree:p.sfree||0};
      p.stars=[];p.orbs={};p.slots=[null,null,null];p.sfree=0;p.galaxyVersion=1;
    }
    p.stars ||= [];p.orbs ||= {};p.slots ||= [null,null,null];
    if(arms.includes(p.cls)&&!p.stars.includes(p.cls+':0')){
      p.stars.unshift(p.cls+':0');p.slots[0]=S.CLASS_ABIL[p.cls];p.sfree=1;
    }
    return p;
  }
  function sync(p){
    const st=state(p);
    S.magic?.reconcile(p);
    for(let i=0;i<3;i++){
      const id=p.slots[i];
      if(i>=st.slots || (id&&!st.skills.has(id)&&!S.magic?.ready(p,id,st)))p.slots[i]=null;
    }
  }
  function spend(p,id,target){
    ensure(p);
    const before=state(p),why=block(p,id,before);
    if(why)return why;
    const s=stars[id];
    if(s.kind==='orb'){
      if(!targets(p,id,before).includes(target))return 'Choose a tier in another family.';
      p.orbs[id]=target;
    }
    if(s.kind==='class'&&!before.classes){p.cls=s.cls;p.sfree=1;}
    p.stars.push(s.id);
    if(s.skill && !p.slots.includes(s.skill)){
      const n=state(p).slots;
      for(let i=0;i<n;i++)if(!p.slots[i]){p.slots[i]=s.skill;break;}
    }
    sync(p);
    return null;
  }
  function reclaim(p,id){
    if(!reclaimable(p,id))return 'Connect this tier normally before reclaiming its orb.';
    p.stars=p.stars.filter(k=>k!==id);delete p.orbs[id];sync(p);return null;
  }
  function reset(p){
    p.stars=[];p.orbs={};p.passive=null;p.slots=[null,null,null];p.sfree=0;
    ensure(p);sync(p);
  }
  function passive(p,race){
    if(p.race!=='human'||!state(p).signature||!own(races,race)||race==='human')return 'Choose another lineage after unlocking Jack of All Trades.';
    p.passive=race;return null;
  }
  function abilityFactor(p,id){
    return p?.moba?1:1-(state(p).upgrades[id]||0);
  }
  function signature(p,id){
    return p&&!p.moba&&p.stars?.includes(p.race+':r8')&&S.RACES[p.race]?.abil.includes(id)?rhythm[p.race]:null;
  }

  // The existing calcMods and starAttrs close over GALAXY. Mutating that object
  // makes new star effects work for real on the server and client, including caps.
  const previousCalc=S.calcMods, originalSlots=S.abilSlots;
  Object.assign(S.GALAXY,{arms,stars,col,families,classes,races,levels,targets,heritageAt,respecCost,ensure,spend,reset,passive,reclaimable,reclaim,abilityFactor,signature});
  S.starBlock=block;S.starState=state;
  S.calcMods=function(p,extra){
    if(p?.stars?.length){
      const spare=state(p).overflow;
      if(spare)extra=[...(extra||[]),{xp:spare*.01}];
    }
    if(p?.race==='human'&&p.passive&&p.stars?.includes('human:r8')&&own(races,p.passive))
      extra=[...(extra||[]),stars[p.passive+':r2'].mods];
    return previousCalc(p,extra);
  };
  S.abilSlots=function(p){
    if(!p||p.moba)return originalSlots(p);
    const a=(S.RACES[p.race]||S.RACES.human).abil,sl=p.slots||[],n=state(p).slots;
    return [sl[0]||null,a[0]||null,a[1]||null,n>=2?(sl[1]||null):null,n>=3?(sl[2]||null):null];
  };
  return S;
}
if(typeof module!=='undefined'&&module.exports)module.exports=installGalaxy;


