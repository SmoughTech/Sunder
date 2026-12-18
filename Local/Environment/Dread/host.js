// Local render-only monster replacement. Preserve NPC simulation, animation
// authority, attachment transforms and render visibility outside this draw.
const DreadStage=(()=>{
  const T=THREE,{min,max,sin,cos,hypot,abs,exp}=Math;
  const key='sunder.local.monsters.v1',living=new Map(),cache=new Map(),blocked=new WeakSet();
  const flags={enabled:true,errors:0,seen:0,contacts:0,active:0,triangles:0};
  try{flags.enabled=localStorage.getItem(key)!=='off'}catch{}
  const names=['pelvis','neck','headTop','hipL','hipR','knL','knR','ftL','ftR','toL','toR','shL','shR','elL','elR','haL','haR'];
  const table=new Map([['ogre','ogre'],['abomination','abomination'],['abom','abomination'],['skeleton','skeleton'],
    ['skeleton_archer','skeleton'],['skeleton_warrior','skeleton'],['skel','skeleton'],['zombie','zombie'],
    ['ghost','ghost'],['specter','ghost'],['spectre','ghost'],['wraith','ghost'],['boss','boss'],
    ['undead','skeleton'],['ash_cultist','skeleton'],['ash_knight','skeleton'],['pirate_captain','captain']]);
  function classify(c,look){
    if(!c||c===G.player||c.isPlayer||c.beast||c.preview||c.horse||c.gone||c.disposed||
      look?.kind==='player'||c.kind==='player'||c.scene&&c.scene!==scene)return null;
    if(look?.name==='The Black Knight'||look?.kind==='black_knight')return 'boss';
    if(look?.boss){
      const w=look.app?.race||c.race;
      if(w==='warden_pale')return 'ghost';
      if(w==='warden_hollow')return 'skeleton';
      if(w==='warden_bloat')return 'ogre';
      if(w==='warden_hunger'||w==='warden')return 'boss'
    }
    let boss=false;
    for(const word of [look?.kind,c.kind,look?.type,c.type,look?.race,c.race,look?.mob,look?.role,c.role,c.npcType,look?.species,c.species]){
      if(typeof word!=='string')continue;
      const id=table.get(word.toLowerCase().replace(/[ -]/g,'_'));
      if(id==='boss')boss=true;
      else if(id)return id
    }
    return boss||c.boss===true||look?.boss===true?'boss':null
  }
  function dispose(o){
    if(!o)return;
    if(o.mesh.parent)o.mesh.parent.remove(o.mesh);
    o.geo.dispose();o.mat.dispose();living.delete(o.c)
  }
  function reset(){
    for(const o of living.values())dispose(o);
    cache.clear();dust.reset();flags.active=flags.triangles=0
  }
  function enable(on){
    flags.enabled=!!on;if(!on)reset();
    try{localStorage.setItem(key,on?'on':'off')}catch{}
    const field=document.getElementById('local-monsters');
    if(field)field.checked=!!on
  }
  function status(){return {...flags,models:DreadForge.kinds.concat(['captain']),cached:cache.size}}
  function issue(c,error){
    if(c)blocked.add(c);
    if(++flags.errors<4)console.warn('Local monster artwork unavailable',error?.message||error)
  }
  function variant(c,look){
    const r=look?.app?.race||c.race;
    if(look?.boss&&r?.startsWith('warden'))return r;
    if(look?.kind==='ash_cultist'||look?.kind==='ash_knight')return look.kind;
    if(look?.kind==='spectre'||look?.kind==='wraith')return look.kind;
    if(look?.name==='The Black Knight')return 'black_knight';
    return ''
  }
  function make(c,kind,fine,style){
    const id=kind+(fine?'1':'0')+style;
    let source=cache.get(id);
    if(!source){source=DreadForge.make(kind,fine,style);cache.set(id,source)}
    const m={...source,pos:new Float32Array(source.rest.length),normal:new Float32Array(source.rest.length),color:new Float32Array(source.base)};
    const geo=new T.BufferGeometry();
    for(const [name,d] of [['position',m.pos],['normal',m.normal],['color',m.color]])
      geo.setAttribute(name,new T.BufferAttribute(d,3).setUsage(T.DynamicDrawUsage));
    geo.setIndex(new T.BufferAttribute(m.index,1));
    const ghost=kind==='ghost';
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='boss'?.58:.86,metalness:kind==='boss'?.27:.036,
      transparent:ghost,opacity:ghost?.71:1,depthWrite:!ghost,side:T.FrontSide});
    if(ghost){
      mat.emissive.setHex(style==='wraith'?0x201522:style==='spectre'?0x162947:0x215459);
      mat.emissiveIntensity=.84
    }
    const mesh=new T.Mesh(geo,mat);mesh.name='Sunder / '+kind;mesh.frustumCulled=false;
    mesh.castShadow=!ghost;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.visible=false;
    const o={c,style,m,geo,mesh,mat,J:{},hp:null,top:0,deadAt:null,last:null,feet:[null,null],
      offset:((c.id||0)*.637)%9||.73,visitors:0,hit:0,wind:0,attack:0,posed:false};
    scene.add(mesh);living.set(c,o);flags.seen++;return o
  }
  // Never mask attached weapons or effects. Layer masks on individual meshes
  // do not suppress children as group visibility would.
  const masks=[],active=[];
  function mask(c){
    const mark=masks.length;
    const visit=node=>{
      if(!node||!node.visible||node===c.weaponObj||node===c.offObj||node===c.weaponObj?.root||
        node===c.offObj?.root||node===c.weaponObj?.mesh||node===c.offObj?.mesh)return;
      if(node.isMesh&&node.layers?.mask){
        masks.push(node,node.layers.mask);node.layers.mask=0
      }
      if(node.children)for(const child of node.children)visit(child)
    };
    const parts=c.segs;
    if(parts)for(const key in parts){
      const seg=parts[key];
      if(!seg?.parent||!seg.visible)continue;
      let p=seg.parent;while(p&&p!==scene&&p.visible)p=p.parent;
      if(p===scene)visit(seg)
    }
    if(masks.length!==mark&&c.cape?.mesh)visit(c.cape.mesh);
    return masks.length!==mark
  }
  function restore(start=0){
    while(masks.length>start){
      const value=masks.pop(),node=masks.pop();node.layers.mask=value
    }
  }
  function copyPose(o){
    const c=o.c;
    const j=c.drawJ?.pelvis?c.drawJ:c._js?.pelvis?c._js:c.joints;
    if(!j?.pelvis||!j.neck)return false;
    for(const k of names){
      const p=j[k];
      if(!p&&(k==='headTop'||k==='toL'||k==='toR')){o.J[k]=null;continue}
      if(!p||!Number.isFinite(p.x+p.y+p.z))return false;
      const q=o.J[k]||(o.J[k]=[0,0,0]);q[0]=p.x;q[1]=p.y;q[2]=p.z
    }
    const a=o.J.pelvis,b=o.J.neck;
    const len=hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    return len>.15&&len<3.1&&hypot(a[0]-c.pos.x,a[2]-c.pos.z)<6.5
  }  // Short-lived ground particles are pooled and only follow observed contacts.
  // Animation impact does not imply a hit, so there is no swing-based damage cue.
  const dust=(()=>{
    const N=192,points=[],vel=[],v=new T.Vector3();
    let mesh,geo,mat,n=0,cursor=0,time=null;
    function init(){
      geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage));
      geo.setAttribute('color',new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage));
      mat=new T.PointsMaterial({size:.047,vertexColors:true,transparent:true,opacity:.76,depthWrite:false});
      mesh=new T.Points(geo,mat);mesh.name='Monster footfalls';mesh.frustumCulled=false;
      mesh.visible=false;scene.add(mesh)
    }
    function burst(p,size,light=false){
      if(!p||typeof GH!=='function')return;
      const [x,y,z]=p,g=GH(x,z);
      if(!Number.isFinite(g)||(!light&&abs(y-g)>.49))return;
      if(!mesh)init();
      flags.contacts++;
      const water=g<SH.WL,level=light?y:water?SH.WL+.044:g+.018;
      const count=light?10:Math.ceil(4+size*5);
      for(let j=0;j<count;j++){
        const i=cursor;cursor=(cursor+1)%N;
        const a=j*2.398+flags.contacts,u=(.28+.54*(.5+.5*sin(j*7.8)))*size;
        const vy=light?.53+u:1.1+u*.91;
        const color=light?[.39,.93,1]:water||typeof Weather!=='undefined'&&Weather.cover>.36?[.6,.81,.92]:[.43,.319,.197];
        points[i]=[x,level,z,color];vel[i]=[cos(a)*u,vy,sin(a)*u,light?.66:vy*.203,0,light?1.08:4.93]
      }
    }
    function update(t){
      if(!mesh)return;
      const dt=time===null?0:max(0,t-time);time=t;n=0;
      for(let i=0;i<points.length;i++){
        const m=vel[i];
        if(!m||m[4]>=m[3])continue;
        const a=m[4]+=dt;if(a>=m[3])continue;
        const p=points[i],k=1-a/m[3];
        geo.attributes.position.setXYZ(n,p[0]+m[0]*a,p[1]+(m[1]-m[5]*a)*a,p[2]+m[2]*a);
        geo.attributes.color.setXYZ(n++,p[3][0]*k,p[3][1]*k,p[3][2]*k)
      }
      geo.setDrawRange(0,n);mesh.visible=n>0;
      if(n)geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true
    }
    function hide(){if(mesh)mesh.visible=false}
    function reset(){
      if(mesh){scene.remove(mesh);geo.dispose();mat.dispose()}
      mesh=geo=mat=null;time=null;points.length=vel.length=cursor=n=0
    }
    return {burst,update,hide,reset}
  })();
  function update(o,entry,t,distance){
    const {c,m,J}=o;
    if(!copyPose(o))return false;
    const dt=o.last===null||t<o.last?0:min(.19,t-o.last);
    o.last=t;
    // Replicated health is a percentage on the network entry.
    const health=Number.isFinite(entry.hp)?entry.hp:Number.isFinite(c.hp)?c.hp:100;
    o.top=max(o.top,health,100);
    o.hit=o.hp!==null&&o.hp>health?1:o.hit*exp(-8*dt);
    o.hp=health;
    const state=c.combat?.st,dead=c.state==='dead'||c.alive===false;
    if(dead&&o.deadAt===null)o.deadAt=t;
    if(!dead)o.deadAt=null;
    const rest=dead?min(1,(t-o.deadAt)*1.76):0;
    o.wind+=((/^(wind|windup|chamber|prep|charge|aim|hold)$/.test(state)?1:0)-o.wind)*(1-exp(-dt*16));
    o.attack+=((/^(swing|strike|active|attack|release|stab|thrust)$/.test(state)?1:0)-o.attack)*(1-exp(-dt*24));
    const speed=hypot(c.vel?.x||0,c.vel?.z||0);
    if(o.m.kind==='ghost'){
      o.mat.opacity=((o.style==='wraith'?.93:.68)+.062*sin(t*2.44+o.offset))*(1-rest*.93);
      if(dead&&!o.dissolved&&distance<19){dust.burst(J.neck,.72,true);o.dissolved=true}
      if(!dead)o.dissolved=false;
    }else if(distance<18&&m.fine&&(m.kind==='ogre'||m.kind==='abomination'||m.kind==='boss')){
      for(let i=0;i<2;i++){
        const p=i?J.ftL:J.ftR;
        const prev=o.feet[i]||(o.feet[i]={high:p[1],low:p[1],y:p[1],last:t});
        if(t-prev.last>1.65){prev.low=prev.high=p[1];prev.last=t}
        prev.high=max(prev.high,p[1]);prev.low=min(prev.low,p[1]);
        if(!dead&&speed>.51&&dt>0&&prev.high-prev.low>.067&&t-prev.last>.22&&
           p[1]<prev.low+.03&&p[1]<=prev.y+.001){
          dust.burst(p,min(1.36,speed*.21));prev.last=t;prev.high=prev.low=p[1]
        }
        prev.y=p[1]
      }
      if(dead&&!o.fell&&rest>.55){dust.burst(J.pelvis,1.5);o.fell=true}
      if(!dead)o.fell=false
    }
    DreadRig.pose(m,J,t,{damage:min(1,max(0,1-health/o.top)),wind:o.wind,attack:o.attack,hit:o.hit,
      dead:rest,offset:o.offset,grip:c.armed&&c.weaponObj,move:min(1,speed*.32)});
    for(const k of ['position','normal','color'])o.geo.attributes[k].needsUpdate=true;
    o.posed=true;return true
  }
  let serial=0,now=-1,builds=0;
  function begin(){
    const time=G.time;
    if(!Number.isFinite(time))return;
    if(time!==now){if(time<now)reset();now=time;builds=0}
    serial++;flags.active=flags.triangles=0;
    for(const e of Net.chars.values()){
      const c=e?.c;
      if(!c||!c.pos||e.asleep||c.fow||c.hiddenFx||c.charred||c.frozen>0||c.missing?.size||c.missingS?.size||blocked.has(c))continue;
      const kind=classify(c,e.look);
      if(!kind)continue;
      const d=hypot(c.pos.x-G.camTarget.x,c.pos.z-G.camTarget.z);
      if(!(d<46))continue;
      const style=variant(c,e.look);
      let o=living.get(c);
      const fine=d<(o?.m.fine?19:16);
      const start=masks.length;
      try{
        if(!mask(c))continue;
        if(!o||o.m.kind!==kind||fine!==o.m.fine||style!==o.style){
          if(!cache.has(kind+(fine?'1':'0')+style)&&builds>=1&&Net.connected){
            if(!o){restore(start);continue}
          }else{
            if(o)dispose(o);
            o=make(c,kind,fine,style);builds++
          }
        }
        const due=!o.posed||o.last>time||time-o.last>=(o.m.fine?.000001:d>31?.063:.032);
        if(due&&!update(o,e,time,d)){restore(start);dispose(o);continue}
        o.visitors=serial;o.mesh.visible=true;active.push(o);
        flags.active++;flags.triangles+=o.m.index.length/3
      }catch(error){
        restore(start);dispose(o);issue(c,error)
      }
    }
    for(const o of living.values())if(o.visitors!==serial)dispose(o);
    dust.update(time)
  }
  function finish(){
    restore();for(const o of active)o.mesh.visible=false;active.length=0;dust.hide()
  }
  return {begin,finish,enable,reset,status,classify,flags,issue};
})();

