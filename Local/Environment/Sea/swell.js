// Sea owns the clock, mesh, underwater view and day/night uniforms. Use the
// same four wave phases on the GPU, the hull probes and anything floating.
const OceanSurface=(()=>{
  const T=THREE,{max,min,abs,sin,cos,sqrt,floor}=Math;
  const clamp01=v=>min(1,max(0,v));
  function ease(a,b,x){const f=clamp01((x-a)/(b-a));return f*f*(3-2*f)}
  const N=256, origins=new T.Vector2(), drift=new T.Vector2();
  const boats=[null,null],bows=[new T.Vector4(),new T.Vector4()],sizes=[new T.Vector4(),new T.Vector4()];
  const u={seaChart:{value:null},seaGrain:{value:null},seaOrigin:{value:origins},
    seaSquall:{value:0},seaFlow:{value:drift},seaBow:{value:bows},seaSize:{value:sizes},seaBowCount:{value:0}};
  let active=false,attached=null,geometry,terrain,stamp;
  // Follow the mainland's seeded bays. Keep the still water and the old
  // river spectrum at the hearts of islands and large southern landmasses.
  function coast(x,seed){
    const k=min(ease(70,170,abs(x-SH.TC.x)),ease(70,170,abs(x-385)));
    return 488-k*(44*ease(.42,.78,SH.noise(x/130,7.7,seed+71))+16*SH.noise(x/41,3.3,seed+72));
  }
  function offshore(x,z,masses){
    for(const m of masses)if(x>m.x0&&x<m.x1&&z>m.z0&&z<m.z1){
      const q=SH.massQ(m,x,z);
      if(q<.89)return ease(.67,.89,q);
    }
    return 1;
  }
  function salt(x,z,land=SH.terrain()){
    if(z<415||!land)return 0;
    return z<520?ease(-2,15,z-coast(x,land.seed)):offshore(x,z,land.masses||[]);
  }
  function seaState(){return clamp01(((Weather.gust||1)-1)/1.5)}
  function height(x,z,t=Sea.t(),ignoreBoat){
    if(!Sea.on)return 0;
    const land=SH.terrain();
    if(!active||z<415||!land)return SH.waveH(x,z,t);
    const deep=SH.waterDepth(x,z),offshore=salt(x,z,land);
    if(!offshore)return SH.waveH(x,z,t);
    const storm=seaState();
    const fetch=(.33+.92*ease(469,1480,z))*ease(.37,5.96,deep)*(1.04+.09*storm);
    let h=SH.waveH(x,z,t,SH.waveSwell(x,z,deep)*(1-offshore)+fetch*offshore);
    const surf=(1-ease(.08,2.3,deep))*(.063+.053*storm);
    h+=offshore*surf*sin(1.45*t+deep*3.68+sin(x*.22+z*.11)*.73);
    for(let i=0;i<u.seaBowCount.value;i++){
      if(boats[i]===ignoreBoat)continue;
      const a=bows[i],b=sizes[i],px=x-a.x,pz=z-a.y;
      const s=abs(px*a.w-pz*a.z),y=b.x-px*a.z-pz*a.w;
      if(y< -1.5||y>1.48*b.x||s>b.y*2.5)continue;
      const w=(s-b.y*(.06+1.46*sqrt(max(0,y)/b.x)))/b.w;
      h+=offshore*b.z*Math.exp(-w*w)*ease(-1.35,.15,y)*(1-ease(.13,1.48,y/b.x));
    }
    return h;
  }

  // The signed first metre of water is sampled at the same grid as the
  // streamed ground. The foam edge can advance past the flat waterline.
  const bays=new Float32Array(N);
  function survey(x,z,land){
    if(terrain===land&&abs(x-origins.x-128)<12&&abs(z-origins.y-128)<12)return;
    if(!u.seaChart.value){
      const t=new T.DataTexture(new Uint8Array(N*N*4),N,N,T.RGBAFormat);
      t.magFilter=t.minFilter=T.LinearFilter;u.seaChart.value=t;
    }
    const tex=u.seaChart.value,data=tex.image.data;
    const x0=16*Math.round(x/16)-128,z0=16*Math.round(z/16)-128;
    const dx=x0-origins.x,dz=z0-origins.y;
    const reuse=terrain===land&&abs(dx)<N&&abs(dz)<N;
    const i0=max(0,-dx),i1=min(N,N-dx);
    const islands=(land.masses||[]).filter(m=>m.x1>x0&&m.x0<x0+N&&m.z1>z0&&m.z0<z0+N);
    if(z0<520)for(let i=0;i<N;i++)bays[i]=coast(x0+i,land.seed);
    for(let jj=0;jj<N;jj++){
      const j=dz<0?N-1-jj:jj;
      const b=z0+j;
      if(b<415){data.fill(0,j*N*4,(j+1)*N*4);continue}
      const copied=reuse&&j+dz>=0&&j+dz<N;
      if(copied)data.copyWithin(4*(j*N+i0),4*((j+dz)*N+dx+i0),4*((j+dz)*N+dx+i1));
      for(let i=0;i<N;i++){
        if(copied&&i===i0){i=i1-1;continue}
        const a=x0+i,k=4*(i+j*N),d=SH.waterDepth(a,b);
        data[k]=Math.round(255*clamp01((d+.64)/3.2));
        data[k+1]=Math.round(255*clamp01(d/13));
        const ocean=b<520?ease(-2,15,b-bays[i]):offshore(a,b,islands);
        data[k+2]=Math.round(255*ocean);data[k+3]=255;
      }
    }
    tex.needsUpdate=true;origins.set(x0,z0);terrain=land;
  }

  // A tileable directional spectrum, stored as slope, crest and foam noise.
  // Mipmaps suppress sparkling on the far side of the gameplay camera.
  function grain(){
    const a=new Float32Array(N*N),b=new Float32Array(N*N);
    const s=Float32Array.from({length:N},(_,i)=>sin(i*2*Math.PI/N));
    const rng=GX.rng(84017);
    for(let j=0;j<62;j++){
      const theta=rng()*Math.PI,k=2+34*rng()**1.55;
      const fx=Math.round(k*cos(theta)),fy=Math.round(k*sin(theta)),phase=floor(rng()*256);
      const v=j<39?a:b;
      for(let y=0;y<N;y++)for(let x=0;x<N;x++)
        v[y*N+x]+=s[(phase+fx*x+fy*y)&255]/k;
    }
    const out=new Uint8ClampedArray(N*N*4);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=x+N*y;
      out[4*i]=128+353*(a[y*N+((x+1)&255)]-a[y*N+((x-1)&255)]);
      out[4*i+1]=128+353*(a[x+((y+1)&255)*N]-a[x+((y-1)&255)*N]);
      out[4*i+2]=128+88*a[i];out[4*i+3]=128+115*b[i];
    }
    const map=new T.DataTexture(new Uint8Array(out.buffer),N,N,T.RGBAFormat);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    map.needsUpdate=true;return map;
  }
  // Keep the 1.6 m snap in register through the visible near and mid field.
  // A coarse outer band under the fog pays for the extra detail at the bow.
  function grid(){
    const u=[0];
    for(let n=1;n<=40;n++)u.push(.4*n);
    for(let n=1;n<=22;n++)u.push(16+.8*n);
    for(let n=1;n<=16;n++)u.push(33.6+1.6*n);
    for(let n=1;n<=19;n++)u.push(59.2+3.2*n);
    const coord=u.slice(1).reverse().map(x=>-x).concat(u),n=coord.length;
    const g=new T.PlaneGeometry(240,240,n-1,n-1);g.rotateX(-Math.PI/2);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)g.attributes.position.setXYZ(j*n+i,coord[i],0,coord[j]);
    return g;
  }
  function ships(){
    const target=G.camTarget;
    let count=0,near=Infinity,far=Infinity;
    for(const e of Net.chars.values()){
      const c=e.c,b=c?.D?.boat&&SH.BOATS[c.sp];
      if(!b||c.state==='dead'||c.gone||c.fow||c.root?.visible===false||c.root?.parent===Park)continue;
      const d=(c.pos.x-target.x)**2+(c.pos.z-target.z)**2;
      if(d>64*64||d>=far)continue;
      const yaw=b.deck?c.yaw:(c.rYaw??c.yaw),dx=sin(yaw),dz=cos(yaw);
      const speed=c.vel.x*dx+c.vel.z*dz;
      if(speed<.35)continue;
      let i=0;
      if(d<near){
        if(count){bows[1].copy(bows[0]);sizes[1].copy(sizes[0]);boats[1]=boats[0];far=near}
        near=d;
      }else{i=1;far=d}
      const pressure=ease(.35,b.run*.97,speed);
      boats[i]=c;
      bows[i].set(c.pos.x,c.pos.z,dx,dz);
      sizes[i].set(b.len*.5,b.beam*.5,(.043+.027*b.beam)*pressure,.26+.08*b.beam);
      count=min(count+1,2);
    }
    u.seaBowCount.value=count;for(let i=count;i<2;i++)boats[i]=null;
  }
  const header=`
    uniform sampler2D seaChart;
    uniform vec2 seaOrigin;
    uniform float seaSquall;
    varying float vSalt,vProw;
    vec4 shelf(vec2 xz){return texture2D(seaChart,(xz-seaOrigin+.5)*(1./256.));}
    float metres(vec4 s){return mix(s.r*3.2-.64,s.g*13.,smoothstep(.65,.96,s.r));}
  `;
  const vp=`
    uniform vec4 seaBow[2],seaSize[2];
    uniform int seaBowCount;
    float prowLift(vec2 p){
      float surge=0.;
      for(int i=0;i<2;i++){
        if(i>=seaBowCount)break;
        vec4 ship=seaBow[i],size=seaSize[i];
        vec2 q=p-ship.xy;
        float s=abs(dot(q,vec2(ship.w,-ship.z)));
        float y=size.x-dot(q,ship.zw);
        if(y< -1.5||y>1.48*size.x||s>size.y*2.5)continue;
        float w=(s-size.y*(.06+1.46*sqrt(max(0.,y)/size.x)))/size.w;
        surge+=size.z*exp(-w*w)*smoothstep(-1.35,.15,y)*(1.-smoothstep(.13,1.48,y/size.x));
      }
      return surge;
    }
  `;
  const amplitude=`
    vec4 marine=shelf(wp.xz);
    float bed=metres(marine);
    vSalt=marine.b;
    float fetch=(.33+.92*smoothstep(469.,1480.,wp.z))*smoothstep(.37,5.96,bed)*(1.04+.09*seaSquall);
    vSwell=mix(vSwell,fetch,vSalt);
    float A=uBase*vSwell;
  `;
  const displacement=`
    float swash=(1.-smoothstep(.08,2.3,bed))*(.063+.053*seaSquall);
    vProw=prowLift(wp.xz)*vSalt;
    wp.y+=h+vProw+vSalt*swash*sin(1.45*uTime+bed*3.68+sin(wp.x*.22+wp.z*.11)*.73);
  `;
  const fp=`
    uniform sampler2D seaGrain;
    uniform vec2 seaFlow;
    float pow4Sea(float q){return (q*q)*(q*q);}
    vec2 curlSea(vec2 p){return vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);}
  `;
  // Render beneath river confluences, wakes, rain rings and swimmers.
  const shade=`
    if(vSalt>.001){
      float h=max(0.,metres(shelf(p))+vWorld.y-(${SH.WL}));
      float breeze=seaSquall;
      float day=1.-uNight;
      float range=distance(cameraPosition,vWorld);
      float here=1.-smoothstep(19.,71.,range);
      vec2 q=p+vec2(.18*sin(p.y*.39+sin(p.x*.23)),.135*sin(p.x*.61));
      vec4 roll=texture2D(seaGrain,q*vec2(.021,.035)+seaFlow*.53);
      vec4 wind=texture2D(seaGrain,curlSea(q)*vec2(.072,.116)+vec2(roll.g,-roll.r)*.057+curlSea(seaFlow)*1.28);
      vec4 chop=texture2D(seaGrain,q*vec2(.204,.33)+(wind.rg-.5)*.048+seaFlow*2.13);
      vec4 spray=texture2D(seaGrain,curlSea(q.yx)*.62+chop.rg*.061+seaFlow.yx*2.77);
      float mask=mix(.41,1.,smoothstep(.0,3.,h));
      vec2 ripple=(roll.rg-.5)*.263+(wind.gr-.5)*.175+(chop.rg-.5)*.101*here+(spray.gr-.5)*.037*here;
      vec2 plane=vN.xz/max(.18,vN.y)*(.61-.13*breeze);
      vec3 face=normalize(vec3(plane.x,1.,plane.y));
      vec2 slope=plane+ripple*(1.+.79*breeze)*mask;
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      float incidence=max(0.,dot(n,uSunDir));
      float eye=max(0.,dot(V,n));
      float glancing=pow4Sea(1.-min(1.,eye));
      vec3 ambient=.60*uAmb+.68*uSunCol*incidence;
      vec3 light=ambient+.14*uSunCol+.025;
      vec3 clear=mix(vec3(.059,.594,.505),vec3(.012,.335,.373),smoothstep(.23,3.82,h));
      vec3 indigo=mix(vec3(.009,.139,.219),vec3(.006,.044,.113),smoothstep(5.,12.4,h));
      vec3 dye=mix(clear,indigo,smoothstep(1.67,6.46,h));
      dye=mix(dye,vec3(.014,.065,.085)+dye*.51,.57*breeze);
      float relief=(roll.b-.5)*.38+(wind.b-.5)*.22+(chop.b-.5)*.09;
      float peak=smoothstep(-.08,.98,vCrest+.49*relief);
      float back=max(0.,dot(-uSunDir.xz,n.xz));
      vec3 water=dye*ambient*(.88+.39*peak+relief);
      water+=vec3(.012,.112,.104)*light*peak*(.24+.63*vSwell+1.11*back);
      water+=vec3(.004,.013,.03)*uNight;
      float skyBounce=.061+.53*glancing+.085*(1.-eye);
      vec3 sky=mix(uSky,vec3(.77,.84,.94),.08*day);
      water=mix(water,sky*(.56+.21*n.y+.42*relief),skyBounce);
      vec3 halfSun=normalize(V+uSunDir);
      float facing=max(0.,dot(halfSun,n));
      float aureole=pow(max(0.,dot(face,halfSun)),31.);
      float line=pow(facing,128.)*.41+pow(facing,522.)*.83;
      float fleck=mix(.51,1.32,smoothstep(.26,.72,wind.a*.38+chop.b*.35+spray.a*.27));
      vec3 sheen=uSunCol*day*(.15*aureole+line*fleck);
      // A silver moon path catches the upper faces of each offshore ridge.
      vec3 moonHalf=normalize(V+normalize(vec3(uSunDir.x,.53+uSunDir.y,uSunDir.z)));
      float mf=max(0.,dot(n,moonHalf));
      float moon=(.108*pow(mf,77.)+.71*pow(mf,440.)*fleck+.035*peak)*uNight;
      water+=(sheen+vec3(.52,.75,1.)*moon)*(1.-.42*breeze)*mask;
      // Depth bands shoal and fold towards falling depth. A second band of
      // broken bubbles drifts back seaward between the advancing crests.
      float churn=.47*roll.a+.28*wind.b+.17*chop.a+.08*spray.a;
      float flecks=.36*chop.a+.35*spray.b+.29*wind.a;
      float foamCells=smoothstep(.32,.69,.52*churn+.48*flecks);
      float edge=h+.104*(wind.a-.5)+.072*(chop.a-.5)+.02*(spray.b-.5);
      float lip=1.-smoothstep(.012,.135+.038*breeze,edge);
      float run=1.45*t+edge*5.65+.72*sin(p.x*.22+p.y*.11)+.81*(roll.b-.5);
      float wave=cos(run+.65*(wind.a-.5));
      float wash=(.57+.30*foamCells)*smoothstep(.56,1.,wave);
      float curl=(1.-smoothstep(.11,.86+.38*breeze,h))*(wash+.36*foamCells);
      float foamLine=(.41+.51*flecks)*max(lip,curl);
      float shreds=churn+.56*(wind.b-.5)+.18*(spray.a-.5);
      float breaking=smoothstep(.72-.27*breeze,.98-.19*breeze,vCrest+(shreds-.5)*.46);
      float streak=texture2D(seaGrain,vec2(p.x*.047,(p.y+.208*p.x)*.35)+seaFlow*.84+wind.rg*.092).a;
      float laceCap=smoothstep(.16,.74,.33*shreds+.39*streak+.28*flecks);
      float cap=smoothstep(.30,.66,vSwell)*breaking*laceCap*(.54+.29*breeze);
      float hull=smoothstep(.017,.19,vProw)*(.54+.42*foamCells);
      float bubbles=min(1.,max(max(foamLine,cap),hull));
      vec3 white=vec3(.75,.913,.956)*(.81*uAmb+.61*uSunCol+.03);
      water=mix(water,white,bubbles);
      float body=mix(.281,.789,1.-exp(-h*.52))+.195*smoothstep(3.1,9.,h);
      float opacity=mix(max(body,bubbles*.92),.197*body,uDive);
      col=mix(col,max(water,vec3(.0)),vSalt);
      a=mix(a,opacity,vSalt);
    }
  `;

  // Select the final material at draw time. Wakes and river currents can
  // each substitute their own ShaderMaterial while sharing Sea's uniforms.
  const listeners=new Map();
  function coat(m){
    if(listeners.has(m)||!m.isShaderMaterial)return;
    const marker='a = max(a, foam * 0.85);';
    if(!m.fragmentShader.includes(marker)||!m.vertexShader.includes('wp.y += h;'))return;
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey;
    const id=key.call(m);
    m.customProgramCacheKey=()=>id+'-sunder-rolling-sea-1';
    m.onBeforeCompile=function(sh,r){
      compile.call(this,sh,r);
      Object.assign(sh.uniforms,u);
      sh.vertexShader=header+vp+sh.vertexShader
        .replace('float A = uBase * vSwell;',amplitude)
        .replace('wp.xz += uSteep','wp.xz += (1.-vSalt) * uSteep')
        .replace('wp.y += h;',displacement);
      sh.fragmentShader=header+fp+sh.fragmentShader.replace(marker,marker+shade);
    };
    m.needsUpdate=true;
    function clear(){
      m.onBeforeCompile=compile;m.customProgramCacheKey=key;
      m.removeEventListener('dispose',clear);
      listeners.delete(m);m.needsUpdate=true;
    }
    listeners.set(m,clear);m.addEventListener('dispose',clear);
  }
  function detach(){
    if(!attached)return;
    const {mesh,grid,draw}=attached;
    // Sea.build releases the active geometry. If that's the refined mesh
    // we still own the stored original from the outgoing world.
    if(mesh!==Sea.mesh&&mesh.geometry!==grid)grid.dispose();
    mesh.onBeforeRender=draw;mesh.geometry=grid;
    for(const clear of listeners.values())clear();
    attached=null;u.seaBowCount.value=0;boats.fill(null);
  }
  function update(){
    const mesh=Sea.mesh,land=SH.terrain();
    if(!active||!land||!Sea.on||!mesh?.visible||mesh.position.z<319){
      detach();return;
    }
    if(mesh!==attached?.mesh){
      detach();
      const draw=mesh.onBeforeRender;
      attached={mesh,grid:mesh.geometry,draw};
      mesh.onBeforeRender=function(r,s,c,g,m){
        draw.apply(this,arguments);
        coat(m);
      };
    }
    if(mesh.position.z>=402&&!geometry){
      geometry=grid();
      geometry.addEventListener('dispose',()=>{geometry=null});
    }
    mesh.geometry=mesh.position.z>=402?geometry:attached.grid;
    survey(mesh.position.x,mesh.position.z,land);
    u.seaGrain.value??=grain();
    const t=mesh.material.uniforms.uTime.value;
    const step=stamp===undefined?0:min(.15,max(0,t-stamp));stamp=t;
    const wind=Weather.wind;
    const speed=(.028+.046*clamp01(wind.k*.65))*step;
    drift.x-=wind.x*speed;drift.y-=wind.z*speed;
    u.seaSquall.value=seaState();
    ships();
  }
  function enable(on){
    active=!!on;
    if(!active){detach();stamp=undefined}
  }
  return {enable,update,height,salt};
})();
