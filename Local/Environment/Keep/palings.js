// Keep the setting-out marks in the original placement preview. On the
// actual structure the inner rails and the outer stakes mark those sides.
const KeepPalings=(()=>{
  const T=THREE,{min,max,cos,sin,hypot,PI}=Math,tau=PI*2;
  const tar=0x36231e,oak=0x765037,dry=0xb57f47,sap=0xf0c581,
    bronze=0xb87b36,gold=0xf6ca6e,iron=0x343039,steel=0x605654,
    cord=0xb68e54,twist=0xe2b86e;
  const mill=()=>Craft.start({id:'paling'},{value:0});
  let grain=null,grainImage=null,users=0;
  // Mipmapped, split bark and elliptical knots. This is a shared linear
  // modulation texture, so the cut colours still come from the wood itself.
  function bark(){
    const c=document.createElement('canvas'),r=GX.rng(43783);
    c.width=256;c.height=512;
    const g=c.getContext('2d');
    g.fillStyle='#e8e6e3';g.fillRect(0,0,256,512);
    for(let i=0;i<740;i++){
      const x=r()*256,y=r()*512,d=5+234*r()**2,k=(.5-r())*5;
      const w=.32+3*r()**2;
      g.fillStyle=r()<.35?'rgba(255,250,231,.68)':'rgba(65,36,26,'+(.11+r()*.52)+')';
      for(const a of [y,y-512]){
        g.beginPath();g.moveTo(x,a);
        g.bezierCurveTo(x-w,a+.32*d,x+k,a+.53*d,x+k*2,a+d);
        g.lineTo(x+k*.8+w,a+.43*d);
        g.lineTo(x+1.4*w,a+.33*d);g.closePath();g.fill();
      }
    }
    for(let i=0;i<13;i++){
      const x=17+222*r(),y=28+445*r(),w=2+6*r(),rot=.25*(r()-.5);
      for(let k=3;k>0;k--){
        g.strokeStyle=k===1?'#53372b':'#af9381';g.lineWidth=k===1?1.6:.8;
        g.beginPath();g.ellipse(x,y,w*.48*k,w*.77*k,rot,0,tau);g.stroke()
      }
    }
    return c;
  }
  function woodTexture(){
    // Progress updates can tear down and recreate the last piece repeatedly.
    // Keep the baked image, but release its GPU texture when unused.
    const tex=new T.CanvasTexture(grainImage||(grainImage=bark()));
    tex.encoding=T.LinearEncoding;tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=2;return tex;
  }
  function paint(o){
    const mat=o.material;
    mat.map=grain||(grain=woodTexture());mat.roughness=.89;
    return o;
  }
  function finish(m,name){
    const o=m.mesh(name),geo=o.geometry,pos=geo.attributes.position.array,
      n=geo.attributes.normal.array,uv=new Float32Array(pos.length/3*2);
    // Project each cut without a polar seam around individual logs.
    for(let i=0,j=0;i<pos.length;i+=3){
      const x=pos[i],y=pos[i+1],z=pos[i+2];
      uv[j++]=x*n[i+2]-z*n[i]+n[i+1]*x;
      uv[j++]=(y+n[i+1]*z)*.41;
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    return paint(o);
  }
  // Retain only the immutable CPU arrays of up to three complete rings.
  // Fresh attributes give each instance separate renderer/disposal handles.
  // No materials, scene objects, GPU resources or actors enter the cache.
  const rings=new Map();
  function snapshot(o){
    const g=o.geometry;
    return {name:o.name,attributes:Object.entries(g.attributes).map(([k,a])=>
      [k,a.array,a.itemSize]),bounds:g.boundingSphere.clone()};
  }
  function restore(data){
    const o=mill().mesh(data.name),g=o.geometry;
    for(const [key,array,size] of data.attributes)
      g.setAttribute(key,new T.BufferAttribute(array,size));
    g.boundingSphere=data.bounds.clone();
    return paint(o);
  }
  function make(s,d,frac){
    if(!SH.BUILDS[s.type]?.pal||d.preview)return;
    const path=SH.palPath(s.type,d.bend),logs=path.logs,P=SH.PAL;
    const C=cos(d.rot||0),S=sin(d.rot||0),ins=d.ins||1,ring=!!SH.BUILDS[s.type].pal.ring;
    const ground=(x,z)=>GH(s.x+x*C+z*S,s.z-x*S+z*C)-(s.y||0);
    const root=new T.Group(),m=mill(),built=s.built;
    const rng=GX.rng(90147+Math.round(s.x*419+s.z*59));
    const gy=logs.map(a=>ground(a.x,a.z)),N=logs.length;
    const k=built?1:min(.999,max(0,frac||0));
    let pivot=null;
    root.name='Palisade';
    // Heights, including the two hinge posts, are part of the cache key.
    // This remains correct across world changes and even at a changed grade.
    const key=built&&ring?[s.x,s.z,ins,...gy,ground(path.gate[0],path.gate[1]),
      ground(path.gate[2],path.gate[3])].join(','):null;
    const cached=key&&rings.get(key);
    if(cached){
      rings.delete(key);rings.set(key,cached);
      const frame=new T.Group();
      frame.position.fromArray(cached.origin);frame.rotation.y=cached.yaw;
      pivot=new T.Group();pivot.add(restore(cached.leaf));frame.add(pivot);
      root.add(frame,restore(cached.wall));
      return fixture(root,s,pivot,built);
    }
    // A hewn point has a ragged bark edge and alternating planes of fresh
    // sapwood. Vary the crown but hold the rail, climb and collision heights.
    function post(i){
      const a=logs[i],x=a.x,z=a.z,y=gy[i],phase=rng()*tau;
      const tall=i%4===1,rad=(tall?.17:.151)+rng()*.009;
      const h=P.h+(tall?.046:-.11)+.17*(rng()-.5);
      const wood=[0x97643e,0x8a5233,0x9a6944,0x71503a,0x77513b,0x8f5f37][Math.floor(rng()*6)];
      const tip=[x+(rng()-.5)*.092,y+h+.32+rng()*.079,z+(rng()-.5)*.085];
      const count=8,raw=[],feet=[],rim=[];
      for(let j=0;j<count;j++){
        const angle=phase+tau*j/count,X=sin(angle),Z=cos(angle),r=rad*(.946+.097*rng());
        feet.push([x+X*(r+.016),y-P.sink,z+Z*(r+.016)]);
        rim.push([x+X*r,y+h-.115*rng(),z+Z*r]);
        raw.push([x+X*(r-.011),rim[j][1]+.054+.037*rng(),z+Z*(r-.011)]);
      }
      for(let j=0;j<count;j++){
        const l=(j+1)%count,f=.77+rng()*.34;
        m.face(feet[j],feet[l],rim[l],rim[j],wood,.46*f,0,2.68);
        m.face(rim[j],rim[l],raw[l],raw[j],j%3?dry:wood,f);
        m.tri(raw[j],raw[l],tip,j%3?sap:0xd79c61,f);
      }
      if(k<.72||!tall)return;
      // Layered circumferential lashings and a dark chafe strip.
      const y0=y+2.86,r=rad+.013;
      m.lathe(x,z,8,[[y0-.098,r-.01],[y0-.078,r,tar],[y0+.088,r],[y0+.098,r-.01]],tar,phase);
      for(const u of [-.042,.019,.072]){
        const b=y0+u;
        m.lathe(x,z,8,[[b-.022,r],[b-.005,r+.018,cord],[b+.016,r,twist]],cord,phase);
      }
      const point=(w,h,r)=>[x+a.nz*w+a.nx*ins*r,y0+h,z-a.nx*w+a.nz*ins*r];
      m.beam(point(-.054,-.108,-r),point(.058,.102,-r),.035,cord);
      m.beam(point(.06,-.095,-r),point(-.046,.079,-r),.035,twist);
    }
    const n=built?N:Math.floor(k*(path.gate&&!ring?.65:1.24)*N);
    const placed=i=>i<N&&i<n&&!logs[i].door;
    for(let i=0;i<N;i++)if(placed(i))post(i);
    // Walk the same curve used for the collision segments. Both rail ends
    // are sampled at their own grade to prevent floating ends on steep slopes.
    const at=(i,h,v,w=0)=>{
      const a=logs[i];return [a.x+ins*a.nx*v+a.nz*w,gy[i]+h,a.z+ins*a.nz*v-a.nx*w];
    };
    if(!built){
      for(let i=0;i<N;i+=4){
        const j=min(i+4,N-1);
        if(!placed(i))m.drum(gy[i]-.12,.75,.041,dry,5,logs[i].x,logs[i].z,.031);
        if(i!==j)m.beam(at(i,.535,0),at(j,.535,0),.016,twist);
      }
      const j=N-1;if(!placed(j))m.drum(gy[j]-.12,.75,.041,dry,5,logs[j].x,logs[j].z,.031);
    }
    if(k>.48){
      for(let i=0;i<N-1;){
        if(!placed(i)||!placed(i+1)){i++;continue}
        let j=i+1;while(j+1<N&&j-i<4&&placed(j+1))j++;
        for(const y of [.78,2.38]){
          const a=at(i,y,.189,-.128),b=at(j,y,.189,.128);
          m.beam(a,b,.11,oak,.174);
          m.beam(at(i,y+.083,.208,-.124),at(j,y+.083,.208,.124),.068,dry,.017);
          for(const p of [i,j]){
            m.beam(at(p,y-.115,.246),at(p,y+.115,.246),.076,iron,.032);
            m.beam(at(p,y,.257),at(p,y,.285),.043,bronze)
          }
        }
        if(j-i>2)m.beam(at(i,.86,.178),at(j,2.31,.178),.087,tar,.112);
        i=j;
      }
    }
    if(k>.78){
      for(let i=1;i<N;i+=3){
        if(!placed(i)||!placed(i-1))continue;
        const a=at(i,-.118,-.088),b=at(i,.707,-.912),p=at(i,.575,-.783);
        m.beam(a,p,.129,oak,.14,.75);m.beam(p,b,.106,sap,.104,.025);
        m.beam(at(i,.027,-.263,-.026),at(i,.111,-.309,.044),.153,tar,.068);
      }
    }
    if(path.gate){
      const [ax,az,bx,bz]=path.gate;
      const [x,z,q,t]=ins>0?[ax,az,bx,bz]:[bx,bz,ax,az];
      const base=ground(x,z),other=ground(q,t),h=max(base,other)+3.6;
      const w=hypot(q-x,t-z),c=(q-x)/w,v=(t-z)/w;
      const pt=(u,y,d)=>[x+u*c-v*d,y,z+u*v+c*d];
      const rise=ring?.75:0;
      if(k>=rise+.05){
        for(const [a,b,y] of [[x,z,base],[q,t,other]]){
          const top=y+(h-y+.28)*min(1,(k-rise)/(ring?.112:.27));
          m.lathe(a,b,8,[[y-.4,.222],[top-.09,.196,oak],[top,.165,dry],[top,0,sap]],oak,.32,0,.36);
          if(top<h)continue;
          for(const level of [y+.45,y+2.56,h-.196,h+.145]){
            m.lathe(a,b,8,[[level-.081,.198],[level-.065,.22,steel],[level+.065,.22,iron],[level+.08,.194,bronze]],iron,.32)
          }
          m.lathe(a,b,8,[[h+.276,.18],[h+.30,.181,steel],[h+.60,0,iron]],iron,.32);
        }
      }
      if(k>=(ring?.871:.35)){
        const lintel=(H,d,W,depth,end)=>m.beam(pt(-end,h+H,0),pt(w+end,h+H,0),W,d,depth);
        lintel(0,tar,.312,.263,.222);lintel(.137,dry,.323,.045,.24);
        for(const side of [-1,1]){
          const A=(X,Y,R)=>pt(w/2+X,h+Y,side*R);
          for(const X of [-.33,.33])m.beam(A(X,-.052,.157),A(X*2.1,-.052,.157),.037,bronze);
          // Wrought sunburst with projecting gilt rim on both faces.
          for(let i=0;i<8;i++){
            const a=i*PI*.25,b=a+PI*.25;
            const R=(r,d,t)=>A(r*cos(t),r*sin(t)+.019,d);
            m.tri(R(0,.192,a),R(.30,.192,a),R(.30,.192,b),iron);
            m.beam(R(.30,.19,a),R(.30,.19,b),.037,bronze);
            m.tri(R(.08,.222,a-.53),R(.216,.213,a),R(.08,.222,a+.53),gold);
            m.tri(R(0,.251,a),R(.09,.226,a),R(.09,.226,b),bronze);
          }
        }
      }
      if(k>=(ring?.9:.39)){
        const frame=new T.Group(),leaf=mill();
        frame.position.set(x,base,z);frame.rotation.y=Math.atan2(-v,c);
        pivot=new T.Group();frame.add(pivot);root.add(frame);
        const count=Math.round(w/.218),pw=(w-.28)/count;
        const limit=min(count,Math.ceil((k-(ring?.9:.39))/(ring?.1:.61)*count));
        for(let j=0;j<limit;j++){
          const u=.14+pw*(j+.5),top=3.19+.066*rng();
          leaf.box(u,(top+.035)/2,0,pw-.006,top-.035,.163,j%3?0x82452b:0x975c36);
          for(const side of [-1,1]){
            leaf.box(u-pw*.46,top/2,side*.083,.013,top-.06,.009,dry);
          }
          leaf.box(u,top+.004,0,pw-.009,.013,.164,sap);
        }
        if(built){
          for(const side of [-1,1]){
            for(const y of [.48,2.55]){
              leaf.box(w*.5,y,side*.118,w-.16,.214,.11,tar);
              leaf.box(w*.5,y,side*.181,w-.13,.126,.033,iron);
              leaf.box(w*.5,y+.056,side*.2,w-.11,.017,.018,steel);
              for(let j=0;j<=5;j++)leaf.box(.195+j*(w-.39)/5,y,side*.202,.045,.045,.034,bronze);
              const p=side*.195;
              leaf.lathe(.072,p,8,[[y-.197,.064],[y-.17,.084,bronze],[y-.128,.084],[y-.125,.065,iron],[y+.125,.065],[y+.128,.084,bronze],[y+.17,.084],[y+.197,.064,steel],[y+.197,0]],iron);
            }
            for(const dir of [-1,1]){
              const start=dir===1?.153:w-.153,end=w-start;
              leaf.beam([start,.582,side*.121],[end,2.452,side*.121],.079,dir>0?oak:dry,.125);
            }
            const x=w-.36;
            leaf.box(x,1.39,side*.193,.155,.28,.065,iron);
            leaf.box(x,1.44,side*.234,.083,.083,.078,bronze);
            const loop=t=>[x+.088*cos(t),1.343+.106*sin(t),side*.26];
            for(let j=0;j<10;j++)leaf.beam(loop(j*tau/10),loop((j+1)*tau/10),.024,bronze);
            leaf.box(w/2,1.493,side*.165,.225,.265,.052,iron);
            leaf.box(w/2,1.493,side*.201,.107,.118,.018,bronze);
          }
        }
        if(limit||built)pivot.add(finish(leaf,'Ironbound wicket'));
      }
    }
    const wall=finish(m,'Earthfast pales');
    root.add(wall);
    if(key&&pivot){
      if(rings.size===3)rings.delete(rings.keys().next().value);
      rings.set(key,{origin:pivot.parent.position.toArray(),yaw:pivot.parent.rotation.y,
        wall:snapshot(wall),leaf:snapshot(pivot.children[0])});
    }
    return fixture(root,s,pivot,built);
  }
  function fixture(root,s,pivot,built){
    users++;
    function update(){
      if(pivot&&built)pivot.rotation.y=s.doorAng??(s.open?-1.6:0);
    }
    update();
    let released=false;
    return {root,update,dispose(){
      if(released)return;released=true;
      root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
      if(!--users&&grain){grain.dispose();grain=null}
    }}
  }
  return {make};
})();
