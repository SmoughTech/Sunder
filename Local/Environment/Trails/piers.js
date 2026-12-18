// The server owns the structures and their walkable shapes. Reuse each actor's
// transform, interaction state, far culling and gate discovery. Never replace a
// placement preview or a partially constructed frame.
const TrailSites=(()=>{
  const T=THREE,{sin,cos,PI}=Math,turn=PI*2;
  const bronze=0xb17d41,iron=0x3e3734,oak=0x614330,rope=0xc6985d;
  const time={value:0},dusk={value:0},models=new Map(),live=new Map();
  let enabled=false,glow;

  // Craft batches everything into one opaque draw. Its lamp attribute also
  // records the phase of each inscription and which faces are sawn boards.
  function finish(c,name,lights=[],tint=0x8cddff){
    const mesh=c.mesh(name),g=mesh.geometry,m=mesh.material;
    const p=g.attributes.position,falloff=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      for(const [x,y,z] of lights){
        const r2=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2;
        falloff[i]+=Math.max(0,1-r2*.15)**2/(.85+r2);
      }
    }
    g.setAttribute('hearth',new T.BufferAttribute(falloff,1));
    const hue={value:new T.Color(tint)};
    m.customProgramCacheKey=()=>'sunder-trails-sites-1';
    m.onBeforeCompile=function(s,r){
      T.MeshStandardMaterial.prototype.onBeforeCompile.call(this,s,r);
      Object.assign(s.uniforms,{siteTime:time,siteDusk:dusk,siteTint:hue});
      s.vertexShader='attribute float lamp, hearth; varying vec4 vPier;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvPier=vec4(position.xz,lamp,hearth);');
      s.fragmentShader='varying vec4 vPier; uniform float siteTime,siteDusk; uniform vec3 siteTint;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
        if(vPier.z < -1.0) {
          float seam=87.*vPier.y+2.1*sin(3.*vPier.x+5.6*vPier.y)+.76*cos(25.*vPier.y+vPier.x);
          float fade=1.0-smoothstep(.9,3.7,fwidth(seam));
          diffuseColor.rgb*=1.+fade*(.086*sin(seam)+.056*sin(seam*1.8+.63*vPier.x));
        }`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(vPier.z>2.5){
          float swing=.5+.5*cos(vPier.z-siteTime*1.42);
          totalEmissiveRadiance+=siteTint*(.51+.47*swing+.57*pow(swing,7.));
        }else{
          totalEmissiveRadiance+=vec3(1.,.38,.073)*
            (max(vPier.z,0.)*(.25+1.72*siteDusk)+.16*vPier.w*siteDusk);
        }`);
    };
    // One small halo per lamp shares a material. No scene lights or shadow
    // cameras are added, even for multiple ship docks on the same shore.
    for(const [x,y,z] of lights){
      if(!glow)glow=new T.SpriteMaterial({map:GX.tex('glowdot'),color:0xff9933,
        transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
      const halo=new T.Sprite(glow);
      halo.scale.setScalar(1.83);halo.position.set(x,y,z);mesh.add(halo);
    }
    return mesh;
  }

  function dock(level){
    const c=Craft.start({id:'pier-'+level},dusk),{box,face,tri,lathe,beam,drum}=c;
    const lights=[],rng=GX.rng(7419),boxes=SH.dockBoxes(level);
    const {h:H,z0:start,z1:end}=boxes[0],ship=level===3;
    const plank=[0x91694b,0x8d674d,0x8b6447,0x9c7252,0x906b50,0x946f56,0x997655];
    function floor({x0,x1,z0,z1,h},step=false){
      const w=x1-x0,d=z1-z0,n=Math.max(1,Math.round(d/.336)),u=d/n;
      const mid=(x1+x0)*.5,center=(z1+z0)*.5;
      if(step)box(mid,(h+H-1.23)*.5,center,w-.05,h-H+1.13,d-.047,oak);
      else {
        for(const x of [x0+.125,x1-.125])box(x,h-.185,center,.165,.20,d,oak);
        box(mid,h-.13,center,w-.09,.072,d-.03,0x3f3027);
      }
      for(let i=0;i<n;i++){
        const a=z0+i*u+.009,b=a+u-.018,y=h-.002*rng();
        const x=x0+.012+rng()*.02,X=x1-.012-rng()*.02;
        const color=plank[Math.floor(rng()*plank.length)];
        const edge=(l,r,t,v)=>[[l,v,b-t],[r,v,b-t],[r,v,a+t],[l,v,a+t]];
        const bottom=edge(x,X,0,y-.109),sides=edge(x,X,0,y-.023),top=edge(x+.024,X-.024,.018,y);
        face(...top,color,1,-2,1.055);
        for(let k=0;k<4;k++){
          const j=(k+1)%4;
          face(bottom[k],bottom[j],sides[j],sides[k],color,.53,0,1.3);
          face(sides[k],sides[j],top[j],top[k],color,1.12);
        }
        face(bottom[3],bottom[2],bottom[1],bottom[0],color,.47);
        for(const sign of [-1,1]){
          const end=sign>0?X:x;
          const nail=end-sign*.132,z=(a+b)*.5+(rng()-.5)*.055;
          const r=.024;
          face([nail-r,y+.006,z+r],[nail+r,y+.006,z+r],[nail+r,y+.006,z-r],[nail-r,y+.006,z-r],iron);
          if(rng()<.62){
            const k=end-sign*.024,l=k-sign*(.08+.18*rng()),v=a+u*(.20+.51*rng());
            tri([k,y+.005,v-.012],[k,y+.005,v+.012],[l,y+.005,v+(rng()-.5)*.038],0x4a3429);
          }
        }
      }
    }
    // Clip overlaps of the vanilla T-head and lower landing so the decks don't
    // double up and flicker. All tops and step edges stay at their walk heights.
    const head=ship?boxes[5].z0:end;
    floor({...boxes[0],z1:head});
    floor(boxes[1],true);floor(boxes[2],true);
    for(const b of boxes.slice(3,5))floor({...b,z1:Math.min(b.z1,head)});
    if(ship){
      floor({...boxes[5],x0:-1.2});
      for(const b of boxes.slice(6,-1))floor(b,true);
      floor(boxes[boxes.length-1]);
    }
    function light(x,y,z){
      const t=y+.55;
      lathe(x,z,8,[[y,0],[y,.11],[y+.33,.087],[y+.37,.16,bronze],[y+.41,.165],[y+.41,0]],iron);
      drum(t-.14,.29,.128,0xf9b552,8,x,z,.115,PI/8,1);
      for(const a of [0,PI/2,PI,PI*1.5])box(x+.119*cos(a),t,z+.119*sin(a),.026,.32,.026,iron);
      lathe(x,z,8,[[t+.14,0],[t+.14,.187],[t+.17,.187,bronze],[t+.29,.063],[t+.37,.042,bronze],[t+.37,0]],iron);
      lights.push([x,t,z]);
    }
    function post(x,z,y,high,lantern=false){
      const top=y+high;
      lathe(x,z,9,[[0,.13],[2.48,.135,0x374035],[2.60,.131,0x495144],[y,.127,oak],
        [top-.244,.119],[top-.24,.135,iron],[top-.197,.135,iron],
        [top-.184,.119],[top-.06,.119],[top-.06,.134,iron],[top-.018,.134,iron],
        [top,.105,0xb98d60],[top,0,0xa17f5a]],0x79513a,.15,0,.22);
      if(high>.35)for(let j=0;j<3;j++)drum(top-.19+j*.041,.038,.134,rope,9,x,z,.134,.15);
      if(lantern)light(x,top,z);
    }
    function line(x,z,Z,h){
      const p=i=>[x,h-.15-.69*i*(1-i),z+(Z-z)*i];
      for(let i=0;i<8;i++)beam(p(i/8),p((i+1)/8),.052,rope,.047);
    }
    function coil(x,z,y){
      const p=i=>{
        const a=i*turn/14,r=.13+.0038*i;
        return [x+r*sin(a),y+.024,z+1.12*r*cos(a)];
      };
      for(let i=0;i<42;i++)beam(p(i),p(i+1),.043,rope,.046);
      beam(p(42),[x+.15,y+.028,z+.42],.043,rope);
    }
    // End the ropes before the steps and boat berths. Leave both broad
    // landings free, with a clear approach to the ship's raised gangway.
    for(const side of [-1,1]){
      const x=side*1.115,last=side<0&&ship?boxes[6].z0-.16:end-4.36;
      const n=Math.max(1,Math.round((last-start-.24)/2.64));
      for(let i=0;i<=n;i++){
        const d=(last-start-.24)/n,z=start+.24+i*d;
        post(x,z,H,.67,i===0&&side===-1||i===n&&side===1&&level>1);
        if(i>0)line(x,z-d,z,H+.67);
      }
    }
    for(const z of [boxes[3].z0+.14,Math.min(head,boxes[3].z1)-.21])post(2.78,z,boxes[4].h,.26);
    if(!ship) {
      post(-1.11,end-2.36,H,.35);post(-1.11,end-.2,H,.5,true);post(1.11,end-.2,H,.35);
    }else{
      const top=boxes[boxes.length-1].h;
      for(const z of [head+.19,end-.19]){
        post(3.45,z,H,.43,z>end-1);post(-3.45,z,top,.43,z<head+1);
        post(-1.31,z,top,.40);post(1.11,z,H,.35);
        beam([-3.42,H-.59,z],[-1.32,top-.19,z],.146,oak);
        beam([-1.32,H-.59,z],[-3.42,top-.19,z],.146,oak);
      }
      beam([-2.52,H-.31,boxes[6].z0],[-2.52,top-.18,head],.145,oak,.235);
      coil(3.18,end-1.02,H);
    }
    coil(-.812,ship?head-4.34:end-.88,H);
    return finish(c,'Harbour · '+SH.DOCK.names[level-1],lights);
  }

  // Angular signs on the recessed faces of the ring. A second engraving runs
  // over each block's back so it is legible from the high gameplay camera.
  const signs=[
    [[0,-1],[0,1],[-.76,.32],[0,-.28],[.76,.32],[0,1]],
    [[-.74,-1],[-.74,1],[.68,.2],[-.74,-.42],[.59,-1]],
    [[0,1],[.88,0],[0,-1],[-.88,0],[0,1]],
    [[-.73,.94],[0,.22],[.73,.94],[0,.22],[0,-1]],
    [[-.84,-.7],[-.84,.84],[.81,-.7],[.81,.84]],
    [[-.83,.12],[0,.92],[.83,.12],[0,.92],[0,-.95],[-.63,-.33]],
    [[-.78,.82],[.78,.82],[-.38,-.18],[.63,-.18],[-.64,-.91]]
  ];
  function way(wild){
    const c=Craft.start({id:wild?'way':'guild'},dusk),{face,box,beam,drum,lathe,polar}=c;
    const rng=GX.rng(wild?1284:9172),R=1.15,C=1.61;
    const stone=wild?0x778283:0x655f71,edge=wild?0xadb0a3:0xa299af;
    const brass=wild?0x89876c:0xc9934f,inner=wild?0x2b4144:0x393548;
    const glyph=wild?0x97deed:0xb6bfff,cypher=wild?0x53dfff:0x8476ff;
    lathe(0,0,16,[[-.17,1.38],[.085,1.375],[.17,1.3,edge],[.17,1.16],[.203,1.145,inner],[.266,1.115],[.34,1.03,edge],[.34,0]],stone,0,0,.21);
    const crowns=(r,d,y,n,shade,trim)=>{
      for(let i=0;i<n;i++){
        const a=i*turn/n+.014,b=(i+1)*turn/n-.014;
        const p=(a,v,h)=>polar(0,0,r+v,y+h,a);
        face(p(a,0,0),p(b,0,0),p(b,-d,0),p(a,-d,0),shade,.82+.31*rng());
        face(p(a,0,-.034),p(b,0,-.034),p(b,0,0),p(a,0,0),trim);
        if(i%2===0)box(...p((a+b)/2,-.49*d,.003),.056,.008,d*.71,trim,(a+b)/2);
      }
    };
    crowns(1.29,.13,.181,16,stone,brass);
    crowns(1.025,.139,.347,24,inner,brass);
    drum(.34,.014,.83,stone,16);drum(.354,.014,.667,inner,16);
    for(const s of [-1,1]){
      box(s*.64,.414,0,.48,.15,.63,inner);
      box(s*.64,.52,0,.399,.146,.55,stone);
      box(s*.64,.604,0,.419,.053,.579,brass);
      for(const j of [-1,1]){
        beam([s*.74,.544,j*.243],[s*1.06,1.13,j*.248],.184,edge,.112,.51);
        box(s*1.047,1.114,j*.262,.124,.107,.087,brass);
      }
    }
    for(let i=0;i<14;i++){
      const a=i*turn/14,span=turn/28-.011,cap=i===7;
      const fallen=i===11||wild&&i===4;
      const back=.176+(cap?.044:0),inset=R-.18,outer=R+.184+(cap?.105:0)+.042*rng();
      // The fallen keys keep the same carved faces and travel marks.
      const rot=fallen?new T.Euler(1.52,i===4?-.42:.71,.18):null;
      const p=(r,t,d)=>{
        if(fallen){
          const v=new T.Vector3(r*sin(t),R-r*cos(t),d).applyEuler(rot),s=i===4?-1:1;
          return [v.x+s*1.465,.193+v.y,v.z+s*.68];
        }
        return [r*sin(a+t),C-r*cos(a+t),d];
      };
      const k=.81+.33*rng();
      const block=cap?edge:stone;
      for(const s of [-1,1]){
        const f=s*back,l=span-.025;
        face(p(inset,s*span,-back),p(outer,s*span,-back),p(outer,s*span,back),p(inset,s*span,back),block,.63*k);
        face(p(inset,-span,f),p(outer,-span,f),p(outer-.03,-l,1.16*f),p(inset+.03,-l,1.16*f),edge,k);
        face(p(inset,span,f),p(outer,span,f),p(outer-.03,l,1.16*f),p(inset+.03,l,1.16*f),edge,k);
        face(p(inset,-span,f),p(inset,span,f),p(inset+.03,l,1.16*f),p(inset+.03,-l,1.16*f),edge,k);
        face(p(outer,-span,f),p(outer,span,f),p(outer-.03,l,1.16*f),p(outer-.03,-l,1.16*f),edge,k);
        // Build the recess as bordering polygons, never layered coplanar
        // plates. This keeps the carving stable at the long camera distance.
        const rect=(rr,t,b)=>[p(inset+rr,-t,b*f),p(outer-rr,-t,b*f),p(outer-rr,t,b*f),p(inset+rr,t,b*f)];
        const frame=(u,v,col)=>{
          for(let j=0;j<4;j++)face(u[j],u[(j+1)%4],v[(j+1)%4],v[j],col,k);
        };
        const rim=rect(.057,l-.022,1.16),core=rect(.07,l-.036,1.13);
        frame(rect(.03,l,1.16),rim,block);frame(rim,core,brass);face(...core,inner,k);
      }
      for(const r of [inset,outer]){
        const band=(a,b,color)=>face(p(r,-span,a),p(r,span,a),p(r,span,b),p(r,-span,b),color,k);
        band(-.112,.112,inner);
        for(const s of [-1,1]){band(s*.112,s*.138,brass);band(s*.138,s*back,block)}
      }
      function carve(fn){
        const list=signs[(i*3+1)%signs.length];
        for(let j=1;j<list.length;j++){
          const [u,v]=list[j-1],[x,y]=list[j],d=Math.hypot(x-u,y-v),a=(x-u)*.119/d,b=(y-v)*.119/d;
          face(fn(u-b-a,v+a-b),fn(u+b-a,v-a-b),fn(x+b+a,y-a+b),fn(x-b+a,y+a+b),glyph,1,fallen?0:4+i*turn/14);
        }
      }
      for(const s of [-1,1])carve((u,v)=>p((inset+outer)*.5-.092*u,.119*v,s*(back*1.13+.007)));
      carve((u,v)=>p((outer*cos(span)+.007)/cos(.112*v),.112*v,.087*u));
    }
    if(!wild){
      box(0,.763,-.515,.5,.77,.238,stone);box(0,1.153,-.515,.542,.068,.288,brass);
      box(0,.787,-.637,.248,.414,.017,inner);
      box(0,.787,-.651,.137,.216,.022,glyph,0,1,4);
    }
    return finish(c,wild?'Ways · broken gate':'Ways · guild gate',[],cypher);
  }
  function veil(wild){
    const m=new T.MeshBasicMaterial({color:wild?0x58c8ff:0x8a9cff,transparent:true,opacity:.46,
      side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
    m.customProgramCacheKey=()=>'sunder-crossing-film-1';
    m.onBeforeCompile=s=>{
      s.uniforms.siteTime=time;
      s.vertexShader='varying vec2 vGate;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvGate=position.xy/.95;');
      s.fragmentShader='uniform float siteTime; varying vec2 vGate;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
        float wr=length(vGate),wa=atan(vGate.y,vGate.x+.00001);
        float wv=.5+.5*sin(11.*wr-3.*wa+siteTime*1.54+sin(wa*4.+siteTime*.93));
        float wh=1.-smoothstep(.008,.024,abs(wr-.934));
        float wt=smoothstep(.28,.99,wr);
        diffuseColor.rgb+=vec3(.21,.17,.16)*wh;
        diffuseColor.a*=.18+.69*wt+.51*wv*wr+wh;`);
    };
    return m;
  }

  function unmount(s){
    const e=live.get(s);
    if(!e)return;
    s.obj.remove(e.mesh);
    for(const child of e.hidden)child.visible=true;
    if(e.film)e.film.material=e.original;
    live.delete(s);
  }
  function mount(s){
    if(!s?.built||live.has(s)||s.ship!==undefined)return;
    const pier=s.type==='dock',wild=s.type==='waystone',film=s.obj.userData.wayFilm;
    if(!pier&&!(film&&(wild||s.type==='guildstone'&&s.way)))return;
    const level=Math.min(3,Math.max(1,s.lv|0)),key=pier?level:s.type;
    let template=models.get(key);
    if(!template){
      template={mesh:pier?dock(level):way(wild),veil:pier?null:veil(wild)};
      models.set(key,template);
    }
    const mesh=template.mesh.clone(),hidden=s.obj.children.filter(o=>o!==film&&o.visible);
    for(const part of hidden)part.visible=false;
    live.set(s,{mesh,hidden,film,original:film?.material});
    if(film)film.material=template.veil;
    s.obj.add(mesh);
  }

  // The game replaces actors on dock upgrades, guild activation and rebuild.
  // Follow that event rather than scanning every structure on each frame.
  const set=Structs.set,drop=Structs.drop;
  Structs.set=function(d){
    const result=set.apply(this,arguments);
    if(enabled&&(d.type==='dock'||d.type==='waystone'||d.type==='guildstone'))mount(this.map.get(d.id));
    return result;
  };
  Structs.drop=function(s){
    unmount(s);
    return drop.apply(this,arguments);
  };
  function enable(on){
    if(on===enabled)return;
    enabled=on;
    if(on)for(const s of Structs.map.values())mount(s);
    else for(const s of live.keys())unmount(s);
  }
  function update(){
    time.value=G.time||0;
    dusk.value=(.091+.909*(G.night||0))*(.961+.037*sin(time.value*6.41)+.014*cos(time.value*17));
    if(glow)glow.opacity=.53*dusk.value;
  }
  return {enable,update};
})();
