// Cosmetic tracks from the visible Studio poses. No gameplay or network state.
const Tracks = (() => {
  const T=THREE, {abs,sin,cos,max,min,hypot,atan2}=Math;
  const limit=384, tile=128, cols=8, rows=4;
  const grid='vec2('+cols+'.0,'+rows+'.0)';
  const NONE=-1, BOOT=0, PLATE=1, SANDAL=2, WRAP=3, TIP=4, HOOF=5, COIL=6, PUFF=7;
  const BARE=8, BROAD=9, BONE=10, BONE_WRAP=11;
  // Open-toe rigs keep their own digits in front of each kind of sole.
  // Each group has the bare foot followed by boot, plate, sandal and wrap.
  const WEB=12, PAW=17, TALON=22, RAT=27;
  const SNOW=0, SAND=1, MUD=2, DUST=3;

  function atlas(){
    const c=document.createElement('canvas');
    c.width=cols*tile;c.height=rows*tile;
    const g=c.getContext('2d',{willReadFrequently:true});
    function cell(k){
      g.setTransform(tile/100,0,0,tile/100,k%cols*tile,Math.floor(k/cols)*tile);
      g.fillStyle='#fff';g.globalAlpha=1;
    }
    function pad(x,y,a,b,angle=0){
      g.beginPath();g.ellipse(x,y,a,b,angle,0,2*Math.PI);g.fill();
    }
    const path=d=>g.fill(new Path2D(d));
    // The first three soles use a left last with a hollow medial instep.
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
    // Cloth bands cross the instep without covering the toe pads or heel.
    function bands(){
      g.save();
      g.globalAlpha=.72;
      path('M24 41 L76 50 L73 73 L30 65 Z');
      g.globalCompositeOperation='destination-out';
      path('M10 40 L90 54 L90 57 L10 43 Z M10 50 L90 64 L90 67 L10 53 Z M10 60 L90 74 L90 77 L10 63 Z');
      g.restore();
    }
    for(const id of [BARE,BROAD,WRAP]){
      cell(id);
      const wide=id===BROAD;
      pad(21,14,10,8,-.28);pad(41,12,7.6,6.6);pad(57,14,6.5,5.8);
      pad(71,18,5.7,5.2);pad(83,23,5,4.7);
      path(wide?
        'M8 34 C12 21 57 19 84 31 C97 38 81 54 80 72 C80 102 24 102 24 79 Q38 55 23 49 Q6 45 8 34 Z':
        'M12 33 C21 19 59 21 82 31 C97 39 73 56 77 75 C82 99 33 101 32 80 C31 69 57 55 37 50 Q7 45 12 33 Z');
      if(id===WRAP)bands();
    }
    for(const id of [BONE,BONE_WRAP]){
      cell(id);
      pad(51,80,17,13,.26);
      for(let i=-2;i<=2;i++){
        const x=50+18*i,y=10+3*abs(i);
        pad(x,y,5.4,4);pad(50+16*i,y+11,5,4);
        pad(50+10*i,46,4,20,i*.26);
        pad(50+5*i,68,6,5);
      }
      if(id===BONE_WRAP)bands();
    }
    // The frog rig has four toes of unequal length with a thin web
    // between them. The discs and ribs press deeper than the membrane.
    function web(){
      g.globalAlpha=.49;
      path('M14 27 Q31 41 37 15 Q50 34 64 12 Q70 36 86 22 L68 55 L34 55 Z');
      g.globalAlpha=1;
      for(const [x,y] of [[15,25],[37,14],[64,11],[86,21]]){
        const dx=x-50;
        pad(x,y,7.4,5.7);
        pad(50+dx*.7,(y+53)*.5,4.3,hypot(dx*.6,53-y)*.5,atan2(dx*.6,53-y));
      }
    }
    function claws(id){
      for(let i=-2;i<=2;i++){
        const x=50+(id===RAT?19:17)*i,y=6+(id===PAW?3:2.2)*i*i;
        path(`M${x-3} ${y+9} l${3+i} -9 l${3-i} 9 Z`);
        if(id===PAW)pad(x,y+19,7.5,9.5,.17*i);
        else if(id===RAT){
          pad(x,y+13,4.7,4.2);
          pad(50+15*i,y+24,3.1,13,.31*i);
        }else{
          pad(x,y+14,6,5);
          pad(50+14*i,y+25,5.8,14,.23*i);
        }
      }
    }
    for(const id of [WEB,PAW,TALON,RAT])for(let gear=NONE;gear<=WRAP;gear++){
      cell(id+1+gear);
      // Reuse the leather, plate and sandal treads, shortened to the
      // metatarsals just like the open-toe shoes on the character.
      if(gear>=BOOT&&gear<=SANDAL){
        const inset=id===WEB?11:1;
        g.drawImage(c,gear*tile,0,tile,tile,inset,33,100-2*inset,66);
      }else{
        if(id===WEB){
          path('M27 47 Q50 36 73 47 C84 60 65 61 68 80 C69 98 33 99 32 81 C31 67 20 59 27 47 Z');
        }else if(id===PAW){
          path('M16 61 C15 54 31 49 39 38 Q50 31 61 38 C71 50 86 54 84 63 C81 80 61 67 50 68 C37 67 17 81 16 61 Z');
          pad(50,84,20,9);
        }else if(id===RAT){
          pad(50,47,31,12);pad(37,63,10,7);pad(63,63,10,7);pad(50,82,26,12);
        }else{
          pad(50,48,34,13);pad(50,79,23,15);
          g.globalAlpha=.57;pad(50,63,22,14);g.globalAlpha=1;
        }
        if(gear===WRAP)bands();
      }
      if(id===WEB)web();else claws(id);
    }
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
  let actor, seed, prevX, prevZ, dirty=false;
  const poses=new Map(), walkers=new Map(), temp=new T.Vector3(), toe=new T.Vector3();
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
            p.xy+=(fract(uv*${grid})-.5)*vec2(-1.,1.)*(.34+1.05*age);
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
            vec2 offset=vec2(.02,.024)/${grid};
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

  function mark(x,z,angle,side,w,len,tileId,kind,opacity,life,head){
    if(!mesh)init();
    const sn=sin(angle),cs=cos(angle),k=cursor*9;
    // Share the previous section's edge on turns so the belly leaves one
    // uninterrupted channel. An abrupt reversal starts a new section.
    const coil=tileId===COIL, foot=tileId<=WRAP||tileId>=BARE;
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
      const press=foot?.96+.089*sin(px*9.3+pz*6.1)+.10*cos(pz*14.7-px*3.9):1;
      stamp.setXYZW(k+i,clock,life,kind,opacity*press);
      const su=.02+.96*(side<0&&kind!==DUST?1-u:u),sv=coil?.22+.56*v:.02+.96*v;
      uv.setXY(k+i,(tileId%cols+su)/cols,1-(Math.floor(tileId/cols)+1-sv)/rows);
    }
    if(coil){head.nx=cs;head.nz=-sn}
    cursor=(cursor+1)%limit;count=min(limit,count+1);dirty=true;until=max(until,clock+life);
  }

  function contactPose(c,m){
    if(ResponseFX.frame.active)poses.set(c,m);
  }
  function reset(){
    if(mesh)mesh.visible=false;
    actor=null;
    cursor=count=clock=until=nextDust=0;
    walkers.clear();
  }
  function hide(){poses.clear();reset()}
  function print(f,x,z,angle,side,w,len,shape,speed,head){
    if(!Number.isFinite(x+z+angle))return;
    const y=GH(x,z);
    if(y<=SH.WL+.02||SH.slopeAt(x,z)>.63)return;
    const id=SH.settlementAt(x,z,.6);
    if(id){
      const p=id==='town'?TOWN:FORTS_C.find(s=>s.id===id);
      if(p?.houses.some(h=>abs(x-h.cx)<h.w*.5+.2&&abs(z-h.cz)<h.d*.5+.2))return;
    }
    const biome=SH.BIOMES[SH.biomeAt(x,z)].id;
    const tread=shape>=WEB?(shape-WEB)%5-1:shape;
    const pressure=shape===COIL?.68:shape===TIP?.82:tread===PLATE?1.27:tread===BOOT?1.21:1;
    if(biome==='snow'||f.snow>.28){
      if(f.snow>.28&&Catchment.covered(x,y,z))return;
      mark(x,z,angle,side,w,len,shape,SNOW,pressure*.58,12-6*Weather.snow,head);
    }else if(SH.sandAt(x,z)||biome==='tide'){
      mark(x,z,angle,side,w,len,shape,SAND,pressure*.56,8-4*f.rain,head);
    }else if(!id&&(biome==='swamp'||SH.clayAt(x,z)||f.wet>.36)){
      mark(x,z,angle,side,w,len,shape,MUD,pressure*(.46+.24*f.wet),6-3*f.rain,head);
    }else if(speed>2.85&&clock>nextDust&&f.wet<.21&&f.rain<.04&&f.snow<.1){
      const dry=id||biome==='ash'||biome==='badlands'||biome==='plains';
      if(!dry)return;
      const force=min(1,(speed-2.85)*.55)*(1-f.wet/.21);
      mark(x,z,angle,side,0,0,PUFF,DUST,(shape===HOOF?.54:.44)*force,.79);
      nextDust=clock+.115;
    }
  }

  // Read the current pose without forcing a matrix update for every avatar.
  function project(root,p){
    return temp.copy(p).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
  }
  function touch(f,last,i,x,z,h,a,side,w,len,shape,speed){
    const down=h<.029, prev=last[i];
    if(!prev){last[i]={x,z,down};return}
    if(down&&!prev.down){
      if(hypot(x-prev.x,z-prev.z)>.12)print(f,x,z,a,side,w,len,shape,speed);
      prev.x=x;prev.z=z;
    }
    if(h>.043||down)prev.down=down;
  }
  // Dimensions in the unscaled rig, including a margin for the raised rim.
  // Offsets run from the ankle towards the toes, not from the body origin.
  const natural={shape:BARE,w:.155,len:.31,offset:.068};
  const broad={shape:BROAD,w:.161,len:.323,offset:.078};
  const clawed={shape:TALON,w:.157,len:.354,offset:.091};
  const feetByModel={
    'dwarf-hd':broad,'halfling-hd':broad,'orc-hd':broad,
    'undead-hd':{shape:BONE,w:.175,len:.303,offset:.062},
    'frog-hd':{shape:WEB,w:.245,len:.346,offset:.101},
    'wolf-form-hd':{...clawed,shape:PAW},
    'reptilian-hd':clawed,'giant-hd':clawed,'troglodyte-hd':clawed,
    'rat-king':{shape:RAT,w:.225,len:.438,offset:.057}
  };
  const shoe={w:.2,len:.33,offset:.069};
  function treadFor(feet){
    if(!feet)return NONE;
    // A change of lining preserves the sole fitted to the underlying boot.
    feet=SH.ITEMS[feet]?.base||feet;
    if(feet==='boots')return BOOT;
    if(feet.endsWith('sabatons'))return PLATE;
    if(feet==='sandals')return SANDAL;
    if(feet==='fiber_wraps'||feet==='rags')return WRAP;
    return NONE;
  }
  function shapeFor(bare,gear){
    if(gear===NONE)return bare;
    if(bare>=WEB)return bare+1+gear;
    if(gear===WRAP&&bare===BONE)return BONE_WRAP;
    return gear;
  }
  function contacts(f,c,m,last,h0){
    const speed=hypot(c.vel.x,c.vel.z);
    // A centaur's animated hooves move independently of the simulation
    // joints. Its equipment rings the hoof wall, leaving the sole exposed.
    const horse=m.c?.horse;
    if(horse){
      toe.set(0,0,1).applyQuaternion(horse.root.quaternion).applyQuaternion(m.root.quaternion);
      const angle=atan2(toe.x,toe.z);
      for(let i=0;i<horse.legs.length;i++){
        const leg=horse.legs[i],p=leg.hoof.position;
        const q=project(m.root,project(horse.root,p));
        touch(f,last,i,q.x+.052*toe.x,q.z+.052*toe.z,p.y,angle,leg.side,.23,.255,HOOF,speed);
      }
      return;
    }
    if(m.spider){
      const legs=m.spider.legs;
      for(let i=0;i<legs.length;i++){
        const leg=legs[i],p=leg.ik[6],q=project(m.root,p);
        const h=p.y-leg.stand[6].y-leg.shadow.position.y;
        touch(f,last,i,q.x,q.z,h,c.yaw+atan2(p.x,p.z),leg.sign,.15,.224,TIP,speed);
      }
    }else if(m.coil){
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
          print(f,prev.x+dx*u,prev.z+dz*u,atan2(dx,dz),1,.42,d/n,COIL,speed,prev);
        }
      }
      prev.x=q.x;prev.z=q.z;
    }else if(m.id!=='djinn'&&!c.body.noLegs){
      const bare=feetByModel[m.id]||natural, rat=bare.shape===RAT;
      const gear=treadFor(m.gear?.feet??c.equip?.feet), open=bare.shape>=WEB;
      const shape=shapeFor(bare.shape,gear);
      const shod=gear>=BOOT&&gear<=SANDAL;
      const sole=shod&&!open?shoe:bare;
      const width=shod?max(shoe.w,sole.w):sole.w;
      const base=rat?.067:.075*c.sc;
      // PlayStride scales recovery height by leg length. Short legs can
      // complete a slow step without ever rising 43 mm off the ground.
      const lift=rat?1:clamp(m.c.segs.thighL?.scale.y||1,.5,1);
      for(let i=0;i<2;i++){
        const side=i?-1:1,key=i?'footR':'footL',foot=m.c.segs[key];
        if(!foot||!foot.visible||c.missingS?.has(key)){last[i]=null;continue}
        const q=project(m.root,foot.position);
        // Studio biped feet run along local Y. Rat King's paws use Z.
        toe.set(0,rat?0:1,rat?1:0).applyQuaternion(foot.quaternion).applyQuaternion(m.root.quaternion);
        const angle=toe.x*toe.x+toe.z*toe.z>.001?atan2(toe.x,toe.z):c.yaw+.16*side;
        const scale=rat?foot.scale.z:foot.scale.y,offset=sole.offset*scale;
        const x=q.x+sin(angle)*offset,z=q.z+cos(angle)*offset;
        const h=q.y-(c.gyS??h0)-base-clamp(GH(q.x,q.z)-h0,-.42,.42);
        touch(f,last,i,x,z,h/lift,angle,side,width*foot.scale.x,sole.len*scale,shape,speed);
      }
    }
  }

  function update(f){
    const player=f.actor;
    if(!player?.pos||player.gone||!Number.isFinite(player.pos.x+player.pos.z)){hide();return}
    const {x,z}=player.pos;
    if(actor!==player||seed!==f.seed||hypot(prevX-x,prevZ-z)>2.7){
      reset();actor=player;seed=f.seed;
    }
    prevX=x;prevZ=z;
    clock+=f.dt;
    // Only visible, posed actors enter this frame's queue. Discard stale
    // contact history on culls, teleports and form changes, but let tracks
    // already on the ground fade naturally when the wearer changes gear.
    for(const c of walkers.keys())if(!poses.has(c))walkers.delete(c);
    for(const [c,m] of poses){
      const {x,z}=c.pos;
      if(c.gone||c.fow||!c.alive||c.state!=='active'||c.sleeping||c.swimming||c.grab||c.frozen>0||
         c.hiddenFx||c.rollU>=0||c.climbU>=0||c.airY>.03||c.mountC||
         (c===player&&Net.deck)||!Number.isFinite(x+z)){
        walkers.delete(c);continue;
      }
      const ground=GH(x,z);
      if(abs(c.groundY-ground)>.09){walkers.delete(c);continue}
      let state=walkers.get(c);
      if(!state){state={last:[]};walkers.set(c,state)}
      if(state.rig!==m.id||hypot(state.x-x,state.z-z)>2.7)state.last.length=0;
      state.rig=m.id;state.x=x;state.z=z;
      contacts(f,c,m,state.last,ground);
    }
    poses.clear();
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
