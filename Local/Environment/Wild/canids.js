// Canids share articulation, not a scaled dog mesh. Neck, muzzle and trunk
// sections have separate profiles. Guard hairs grow along those profiles.
const WildCanids=(()=>{
  const T=THREE,V=T.Vector3,{PI,sin,cos,abs,max,min,exp}=Math,tau=PI*2;
  const bind=new Map(),forward=new V(0,0,1);
  function builder(roll){
    const xyz=[],rgb=[],tri=[],lamp=[],C=new T.Color(),X=new V(),Y=new V(),D=new V();
    function push(x,y,z,c,g=1,lit=0){
      C.setHex(c);const k=lamp.length;
      xyz.push(x,y,z);rgb.push(C.r*g,C.g*g,C.b*g);lamp.push(lit);return k
    }
    function join(j,n){
      for(let i=0;i<n;i++){
        const a=j+i,b=j+(i+1)%n;
        tri.push(a,b,a+n,b,b+n,a+n)
      }
    }
    function shell(rows,n,color){
      const ix=lamp.length;
      for(let r=0;r<rows.length;r++){
        const [z,w,hi,lo,x=0]=rows[r];
        for(let j=0;j<n;j++){
          const a=tau*j/n,u=cos(a),v=sin(a),y=(hi+lo+(hi-lo)*v)*.5;
          push(x+w*u,y,z,typeof color==='function'?color(u,v,z,r):color,.87+.15*v+.14*roll())
        }
        if(r)join(ix+(r-1)*n,n)
      }
    }
    function oval(x,y,z,w,h,l,c,tilt=0,n=8,m=5,lit=0){
      const ca=cos(tilt),sa=sin(tilt),ix=lamp.length;
      for(let j=0;j<=m;j++){
        const q=PI*(j/m-.5),d=cos(q);
        for(let k=0;k<n;k++){
          const a=tau*k/n,dx=w*cos(a)*d,dy=h*sin(a)*d;
          push(x+dx*ca-dy*sa,y+dx*sa+dy*ca,z+l*sin(q),c,1,lit)
        }
        if(j)join(ix+(j-1)*n,n)
      }
    }
    function spike(a,b,r1,r2,c,n=5,lit=0,tip=c){
      D.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      X.set(0,0,1);if(abs(D.z)>.91)X.set(1,0,0);
      Y.crossVectors(D,X).normalize();X.crossVectors(Y,D);
      const ix=lamp.length;
      for(const [p,r,col] of [[a,r1,c],[b,r2,tip]])for(let j=0;j<n;j++){
        const x=r*cos(tau*j/n),y=r*sin(tau*j/n);
        push(p[0]+X.x*x+Y.x*y,p[1]+X.y*x+Y.y*y,p[2]+X.z*x+Y.z*y,col,.91+.18*cos(tau*j/n),lit)
      }
      join(ix,n)
    }
    function patch(a,b,c,col,g=1,lit=0){
      const i=push(...a,col,g,lit);
      push(...b,col,g*1.12,lit);push(...c,col,g*.92,lit);tri.push(i,i+1,i+2)
    }
    // Each guard lock is a narrow folded diamond; a bright tapered tip
    // breaks the silhouette without a transparent shell or alpha texture.
    function comb(rows,count,shade,flow,unit){
      for(let k=0;k<count;k++){
        const j=min(rows.length-2,1+Math.floor(roll()*(rows.length-2))),p=rows[j],q=rows[j-1],f=roll();
        const lerp=i=>p[i]+(q[i]-p[i])*f;
        const z=lerp(0),w=lerp(1),h=(lerp(2)-lerp(3))*.5,y0=(lerp(2)+lerp(3))*.5;
        const a=roll()*tau,u=cos(a),v=sin(a),x=w*u,y=y0+h*v;
        const [dx,dy,dz]=flow(u,v,z),k1=(.5+roll()*.67),l=unit*k1;
        const tint=shade(u,v,z,j),g=.72+roll()*.45;
        const o=lamp.length,d=unit*(.13+roll()*.17),e=d*.42;
        push(x-u*e+v*d,y-v*e-u*d,z,tint,g);
        push(x+dx*.4+u*e,y+dy*.4+v*e,z+dz*.41,tint,g*1.12);
        push(x-u*e-v*d,y-v*e+u*d,z,tint,g);
        push(x+dx*k1+u*l*.065,y+dy*k1+v*l*.065,z+dz*k1,tint,g*1.23);
        tri.push(o,o+1,o+3,o+1,o+2,o+3)
      }
    }
    function finish(){
      const g=new T.BufferGeometry();
      for(const [k,arr,n] of [['position',xyz,3],['color',rgb,3],['shine',lamp,1]])g.setAttribute(k,new T.Float32BufferAttribute(arr,n));
      g.setIndex(tri);g.computeVertexNormals();g.computeBoundingSphere();return g
    }
    return {shell,oval,spike,patch,comb,finish};
  }
  function create(b,variant){
    const fox=b.sp==='fox',ash=b.sp==='ash_hound',ice=b.sp==='snow_wolf';
    const roll=GX.rng(197+variant*109+(fox?19:ice?38:ash?57:0));
    const coat=fox?[0xc64e1a,0xdc6423,0xac3f15][variant%3]:ash?0x392727:ice?0xd7e5ed:[0x786d60,0x665f58,0x938372,0x5c5857][variant%4];
    const hood=fox?0x9e3013:ice?0x829eb7:ash?0x201d26:0x3c3938;
    const dorsal=fox?0xbb4212:ash?0x15131b:ice?0x9eb9d2:0x484643;
    const warm=fox?0xef8231:ice?0xe8f4ff:ash?0x673c2e:0xb4a18a;
    const bib=fox?0xffecd1:ice?0xffffff:ash?0x834127:0xe1d6bd;
    const mouth=0x21141a,nose=ice?0x253546:0x181517,ear=fox?0x4a2320:ash?0x8a321a:ice?0xb3acc2:0x7e574c;
    const light=ash?0xff5712:ice?0x59eaff:fox?0xe89920:0xf1b646;
    const geo={},finish=(key,a)=>geo[key]=a.finish();
    const animal=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92});
    animal.userData.grain=2.2;
    animal.onBeforeCompile=sh=>{
      sh.vertexShader='attribute float shine; varying float vCanid;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCanid=shine;');
      sh.fragmentShader='varying float vCanid;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vCanid*diffuseColor.rgb;')
    };
    animal.customProgramCacheKey=()=>'canid-hide-1';
    // Trunk in half-width, half-height and one full body length.
    const rump=builder(roll),ridge=builder(roll);
    const spine=[[-.52,.02,.12,.11],[-.48,.59,.61,-.37],[-.415,.89,.79,-.79],[-.32,1,.91,-.88],[-.23,.87,.93,-.57],[-.14,.79,.93,-.48],[-.04,.86,.97,-.64],[.095,.99,1.05,-.93],[.212,1.09,1.12,-1.07],[.32,1.075,1.15,-1.11],[.427,.89,.96,-.86],[.5,.61,.74,-.61],[.54,.22,.44,-.21],[.55,.02,.1,.08]];
    function flank(u,v,z){
      if(v<-.46+.14*sin(z*12))return v<-.63?bib:warm;
      if(v>.55-.13*cos(z*12))return dorsal;
      if(v>.19+.12*cos(z*10))return fox?coat:hood;
      return v<-.29?warm:coat
    }
    rump.shell(spine,18,flank);
    for(const side of [-1,1]){
      rump.oval(.62*side,-.23,.335,.47,.93,.135,coat,.14*side,11,7);
      rump.oval(.55*side,-.215,-.331,.49,.81,.126,coat,-.14*side,11,7)
    }
    ridge.comb(spine,1010,flank,(x,y,z)=>[x*.157,y*.13-.13,-.038-.079*roll()],.30);
    // Mineral crests and cooling fissures interrupt the coats of both variants.
    if(ice||ash){
      for(let j=0;j<14;j++){
        const z=.445-j*.063,scale=(1-j*.047)*(.58+.72*roll()),y=1.1-(.42-z)*.37;
        for(const side of [-1,1]){
          const shine=ice?0xa5def3:0x292733;
          const tip=[side*(.27+.47*roll()),y+scale*(.13+roll()*.43),z-(.106+.07*roll())*scale];
          const keel=[side*.34,y+.028,z-.067];
          const flank=[side*(.6+.19*roll()),y-.17,z-.074];
          const root=[side*.21,y-.17,z+.055];
          const outside=[side*.52,y-.18,z+.031];
          rump.patch(flank,root,tip,shine,.82);
          rump.patch(root,keel,tip,ice?0xe5fbff:0x413039,1.08,.05);
          rump.patch(keel,flank,tip,hood,1);
          rump.patch(outside,flank,tip,ice?0x8eb7d2:0x1b1920);
          rump.patch(outside,root,tip,shine,.85);
          if(ash&&j<11&&roll()>.25){
            const trace=[[side*.27,y+.047,z+.02],[side*.69,y-.16,z-.02],[side*.87,y-.3,z+.012],[side*(.94+.19*roll()),y-.6,z-.05],[side*1.03,y-.6-.73*roll(),z-.13*roll()]];
            for(let k=1;k<trace.length;k++){
              const a=trace[k-1],c=trace[k];
              rump.patch(a,c,[a[0],a[1]+.068,a[2]+.018],0xff5310,1,2.5)
            }
          }
        }
      }
    }
    finish('trunk',rump);finish('coat',ridge);
    // The neck bridges shoulders to poll. Its centerline may lengthen
    // toward a bite target without stretching the skull or the whiskers.
    const collar=builder(roll),locks=builder(roll);
    const sections=[[-.35,.43,.37,-.27],[-.17,.99,.78,-.88],[.08,1.23,.91,-1.11],[.29,1.18,.94,-1.24],[.51,1.08,.93,-1.18],[.72,.91,.84,-1.06],[.9,.83,.72,-.88],[1.14,.49,.58,-.51],[1.19,.03,0,-.03]];
    const throat=(x,y,z)=>y<-.24+z*.13?bib:y>.55?dorsal:y<.1?warm:coat;
    collar.shell(sections,16,throat);
    locks.comb(sections,550,throat,(u,v)=>[u*.31,v*.31-.27,-.32],.395);
    for(const s of [-1,1])for(let i=0;i<12;i++){
      const t=i/11,y=sin(t*PI*1.13-.4),x=s*cos(t*PI*1.13-.4);
      locks.spike([x*.71,y*.72,.63],[x*1.32,y*1.27-.17,.01+roll()*.18],.2,.002,y>.35?hood:y<-.32?bib:coat,4,0,y>.35?coat:warm);
    }
    finish('scruff',collar);finish('ruff',locks);

    const skull=builder(roll),eyes=builder(roll),jaw=builder(roll),cheeks=builder(roll);
    const face=[[-1,.05,.32,.25],[-.66,.88,.99,-.47],[-.36,1.18,1.17,-.79],[-.08,1.28,1.29,-.94],[.31,1.24,1.23,-.98],[.67,1.12,1.11,-.86],[1.01,.906,.923,-.699],[1.245,.73,.672,-.575],[1.485,.58,.435,-.494],[1.84,.529,.345,-.505],[2.14,.478,.301,-.51],[2.56,.462,.248,-.483],[2.767,.383,.174,-.394],[2.90,.227,.083,-.29],[2.962,.02,-.09,-.1]];
    const shade=(u,v,z)=>v<-.13?bib:v<.09&&z<1.25?warm:(z>1.6&&v<.44)?warm:v>.71&&z<1.33?dorsal:coat;
    skull.shell(face,18,shade);
    cheeks.comb(face.slice(0,8),286,shade,(u,v)=>[u*.35,v*.19-.23,-.61],.46);
    skull.oval(0,.042,2.79,.374,.266,.299,nose,0,12,7);
    skull.oval(0,.153,2.884,.292,.099,.17,ice?0x4c5b68:0x3d3030);
    skull.spike([0,.085,3.07],[0,-.25,3.012],.015,.019,0x0d090b);
    // Hinge at the cheek, with canine teeth inside the lip on either side.
    jaw.oval(0,-.114,.875,.407,.185,1.02,bib,0,10,6);
    jaw.oval(0,.022,.98,.414,.112,.918,mouth);
    jaw.oval(0,.103,1.001,.276,.063,.679,ash?0xc93d1d:0xb86367);
    jaw.oval(0,-.102,1.658,.301,.137,.27,hood);
    for(const s of [-1,1]){
      skull.oval(s*.211,.032,3.004,.102,.077,.056,0x090809,s*.22);
      skull.oval(s*.177,-.244,2.45,.298,.248,.413,bib);
      skull.oval(s*.205,-.438,2.157,.287,.076,.646,mouth,s*.041);
      skull.spike([s*.331,-.454,2.36],[s*.321,-.725,2.315],.084,.006,0xffe8bd,7);
      jaw.spike([s*.271,.04,1.705],[s*.304,.247,1.698],.063,.005,0xffedd0,6);
      for(let j=0;j<3;j++)jaw.spike([s*.34,.07,.9+j*.175],[s*.34,.186,.9+j*.175],.055,.006,0xf0d9b9,5);
      // Dark wing-shaped eye mask, pale cheek saddle, bright glint.
      skull.oval(s*.683,.313,1.038,.353,.214,.153,hood,s*.54);
      skull.oval(s*.683,.555,.975,.366,.115,.153,ash?0xb43d17:warm,s*.46);
      skull.oval(s*.755,-.04,.866,.335,.167,.132,bib,s*.36);
      skull.spike([s*.445,.181,1.286],[s*.31,-.023,1.621],.076,.004,hood,6);
      eyes.oval(s*.698,0,1.19,.226,.129,.108,nose,s*.37,10);
      eyes.oval(s*.68,.004,1.267,.136,.103,.069,light,s*.27,8,6,ash?2.9:ice?1.16:.24);
      eyes.oval(s*.669,.01,1.321,fox?.027:.048,.084,.037,0x120d08);
      eyes.oval(s*.637,.05,1.357,.024,.023,.014,0xffffff,0,6,4,1);
      for(let i=0;i<5;i++){
        const x=s*(.445+.02*roll()),y=-.175-.159*roll(),z=2.17+.37*roll();
        cheeks.oval(x,y,z,.028,.023,.027,hood,0,5,3);
        cheeks.spike([x,y,z],[s*(.94+.18*roll()),y-.07-i*.043,z-.18-.39*roll()],.013,.002,bib,3)
      }
      for(let j=0;j<7;j++){
        const t=j/6;
        skull.spike([s*.881,.42-1.007*t,.277],[s*(1.48+.152*sin(4*t)),.474-1.5*t,-.617+.211*roll()],.352,.004,t<.36?coat:bib,5,0,t<.32?hood:warm)
      }
      const a=builder(roll),black=fox?0x302024:hood;
      const rim=[[-.56,0,0],[-.41,.68,-.08],[0,1.32,-.18],[.159,1.11,-.14],[.445,.56,-.068],[.55,0,0]];
      for(let j=0;j<rim.length-1;j++){
        const p=rim[j],q=rim[j+1];
        const lower=p[1]<.64&&q[1]<.64;
        a.patch(p,q,[0,.365,-.423],lower?coat:black);
        a.patch(q,p,[0,.168,.151],black);
        const inside=([x,y,z])=>[x*.69,.083+y*.764,z*.723+.081];
        a.patch(inside(q),inside(p),[0,.286,.23],ear,.89);
      }
      for(let j=0;j<18;j++){
        const x=(roll()-.5)*.67;
        a.spike([x,.034,.096],[x*.48,.28+roll()*.31,.218],.065,.003,roll()>.5?bib:warm,3);
      }
      if(ash)a.spike([0,.3,-.04],[0,1.326,-.194],.143,.01,0xff7c1a,6,1.18);
      finish('ear'+s,a);
      if(ice||ash){
        const main=ice?0xb7ecf9:0x333033,vein=ice?0xd8feff:0xff5312;
        for(let j=0;j<4;j++){
          const x=s*(.397+.193*j),y=1.18-.19*j,z=.402-j*.122;
          const tip=[x+s*(.218+.075*j),y+.43+.12*roll(),z-1.1+roll()*.32];
          cheeks.spike([x,y-.36,z],tip,.222,.003,main,5,.06,ice?0xf4ffff:0x12101a);
          cheeks.spike([x+s*.15,y-.31,z+.036],tip,.053,.001,vein,4,ash?2:.53);
        }
        if(ash)for(let j=0;j<3;j++){
          const z=.298+j*.32,x=s*(.93-.09*j);
          skull.spike([x,.68,z],[x+s*.24,.49,z-.45],.058,.008,0xff5314,4,1.52);
        }
      }
    }
    finish('face',skull);finish('lashes',eyes);finish('jaw',jaw);finish('cheeks',cheeks);
    // Each link overlaps its neighbour; the root follows the rump while
    // the tip responds several frames later.
    const links=4;
    for(let i=0;i<links;i++){
      const m=builder(roll),w=[.66,.98,1.03,.83][i],h=[.894,1,.914,.031][i];
      const stripe=[[i===links-1?-1.3:-1.14,h*.038,h*.04,-h*.04],[-.995,h,h,-h],[-.64,w,w,-w],[-.12,w*.982,w*.982,-w*.982],[.204,w*.46,w*.46,-w*.46],[.238,.012,.011,-.011]];
      const coloration=(x,y,z)=>(i===3&&z<-.37)?fox||ice?bib:hood:y>.17?dorsal:y<-.45?warm:coat;
      m.shell(stripe,10,coloration);
      m.comb(stripe,172,coloration,(x,y)=>[x*.25,y*.22,-.618],.387);
      if(ash)for(const s of [-1,1])m.spike([s*.5,.45,-.25],[s*.784,.914,-.89],.22,.007,0xff5a12,5,1.2);
      finish('link'+i,m)
    }
    return {geo,animal,coat,bib,refs:0};
  }

  function make(b){
    const D=b.D,fox=b.sp==='fox',ash=b.sp==='ash_hound',ice=b.sp==='snow_wolf',key=b.sp+'/'+(b.seed%D.cols.length);
    let kit=bind.get(key);
    if(!kit)bind.set(key,kit=create(b,b.seed%D.cols.length));
    kit.refs++;
    const root=new T.Group();root.name='Wilderness - '+b.sp;
    const add=(name,parent=root)=>{
      const m=new T.Mesh(kit.geo[name],kit.animal);
      m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m
    };
    const trunk=add('trunk'),coat=add('coat',trunk),neck=add('scruff'),ruff=add('ruff',neck);
    trunk.scale.set(D.bw,D.bh,D.len);
    const head=add('face'),eyes=add('lashes',head),jaw=add('jaw',head),tufts=add('cheeks',head);
    eyes.position.set(0,.3,0);jaw.position.set(0,-.505,.876);
    const young=1-(b.ag??1);
    const skullSize=fox?1.02:ice?1.056:ash?1.061:1;
    head.scale.set(D.headR*skullSize,D.headR*skullSize,D.headL/3);
    const ears=[-1,1].map(side=>{
      const e=add('ear'+side,head);e.position.set(side*.72,.724,-.008);
      const u=fox?1.25:1;
      e.scale.set(u,u*(1+.15*young),1);return e
    });
    const base=new T.Group();root.add(base);
    const links=[];
    const tailScale=(fox?1.27:ash?.9:1)*D.tailL/4;
    for(let i=0;i<4;i++){
      const frame=new T.Group();
      (links[i-1]?.frame||base).add(frame);
      if(i)frame.position.z=-tailScale*.91;
      const tuft=add('link'+i,frame),r=D.bw*(ash?.372:fox?.887:.614);
      tuft.scale.set(r,r,tailScale);
      links.push({frame,yaw:0,pitch:0})
    }
    const dir=new V(),off=new V(0,D.bh*.43,-D.len*.459);
    const phase=(b.seed%313)*.7721;
    let warm=false,lastYaw=0,released=false,nearPrev;
    function update(f,dt){
      const t=f.time,sp=f.speed,run=f.run,ph=f.phase,rest=1-min(1,sp*1.6),live=1-(b.fall||0);
      const bite=f.bite*live,alert=(b.sleeping?.05:1)*live,slow=t*1.37+phase,breath=sin(t*3.6+phase);
      trunk.position.copy(f.body);trunk.quaternion.copy(f.rotation);
      trunk.scale.set(D.bw*(1+live*breath*.019),D.bh*(1+live*breath*.013),D.len);
      const attn=rest*alert*(1-bite)*(1-f.graze);
      neck.position.copy(f.neck);
      dir.subVectors(f.skull,f.neck);
      const len=dir.length();
      neck.scale.set(D.bw*.896,D.bh*.885,max(.003,len));
      neck.quaternion.setFromUnitVectors(forward,dir.normalize());
      head.position.copy(f.skull);
      dir.subVectors(f.nose,f.skull).normalize();
      head.quaternion.setFromUnitVectors(forward,dir);
      head.rotateY(attn*(sin(slow*.704)*.23+.24*sin(slow*.47))+.03*run*sin(ph));
      head.rotateX((.034*breath+.034*sin(ph)*run)*live-.124*bite);
      head.rotateZ(.069*attn*sin(slow*.737));
      const wink=abs(((t+phase)%(3.167+phase*.001))-.14);
      eyes.scale.y=(b.sleeping||b.fall>.58)?.025:Math.min(1,.02+wink*12);
      jaw.rotation.x=-.053+live*(.147*run+.022*breath+.043*alert*max(0,sin(slow*.57))+.655*bite);
      for(let i=0;i<2;i++){
        const s=i?1:-1,tick=alert*max(0,sin(slow*(i?1.13:1.41)))**22;
        ears[i].rotation.set(-.184-.38*run-.72*bite-.15*tick,s*(.176+.45*tick+.083*alert*sin(slow+s)),s*(-.26-.15*run-.18*bite))
      }
      base.position.copy(off).applyQuaternion(f.rotation).add(f.body);
      const step=min(.12,max(.0001,dt||0)),turn=warm?max(-.61,min(.61,Math.atan2(sin(b.rYaw-lastYaw),cos(b.rYaw-lastYaw))*.083/step)):0;
      lastYaw=b.rYaw;
      for(let i=0;i<4;i++){
        const link=links[i],w=t*(fox?2.71:2.27)+phase-i*.57;
        const next=(i===0?.228:.107)*sin(w)*alert-.51*turn*live+.054*run*sin(ph-i*.55);
        const angle=i===0?(-.634+.47*run+.156*sin(w)*alert+(b.sleeping?.348:0)):i===1?-.264+.24*run:i===2?.169+.084*cos(w)*alert:.29+.063*cos(w)*alert;
        const k=warm?1-exp(-(f.near?16-i*2:34)*step):1;
        link.yaw+=k*(next-link.yaw);
        link.pitch+=k*(angle-link.pitch);
        link.frame.rotation.set(link.pitch,link.yaw,0)
      }
      warm=true;
      if(f.near!==nearPrev){
        nearPrev=f.near;coat.visible=ruff.visible=tufts.visible=f.near;
        for(const m of [eyes,jaw,...ears])m.castShadow=!!f.near
      }
    }
    return {root,update,legColor:ash?0x34212a:kit.coat,sockColor:fox?0x291e1c:ice?0xe9faff:ash?0x19151e:kit.bib,
      dispose(){
        if(released)return;released=true;
        if(!--kit.refs){
          bind.delete(key);
          for(const g of Object.values(kit.geo))g.dispose();
          kit.animal.dispose()
        }
      }}
  }
  return {make};
})();

