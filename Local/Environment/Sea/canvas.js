// The canvas lives in the moving frame of its own yard or boom.
const Sailmaker=(()=>{
  const T=THREE,{sin,cos,PI,min,max,abs,sqrt,atan2}=Math,tau=2*PI;
  const fleet=new Map(),patterns=new Map();
  let enabled=false;
  const sat=v=>min(1,max(0,v));
  const smooth=v=>(v=sat(v),v*v*(3-2*v));

  // Painted canvas is shared across boats. The bolt seams, brass grommets,
  // faded patches and loose fibres are baked into the mipmapped cloth.
  function clothMap(type){
    if(patterns.has(type))return patterns.get(type);
    const flag=type.includes('flag'),fore=type==='main'||type==='jib',red=fore||type==='flag-red';
    const base=red?'#9d3930':'#105354',dark=red?'#5d2425':'#103538',gold='#e5ad56',hi='#ffe4a0';
    const w=fore?448:flag?448:768,h=fore?768:flag?188:400;
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;const c=canvas.getContext('2d'),rng=GX.rng(973373+w+h*3);
    function line(points,color,thick=0,close=false){
      c.beginPath();for(let i=0;i<points.length;i+=2)c[i?'lineTo':'moveTo'](points[i],points[i+1]);
      if(close)c.closePath();
      if(thick){c.strokeStyle=color;c.lineWidth=thick;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    }
    function disk(x,y,r,color,w=0){
      c.beginPath();c.arc(x,y,r,0,tau);
      if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    }
    function rose(x,y,r){
      c.save();c.translate(x,y);c.scale(r/100,r/100);
      disk(0,0,62,dark);disk(0,0,58,base);disk(0,0,54,gold,3);
      for(let i=0;i<32;i++){
        c.rotate(PI/16);const major=i%4===3;
        line([0,57,0,major?74:64],dark,major?4:1.65);
        if(i%4===1)disk(0,68,3.7,gold);
      }
      for(const n of [1,0])for(let i=0;i<4;i++){
        c.save();c.rotate(i*PI/2+n*PI/4);const y=n?79:103;
        line([0,0,-14,-14,0,-y,14,-14],dark,8,true);
        line([0,0,-14,-14,0,-y,14,-14],gold);
        line([0,0,0,-y,14,-14],'#ae692d');c.restore();
      }
      disk(0,0,15,dark);disk(0,0,10,hi);disk(0,0,7,gold);c.restore()
    }
    function gull(x,y,r) {
      c.save();c.translate(x,y);c.scale(r/100,r/100);
      for(const sd of [-1,1]){
        c.save();c.scale(sd,1);
        line([-2,16,24,-12,47,-22,100,-24,60,-2,71,-1,41,13,53,14,20,31,0,46],dark);
        line([0,14,25,-9,55,-18,84,-20,48,-5,16,13,0,30],base);
        c.restore();
      }
      line([0,39,14,59,0,53,-14,59],dark);c.restore()
    }
    c.lineJoin='round';c.lineCap='round';c.fillStyle=flag?base:'#eadbb8';c.fillRect(0,0,w,h);
    if(flag){
      c.fillStyle=dark;c.fillRect(0,0,30,h);c.fillStyle=gold;c.fillRect(23,0,5,h);
      for(const y of [6,h-6])line([0,y,w,y],gold,8);
      for(const y of [16,h-16])line([0,y,w,y],hi,2);
      rose(124,94,75);
      for(const y of [66,94,122])line([220,y,380-abs(y-94)*2,y],gold,4);
    }else if(fore){
      // A single foot and two converging hems. The leech of the topsail
      // gets a wide dyed strip so a sailboat reads at play distance.
      const a=type==='jib'?-.078*w:0;
      line([a,0,w,h,0,h,a,0],base,48);
      line([a+14,0,w+1,h-2,16,h-15,a+14,0],gold,4);
      line([a+38,0,w-38,h-31,31,h-31,a+29,0],dark,4,true);
      for(let y=156;y<h-58;y+=106) {
        const mx=a+(w-a)*y/h;
        line([mx-10,y-7,mx-8,y+10,mx-16,y+7,mx-17,y-9],hi);
      }
      if(type==='main'){
        disk(156,475,101,gold,5);disk(156,475,89,'#e6a953');
        for(let i=0;i<24;i++){
          const a=i*PI/12;line([156+106*cos(a),475+106*sin(a),156+114*cos(a),475+114*sin(a)],'#bd7939',4);
        }
        gull(156,478,125);
        for(let i=0;i<3;i++){
          const y=625+18*i;
          line([54,y,114,y-7,163,y,222,y-6,302,y+1],i===0?base:gold,6)
        }
      }else{
        line([0,539,w,437,w,545,0,647],base);
        line([0,533,w,431],gold,7);line([0,657,w,555],dark,6);
        rose(125,565,55)
      }
    }else{
      const top=type==='top',central=type==='compass';
      c.fillStyle=base;c.fillRect(0,0,w,top?56:21);c.fillRect(0,h-(top?70:49),w,90);
      for(const x of [0,w-24])c.fillRect(x,0,24,h);
      for(const y of [11,h-11,top?45:23,top?h-57:h-39])line([0,y,w,y],gold,4);
      for(const x of [12,w-12])line([x,0,x,h],gold,4);
      for(const i of [-1,1]){
        c.save();if(i>0){c.translate(w,0);c.scale(-1,1)}
        line([0,0,98,0,0,92],base);line([0,h,0,h-113,123,h],base);
        line([21,h-80,84,h-27],gold,5);
        line([23,66,67,22],gold,4);
        for(const y of [16,h-17]){
          disk(18,y,10,'#503322');disk(18,y,8,gold);disk(18,y,5,dark);
        }
        if(central){
          line([74,176,228,183,250,193,179,199],base);
          line([122,206,231,211,213,220],gold);
        }else if(top){
          line([74,90,102,78,239,175,162,132],gold);
          line([79,314,368,239,382,276,366,281,234,281,284,265],base)
        }
        c.restore()
      }
      if(top){
        rose(w/2,193,125);
        for(let j=0;j<15;j++){
          const x=48+j*48;line([x,352,x+10,364,x,377,x-10,364],j%3===1?hi:gold)
        }
      }else if(central)rose(w/2,190,157);
      else{
        disk(w/2,167,98,gold);disk(w/2,167,108,'#bc803c',4);
        for(const sd of [-1,1]){
          c.save();c.translate(384,0);c.scale(sd,1);
          line([0,184,46,161,86,125,141,118,237,128,151,141,189,148,123,168,153,177,83,198,121,204,43,228,0,255],dark);
          line([4,193,91,137,203,128,106,153,31,197],base);
          c.restore()
        }
        for(let j=0;j<3;j++){
          const y=252+20*j;
          c.beginPath();c.moveTo(65,y+20);
          for(let i=0;i<5;i++)c.quadraticCurveTo(128+i*128,y+35,193+i*128,y);
          c.strokeStyle=j===2?gold:base;c.lineWidth=9-2*j;c.stroke();
        }
      }
    }
    const bolts=flag?4:fore?6:12;
    for(let i=0;i<bolts;i++){
      const x=(i+.5)*w/bolts;
      c.fillStyle=rng()<.5?'rgba(125,61,29,.069)':'rgba(255,247,211,.14)';
      c.fillRect(x-w/bolts/2,0,w/bolts,h);
      if(i===0)continue;
      const u=i*w/bolts;
      line([u,0,u,h],'rgba(72,36,22,.36)',2);
      line([u+1.5,0,u+1.5,h],'rgba(255,235,207,.5)',1.2);
      c.setLineDash([2,3]);line([u-3,0,u-3,h],'rgba(75,53,33,.57)',1);c.setLineDash([])
    }
    for(let i=1;i<=2;i++){
      const y=i*h/3;
      line([0,y,w,y],'rgba(91,48,26,.41)',1.7);
      line([0,y+2,w,y+2],'rgba(248,240,217,.50)',1);
      if(!flag&&!fore)for(let x=50;x<w-16;x+=64){
        disk(x,y,3.35,'#775933');disk(x,y,1.9,'#c8a578');
        line([x,y,x+rng()*4-2,y+11],'rgba(101,64,40,.66)',1.7);
      }
    }
    if(!flag)for(let i=0;i<140;i++){
      const x=rng()*w,y=rng()*h,r=1+rng()*8;
      c.fillStyle='rgba(88,58,33,.07)';c.fillRect(x,y,r*.5,r);
    }
    // Tile a small weave. Avoid downloading a large painted canvas from
    // the GPU for grain processing when a boat first comes into view.
    const weave=document.createElement('canvas');weave.width=weave.height=96;
    const fibres=weave.getContext('2d'),img=fibres.createImageData(96,96),d=img.data;
    for(let k=0;k<d.length;k+=4){
      const y=(k/4/96)|0,bias=(rng()-.5)*19+(k&4?3:-3)+(y&1?3:-3);
      d[k]=d[k+1]=d[k+2]=bias>0?255:0;d[k+3]=abs(bias)*1.65;
    }
    fibres.putImageData(img,0,0);c.fillStyle=c.createPattern(weave,'repeat');c.fillRect(0,0,w,h);
    const map=new T.CanvasTexture(canvas);map.anisotropy=4;map.encoding=T.sRGBEncoding;
    patterns.set(type,map);return map;
  }


  function grid(nx,ny,type){
    const geometry=new T.BufferGeometry(),size=(nx+1)*(ny+1);
    const position=new T.BufferAttribute(new Float32Array(size*3),3);
    const normal=new T.BufferAttribute(new Float32Array(size*3),3);
    const uv=new T.BufferAttribute(new Float32Array(size*2),2),idx=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,k=j*(nx+1)+i;
      uv.setXY(k,u,1-v);
      if(i<nx&&j<ny)idx.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);
    }
    position.setUsage(T.DynamicDrawUsage);uv.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('normal',normal);
    geometry.setAttribute('position',position);geometry.setAttribute('uv',uv);geometry.setIndex(idx);
    const mat=new T.MeshStandardMaterial({map:clothMap(type),roughness:.94,side:T.DoubleSide,
      emissiveMap:clothMap(type),emissive:0x34291c,transparent:!type.includes('flag')});
    return {nx,ny,type,geometry,position,normal,uv,mat}
  }

  // Adjacent warp and weft give the local surface normal directly. Reuse
  // the last open row at the point where the triangular jib converges.
  function surface(p){
    const {nx,ny,normal,position}=p,xyz=position.array,n=normal.array,stride=(nx+1)*3;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const k=j*stride+3*i,row=j===ny&&p.type==='jib'?k-stride:k;
      const a=i?row-3:row,b=i<nx?row+3:row,c=j?k-stride:k,d=j<ny?k+stride:k;
      const ux=xyz[b]-xyz[a],uy=xyz[b+1]-xyz[a+1],uz=xyz[b+2]-xyz[a+2];
      const vx=xyz[d]-xyz[c],vy=xyz[d+1]-xyz[c+1],vz=xyz[d+2]-xyz[c+2];
      const x=vy*uz-vz*uy,y=vz*ux-vx*uz,z=vx*uy-vy*ux;
      const len=1/sqrt(max(1e-16,x*x+y*y+z*z));
      n[k]=x*len;n[k+1]=y*len;n[k+2]=z*len
    }
    position.needsUpdate=normal.needsUpdate=true
  }

  // Unloaded points move linearly between these two positions as the helm
  // pays out canvas. Sample the game's actual attachment lines once.
  function rig(p,fn,slim){
    const {nx,ny,position,type}=p,n=position.count;
    const rest={f:0,p:0,q:0,fl:0,t:0},a=[0,0,0],b=[0,0,0];
    p.base=new Float32Array(n*3);p.span=new Float32Array(n*3);
    p.speed=new Float32Array(n);p.offset=new Float32Array(n);p.target=new Float32Array(n);
    p.shape=new Float32Array(n);p.loose=new Float32Array(n);p.relief=new Float32Array(n);
    p.roll=new Float32Array(n);p.full=new Float32Array(nx+1);p.knot=new Float32Array(nx+1);
    for(let i=0;i<=nx;i++){
      const u=i/nx,full=p.full[i]=sin(PI*u),knot=p.knot[i]=sin(PI*6*u)**2;
      for(let j=0;j<=ny;j++){
        const v=j/ny,k=j*(nx+1)+i;
        rest.f=0;fn(u,v,rest,a);rest.f=1;fn(u,v,rest,b);
        for(let l=0;l<3;l++){p.base[3*k+l]=a[l];p.span[3*k+l]=b[l]-a[l]}
        if(slim){
          p.shape[k]=full*(1-v)*sin(PI*v*.81);
          p.loose[k]=u*v*(1-v)*2.2;
          p.roll[k]=.081*sin(v*PI*4+.51*sin(19*u))+.03*sin(u*24);
          p.relief[k]=.032*sin(31*u)*full*sin(PI*v);
          p.uv.setX(k,type==='main'?u*(1-.985*v):u*(1-v)-.078*v);
        }else{
          p.shape[k]=full*sin(PI*v*.84);
          p.loose[k]=v*v*.65+v*.1;
          p.roll[k]=.095*sin(v*tau*1.39+knot*.8)+.08*knot;
          p.relief[k]=.018*sin(PI*v)*cos(24*PI*u)
        }
      }
    }
  }

  function build(boat) {
    const P=boat.boatParts,slim=boat.sp==='sailboat',pieces=[],mast=SH.SHIPS[boat.sp].masts;
    P.cloth.forEach(({parent,fn,rig:controls},index)=>{
      const m=index>>1,high=index%2,kind=slim?index?'jib':'main':high?'top':m===1?'compass':'wing';
      const part=grid(slim?14:high?18:30,slim?20:high?10:12,kind);
      part.phase=index*1.713+boat.seed%7;
      part.radius=mast[m][2];part.controls=controls;
      rig(part,fn,slim);
      const o=new T.Mesh(part.geometry,part.mat);
      o.userData.localCanvas=true;o.frustumCulled=false;o.castShadow=true;
      parent.add(o);part.mesh=o;pieces.push(part);
    });
    const pennant=grid(20,6,slim?'flag-red':'flag-teal');
    const flag=new T.Mesh(pennant.geometry,pennant.mat);flag.name='Ship pennant';
    flag.userData.localCanvas=true;flag.frustumCulled=false;flag.castShadow=true;
    flag.position.set(0,slim?13.45:20.48,mast[slim?0:1][1]);P.upper.add(flag);pennant.mesh=flag;
    const state={pieces,pennant,slim,P,stamp:-1};fleet.set(boat,state);return state;
  }

  // A damped membrane across each stretched panel. Displacement is normal
  // to the unloaded sheet. Lateral and vertical springs carry pressure to
  // adjacent nodes, while the yard and the corner hanks hold their position.
  function pose(p,S,delta,slim,first){
    const windX=S.ax,windZ=S.az;
    const {nx,ny,position,uv,offset,speed,phase,radius,type,base,span,target,shape,loose,roll,relief}=p;
    const width=nx+1,main=type==='main',open=smooth((S.f-.1)*3.2/.9),reef=1-open;
    // A fully bundled sail is tied off. Keep animating the pennant.
    if(S.f===.1&&p.tied)return;
    p.tied=S.f===.1;
    const force=slim?S.p:S.q,head=slim?abs(windX):abs(windZ);
    const shiver=min(1.5,S.fl*.56+.25*abs(slim?S.pv:S.qv));
    const t=S.t+phase,steps=max(1,Math.ceil(delta*60)),dt=delta/steps;
    const wind=.5+min(1,head*.057),pressure=force*(slim?.56:.79);
    // Cache pressure for all substeps in this frame. The target changes with
    // the boat's apparent wind, including gusts and the snap when tacking.
    if(p.tied){speed.fill(0);offset.fill(0)}
    else{
      for(let j=1;j<=ny;j++){
        const v=j/ny;
        for(let i=0;i<=nx;i++){
          const k=j*width+i,u=i/nx;
          const pulse=sin(6*u+2.11*t-4*v);
          const impact=shiver*loose[k]*sin(t*8-10*v+5*u+phase);
          target[k]=open*(pressure*shape[k]*(.68+.15*wind+.05*pulse)+.107*impact)
        }
      }
      if(first)offset.set(target);
      for(let step=0;step<steps;step++){
        for(let j=1;j<=ny;j++){
          for(let i=0;i<=nx;i++){
            const k=j*width+i,a=offset[k];
            const d=offset[k-width]+(j<ny?offset[k+width]:a)
              +(i?offset[k-1]:a)+(i<nx?offset[k+1]:a)-4*a;
            speed[k]+=(85*(target[k]-a)+148*d-12*speed[k])*dt
          }
        }
        for(let k=width;k<offset.length;k++)offset[k]+=speed[k]*dt;
      }
    }
    // Reveal the painted bolts from the yard down as the cloth drops.
    const reveal=slim?open:sat((S.f-.1)/.9),changeUV=p.lastOpen!==reveal;
    for(let j=0;j<=ny;j++){
      const v=j/ny,arch=sin(PI*v);
      const tv=slim?v*(.085+.915*open):1-v*(.074+.926*reveal);
      for(let i=0;i<=nx;i++){
        const u=i/nx,k=j*width+i,r=3*k,full=p.full[i];
        let x=base[r]+span[r]*S.f,y=base[r+1]+span[r+1]*S.f,z=base[r+2]+span[r+2]*S.f;
        if(slim){
          const flutter=sin(u*9-v*5+2*t)*shiver*.027;
          const foot=main?u:1-u;
          x+=(offset[k]+flutter*foot*v)*min(1,(1-v)*6,foot*8);
          x+=.13*force*full*arch*open+relief[k]+reef*roll[k];
          if(main){
            z-=open*.16*u*arch;
            y+=open*.048*u*full*cos(t+u*6);
          }
        }else{
          // Tightened buntlines gather a furled sail into separate scallops.
          const knot=p.knot[i],flutter=.021*shiver*sin(12*t+15*u-4*v);
          x+=.0028*windX*open*v*(1-full*.6);
          y+=reef*v*((1-knot)*.22-.035)+open*v*v*(.14*full+.054*knot+flutter);
          z+=offset[k]+reef*roll[k]+relief[k]+open*(.039*sin(u*15+t+2*v)*v+flutter*v*v);
          // A backed sail wraps around the spar. Spread that contact across
          // the adjacent panels so the cloth doesn't kink against the pole.
          if(abs(x)<1.6)z=max(z,radius+.033-.45*x*x);
        }
        if(changeUV)uv.setY(k,tv);
        position.setXYZ(k,x,y,z);
      }
    }
    if(changeUV){p.lastOpen=reveal;uv.needsUpdate=true}
    surface(p)
  }
  function stream(flag,dt,wx,wz,slim,t){
    const {position,nx,ny,mesh}=flag,len=slim?1.83:3.26,h=slim?.7:1.23;
    const strength=sat(Math.hypot(wx,wz)/13.7),target=atan2(-wz,wx);
    if(flag.yaw===undefined){flag.yaw=target;flag.rate=0;flag.tension=strength}
    const diff=target-flag.yaw;
    flag.rate+=(atan2(sin(diff),cos(diff))*(7+24*strength)-flag.rate*7.1)*dt;
    flag.yaw+=flag.rate*dt;mesh.rotation.y=flag.yaw;
    flag.tension+=(strength-flag.tension)*min(1,dt*4.6);
    const f=flag.tension;
    for(let j=0;j<=ny;j++){
      const v=j/ny,y=abs(2*v-1),notch=.73+.27*y;
      let x=.026,yp=-v*h,last=0;
      for(let i=0;i<=nx;i++){
        const u=i/nx,s=u*notch;
        const flap=s*(.09+.19*f)*len*sin(8*s-7.5*t+v*.5)*.44+.024*len*s*sin(16*s-12*t+v*3);
        if(i){
          const a=(1-f)*s*1.37,du=notch*len/nx,dl=flap-last;
          const r=sqrt(max(.11*du*du,du*du-dl*dl));
          x+=r*cos(a);yp-=r*sin(a);
        }
        last=flap;
        position.setXYZ(j*(nx+1)+i,x,yp+.072*f*s*sin(6*s-5*t+v*.75)*h,flap);
      }
    }
    surface(flag)
  }
  function release(boat){
    const state=fleet.get(boat);if(!state)return;
    const {pieces,pennant}=state;
    for(const p of [...pieces,pennant]){
      p.mesh.parent?.remove(p.mesh);
      p.geometry.dispose();p.mat.dispose();
    }
    fleet.delete(boat);
  }
  // Fade only the canvas between the local climber and the camera.
  const eye=new T.Vector3(),chest=new T.Vector3(),aim=new T.Vector3(),hit=new T.Vector3(),ray=new T.Ray();
  function obscures(p){
    p.mesh.worldToLocal(eye.copy(camera.position));
    p.mesh.worldToLocal(aim.copy(chest));
    p.geometry.computeBoundingBox();
    const box=p.geometry.boundingBox,dist=eye.distanceToSquared(aim);
    ray.set(eye,aim.sub(eye).normalize());
    return box.containsPoint(eye)||!!ray.intersectBox(box,hit)&&hit.distanceToSquared(eye)<dist
  }
  function update(boat){
    const P=boat.boatParts,S=P?.sailS;
    if(!enabled||!S||!P.liveSails||boat.gone)return;
    let state=fleet.get(boat);
    if(state&&state.P!==P){release(boat);state=null}
    if(!state)state=build(boat);
    const {pieces,pennant,slim}=state;
    if(!P.upper.visible||state.stamp===G.time)return;
    const first=state.stamp<0,dt=min(.05,max(.001,G.time-state.stamp));state.stamp=G.time;
    const deck=Net.deck,climbing=deck?.rope!=null&&Net.chars.get(deck.id)?.c===boat;
    if(climbing)boat.root.localToWorld(chest.set(deck.lx,SH.boatDeckY(boat.sp,deck.lvl,deck.lx,deck.lz,deck.rope)+.9,deck.lz));
    for(const p of pieces){
      pose(p,p.controls||S,dt,slim,first);
      const target=climbing&&obscures(p) ? .2 : P.sailMat.opacity;
      p.mat.opacity+=(target-p.mat.opacity)*(1-Math.exp(-dt*12));
      if(abs(p.mat.opacity-target)<.005)p.mat.opacity=target;
      p.mat.depthWrite=P.sailMat.depthWrite&&p.mat.opacity>.98;
      p.mesh.castShadow=p.mat.opacity>.85;
    }
    stream(pennant,dt,S.ax,S.az,slim,S.t)
  }
  const dispose=Beast.prototype.dispose;
  Beast.prototype.dispose=function(){if(fleet.has(this))release(this);return dispose.apply(this,arguments)};
  function enable(on){
    enabled=on;
    if(!on){
      for(const b of fleet.keys())release(b);
      for(const map of patterns.values())map.dispose();
      patterns.clear()
    }
  }
  return {enable,update};
})();

