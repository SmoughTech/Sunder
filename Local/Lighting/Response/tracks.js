// Local visual traces, never gameplay or stealth state. Read the posed
// contact points, including the Studio rig when it replaces the stock legs.
const Tracks = (() => {
  const T=THREE, {abs,sin,cos,max,min,hypot,atan2}=Math;
  const limit=208, tile=128;
  const BOOT=0, PLATE=1, SANDAL=2, WRAP=3, TIP=4, HOOF=5, COIL=6, PUFF=7;
  const SNOW=0, SAND=1, MUD=2, DUST=3;

  function atlas(){
    const c=document.createElement('canvas');
    c.width=4*tile;c.height=2*tile;
    const g=c.getContext('2d');
    g.fillStyle='#fff';
    function cell(k){
      g.setTransform(tile/100,0,0,tile/100,k%4*tile,(k>>2)*tile);
    }
    function pad(x,y,a,b,angle=0){
      g.beginPath();g.ellipse(x,y,a,b,angle,0,2*Math.PI);g.fill();
    }
    const path=d=>g.fill(new Path2D(d));
    // Upper row is a left last with a hollow instep on the medial side.
    // Mirror the UVs for the right foot. Keep a broad toe and separated heel
    // readable from above, with finer grooves for the closer camera.
    const leather='M14 32 C12 17 19 7 37 6 C61 4 79 14 84 27 Q89 40 75 57 L40 54 C37 45 17 45 14 32 Z';
    const heel='M32 68 Q55 64 76 68 L78 80 Q78 94 56 95 Q31 95 30 82 Z';
    function sole(id,front,back,grooves,waist){
      cell(id);
      const stamp=new Path2D(front+' '+back);
      g.save();
      g.globalAlpha=waist;
      path('M36 41 Q52 56 35 73 L75 75 Q71 60 81 44 Z');
      g.globalAlpha=1;
      g.fill(stamp);
      g.clip(stamp);
      g.globalCompositeOperation='destination-out';
      g.globalAlpha=.81;
      g.lineWidth=id===WRAP?2.4:3.55;
      g.lineJoin='round';
      g.stroke(new Path2D(grooves));
      g.restore();
    }
    sole(BOOT,leather,heel,
      'M20 17 L43 22 L76 17 M13 30 L47 35 L87 28 M22 42 L52 46 L86 40 M30 80 L55 77 L80 80',.10);
    sole(PLATE,
      'M11 32 L16 15 Q20 7 31 6 L58 7 Q73 8 80 18 L88 33 L78 57 L34 54 L28 46 Z',
      'M28 67 L78 67 L80 84 L70 94 L39 94 L27 85 Z',
      'M14 18 L83 20 M12 31 L89 33 M22 43 L86 46 M54 17 L55 55 M25 80 L84 80',.14);
    sole(SANDAL,leather,heel,
      'M10 21 Q47 27 88 21 M18 36 Q46 41 85 35 M32 78 Q54 82 80 78',.39);
    sole(WRAP,leather,heel,
      'M19 12 L87 25 M12 21 L86 36 M15 32 L82 46 M29 47 L87 55 M28 72 L82 81 M26 80 L74 89',.53);
    cell(TIP);
    pad(50,56,19,28);pad(39,29,6,16,-.27);pad(61,29,6,16,.27);
    cell(HOOF);
    path('M20 85 C-25 -18 125 -18 80 85 L67 78 C88 7 12 7 33 78 Z');
    path('M34 47 Q50 27 66 47 L50 73 Z');
    cell(COIL);
    const channel=g.createLinearGradient(0,0,100,0);
    for(const [x,a] of [[0,0],[.07,0],[.17,.99],[.26,.73],[.48,.54],[.68,.71],[.83,.93],[.94,0],[1,0]]){
      channel.addColorStop(x,'rgba(255,255,255,'+a+')');
    }
    g.fillStyle=channel;g.fillRect(0,5,100,90);
    cell(PUFF);
    let seed=7919;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let n=0;n<21;n++){
      const x=29+42*rand(),y=29+42*rand(),r=12+16*rand();
      const soft=g.createRadialGradient(x,y,0,x,y,r);
      soft.addColorStop(0,'rgba(255,255,255,.39)');soft.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=soft;pad(x,y,r,r);
    }
    // Break up the pressure inside a print. Mipmaps integrate the grain as
    // the camera pulls back so the tiny marks stay quiet in the distance.
    const data=g.getImageData(0,0,c.width,c.height);
    for(let i=3;i<data.data.length;i+=4)data.data[i]*=.81+.19*rand();
    g.putImageData(data,0,0);
    const map=new T.CanvasTexture(c);
    map.anisotropy=2;
    return map;
  }
  let mesh, pos, uv, stamp, cursor=0, count=0, until=0, clock=0, nextDust=0;
  let actor, seed, prevX, prevZ, rig, source, model, dirty=false;
  const last=[], temp=new T.Vector3(), toe=new T.Vector3();
  const frame={value:new T.Vector4()};
  function init(){
    const geo=new T.BufferGeometry(), idx=[];
    function attr(key,n){
      const a=new T.BufferAttribute(new Float32Array(limit*9*n),n);
      geo.setAttribute(key,a.setUsage(T.DynamicDrawUsage));
      return a;
    }
    pos=attr('position',3);uv=attr('uv',2);stamp=attr('aStep',4);
    // Nine samples per patch follow both halves of a terrain triangle.
    for(let i=0;i<limit*9;i+=9)for(let j=0;j<5;j++){
      if(j===2)continue;
      const k=i+j;idx.push(k,k+3,k+1,k+1,k+3,k+4);
    }
    geo.setIndex(idx);
    const mat=new T.ShaderMaterial({
      name:'Sunder · soil impressions',uniforms:{sheet:{value:atlas()},stepFrame:frame},
      depthWrite:false,transparent:true,toneMapped:false,
      polygonOffset:true,polygonOffsetFactor:-.65,polygonOffsetUnits:-1,
      vertexShader:`
        attribute vec4 aStep;
        uniform vec4 stepFrame;
        varying vec2 vUV;
        varying vec2 vMark;
        void main(){
          vUV=uv;
          float age=(stepFrame.x-aStep.x)/aStep.y;
          float opacity=aStep.w*(1.-smoothstep(.48,1.,age));
          vec4 p=modelViewMatrix*vec4(position,1.);
          if(aStep.z>2.5){
            vec3 drift=vec3(stepFrame.z,.25,stepFrame.w)*age;
            p.xyz+=mat3(modelViewMatrix)*drift;
            p.xy+=(uv*vec2(4.,2.)-vec2(3.5,.5))*vec2(-1.,1.)*(.34+1.05*age);
            opacity*=smoothstep(.0,.09,age)*(1.-.7*age);
          }
          vMark=vec2(aStep.z,opacity*(1.-smoothstep(38.,68.,-p.z)));
          gl_Position=projectionMatrix*p;
          if(age>=1.)gl_Position=vec4(2.,2.,2.,1.);
        }
      `,
      fragmentShader:`
        uniform sampler2D sheet;
        uniform vec4 stepFrame;
        varying vec2 vUV;
        varying vec2 vMark;
        void main(){
          float d=texture2D(sheet,vUV).a;
          float light=.37+.63*stepFrame.y;
          if(vMark.x>2.5){
            gl_FragColor=vec4(vec3(.91,.79,.60)*light,d*vMark.y);
          }else{
            // Sample the two banks of the print. The lip nearest the
            // compressed floor is dark, the exposed bevel catches light.
            vec2 offset=vec2(.005,.012);
            float a=texture2D(sheet,vUV-offset).a;
            float b=texture2D(sheet,vUV+offset).a;
            float core=.65*d+.175*(a+b);
            float edge=max(0.,a-d);
            vec3 dye=vMark.x<.5?vec3(.19,.26,.36):(vMark.x<1.5?vec3(.26,.17,.10):vec3(.08,.045,.027));
            float lip=max(0.,d-a),rim=edge*.76;
            dye*=1.25-.81*lip;
            gl_FragColor=vec4(mix(dye,vec3(1.,.99,.95),rim/(rim+core+.001))*light,
                              min(1.,core+rim+.35*lip)*vMark.y);
          }
        }
      `
    });
    mesh=new T.Mesh(geo,mat);
    mesh.name='Footfall';mesh.frustumCulled=false;mesh.renderOrder=0;
    mesh.visible=false;scene.add(mesh);
  }

  function mark(x,z,angle,side,w,len,tileId,kind,opacity,life){
    if(!mesh)init();
    const sn=sin(angle),cs=cos(angle),k=cursor*9;
    // Share the previous section's edge on turns so the belly leaves one
    // uninterrupted channel. An abrupt reversal starts a new section.
    const coil=tileId===COIL, head=last[0];
    const join=coil&&head.nx*cs-head.nz*sn>.6;
    for(let i=0;i<9;i++){
      const u=(i%3)*.5,v=(i/3|0)*.5;
      const a=(u-.5)*w,b=(v-.5)*len;
      const nx=join?head.nx*(1-v)+cs*v:cs;
      const nz=join?head.nz*(1-v)-sn*v:-sn;
      const px=x+nx*a+sn*b,pz=z+nz*a+cs*b;
      const y=GH(px,pz);
      pos.setXYZ(k+i,px,y+(kind===DUST?.115:.017),pz);
      // Local compaction varies from heel to toe and across the terrain.
      // Bake into the contact vertices so a planted mark never shimmers.
      const press=tileId<=WRAP?.96+.089*sin(px*9.3+pz*6.1)+.10*cos(pz*14.7-px*3.9):1;
      stamp.setXYZW(k+i,clock,life,kind,opacity*press);
      const su=.02+.96*(side<0&&kind!==DUST?1-u:u),sv=coil?.22+.56*v:.02+.96*v;
      uv.setXY(k+i,((tileId%4)+su)*.25,(1-(tileId>>2)+sv)*.5);
    }
    if(coil){head.nx=cs;head.nz=-sn}
    cursor=(cursor+1)%limit;count=min(limit,count+1);dirty=true;until=max(until,clock+life);
  }

  function contactPose(c,m){
    if(actor===c){source=c;model=m}
  }
  function hide(){
    if(mesh)mesh.visible=false;
    actor=rig=source=model=null;
    cursor=count=clock=until=nextDust=0;
    last.length=0;
  }
  function print(f,x,z,angle,side,w,len,shape,speed){
    if(!Number.isFinite(x+z+angle))return;
    const y=GH(x,z);
    if(y<=SH.WL+.02||SH.slopeAt(x,z)>.63)return;
    const id=SH.settlementAt(x,z,.6);
    if(id){
      const p=id==='town'?TOWN:FORTS_C.find(s=>s.id===id);
      if(p?.houses.some(h=>abs(x-h.cx)<h.w*.5+.2&&abs(z-h.cz)<h.d*.5+.2))return;
    }
    const biome=SH.BIOMES[SH.biomeAt(x,z)].id;
    const pressure=shape===COIL?.68:shape===TIP?.82:shape===PLATE?1.27:shape===BOOT?1.21:1;
    if(biome==='snow'||f.snow>.28){
      mark(x,z,angle,side,w,len,shape,SNOW,pressure*.58,12-6*Weather.snow);
    }else if(SH.sandAt(x,z)||biome==='tide'){
      mark(x,z,angle,side,w,len,shape,SAND,pressure*.56,8-4*f.rain);
    }else if(!id&&(biome==='swamp'||SH.clayAt(x,z)||f.wet>.36)){
      mark(x,z,angle,side,w,len,shape,MUD,pressure*(.46+.24*f.wet),6-3*f.rain);
    }else if(speed>2.85&&clock>nextDust&&f.wet<.21&&f.rain<.04&&f.snow<.1){
      const dry=id||biome==='ash'||biome==='badlands'||biome==='plains';
      if(!dry)return;
      const force=min(1,(speed-2.85)*.55)*(1-f.wet/.21);
      mark(x,z,angle,side,0,0,PUFF,DUST,(shape===HOOF?.54:.44)*force,.79);
      nextDust=clock+.115;
    }
  }

  // Read coordinates without touching object matrices, physics or the render
  // order. The HD hook can run before or after lighting on its first frame.
  function project(root,p){
    return temp.copy(p).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
  }
  function touch(f,i,x,z,h,a,side,w,len,shape,speed){
    const down=h<.029, prev=last[i];
    if(!prev){last[i]={x,z,down};return}
    if(down&&!prev.down){
      if(hypot(x-prev.x,z-prev.z)>.12)print(f,x,z,a,side,w,len,shape,speed);
      prev.x=x;prev.z=z;
    }
    if(h>.043||down)prev.down=down;
  }
  function contacts(f,c,m,speed){
    const mount=c.mountC||c.horse;
    if(mount){
      if(mount.sp!=='horse'||!mount.legs||mount.gone)return;
      if(globalThis.PlayEnvironment?.animalFrame?.(mount))return;
      for(let i=0;i<mount.legs.length;i++){
        const leg=mount.legs[i],p=leg.hoof?.position;
        if(!p)continue;
        const q=project(mount.root,p);
        touch(f,i,q.x,q.z,p.y,mount.rYaw,leg.side,.23,.255,HOOF,speed);
      }
      return;
    }
    const id=m?.id||c.race;
    if(m?.spider){
      const legs=m.spider.legs;
      for(let i=0;i<legs.length;i++){
        const leg=legs[i],p=leg.ik[6],q=project(m.root,p);
        const h=p.y-leg.stand[6].y-leg.shadow.position.y;
        touch(f,i,q.x,q.z,h,c.yaw+atan2(p.x,p.z),leg.sign,.15,.224,TIP,speed);
      }
    }else if(m?.coil){
      // The belly's load-bearing scute draws a continuous curved furrow.
      const q=project(m.root,m.coil.positions[93]);
      const prev=last[0];
      if(!prev){last[0]={x:q.x,z:q.z};return}
      const dx=q.x-prev.x,dz=q.z-prev.z,d=hypot(dx,dz);
      if(d<.135)return;
      if(d<1&&speed>.21){
        const n=Math.ceil(d/.23);
        for(let i=1;i<=n;i++){
          const u=(i-.5)/n;
          print(f,prev.x+dx*u,prev.z+dz*u,atan2(dx,dz),1,.42,d/n,COIL,speed);
        }
      }
      prev.x=q.x;prev.z=q.z;
    }else if(!['arachnid','gorgon','djinn'].includes(id)){
      // Project the visible shoe first, including Studio outfit overrides.
      // Every biped gets a boot-shaped print even with an empty feet slot.
      const rat=id==='rat-king',feet=m?.gear?.feet??c.equip?.feet??'';
      const shape=/sabatons$/.test(feet)?PLATE:feet==='sandals'?SANDAL:
        feet==='fiber_wraps'||feet==='rags'?WRAP:BOOT;
      const size=rat?1.05:clamp(c.sc*c.body.foot,.7,1.48);
      const width=rat?.23:.192*clamp(c.sc*Math.sqrt(c.body.foot*c.body.girth),.78,1.52);
      const base=rat?.067:.075*c.sc;
      const h0=GH(c.pos.x,c.pos.z);
      for(let i=0;i<2;i++){
        const k=i?'R':'L',side=i?-1:1,key='foot'+k;
        if(c.missingS?.has(key))continue;
        const foot=m?.c.segs[key],q=foot?project(m.root,foot.position):c.drawJ?.['ft'+k];
        if(!q)continue;
        // Studio biped feet run along local Y. Rat King's paws use Z.
        // Use their posed heading instead of the body yaw on a pivot.
        if(foot)toe.set(0,rat?0:1,rat?1:0).applyQuaternion(foot.quaternion).applyQuaternion(m.root.quaternion);
        else if(c.drawJ['to'+k])toe.subVectors(c.drawJ['to'+k],q);
        else toe.setScalar(0);
        const angle=toe.x*toe.x+toe.z*toe.z>.001?atan2(toe.x,toe.z):c.yaw+.16*side;
        const offset=rat?.045:.067*size;
        const x=q.x+sin(angle)*offset,z=q.z+cos(angle)*offset;
        const h=q.y-(c.gyS??h0)-base-clamp(GH(q.x,q.z)-h0,-.42,.42);
        touch(f,i,x,z,h,angle,side,width,.352*size,shape,speed);
      }
    }
  }

  function update(f){
    const c=f.actor,m=source===c?model:null;
    source=model=null;
    if(!c?.pos||c.gone||!Number.isFinite(c.pos.x+c.pos.z)){hide();return}
    const x=c.pos.x,z=c.pos.z;
    if(actor!==c||seed!==f.seed||hypot(prevX-x,prevZ-z)>2.7){
      hide();actor=c;seed=f.seed;
    }
    const speed=hypot(c.vel?.x||0,c.vel?.z||0);
    prevX=x;prevZ=z;
    clock+=f.dt;
    const key=c.mountC||c.horse||m?.id||c.race;
    if(key!==rig)last.length=0;
    rig=key;
    if(!c.alive||c.state!=='active'||c.sleeping||c.swimming||c.grab||c.frozen>0||
       c.hiddenFx||c.rollU>=0||c.climbU>=0||c.airY>.03||Net.deck||
       (!c.mountC&&abs(c.groundY-GH(x,z))>.09)){
      last.length=0;
    }else contacts(f,c,m,speed);
    if(!mesh)return;
    mesh.visible=clock<until;
    if(!mesh.visible){cursor=count=0;return}
    const wind=Weather.wind;
    frame.value.set(clock,f.day,wind.x*wind.k*.31,wind.z*wind.k*.31);
    if(dirty){
      pos.needsUpdate=uv.needsUpdate=stamp.needsUpdate=true;
      mesh.geometry.setDrawRange(0,count*24);
      dirty=false;
    }
  }
  return {update,hide,contactPose};
})();
