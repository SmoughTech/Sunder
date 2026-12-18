// Benthic gardens and passing shoals. These meshes never participate in
// fishing, buoyancy, aiming or collision. They are keyed to the world seed.
const Reefs=(()=>{
  const T=THREE,WL=SH.WL,{sin,cos,PI,floor,min,max,abs,sqrt}=Math,TAU=2*PI;
  const uniform=value=>({value}),uniforms={
    reefInfo:uniform(new T.Vector4()),reefFrame:uniform(new T.Matrix4()),
    reefLamp:uniform(new T.Vector3()),reefRipple:uniform(null),
    reefBed:uniform(null),reefOrigin:uniform(new T.Vector3())
  };
  // The original water is transparent. Reconstruct the length of the
  // camera ray actually beneath it, including on the way down from above.
  // Use a separate camera transform because outdoor mist may be turned off.
  const glsl=`
    uniform vec4 reefInfo;
    uniform mat4 reefFrame;
    uniform vec3 reefLamp;
    uniform sampler2D reefRipple,reefBed;
    uniform vec3 reefOrigin;
    float reefTap(vec2 uv){
      vec2 mask=texture2D(reefRipple,uv).gb;
      return smoothstep(.48,.78,mask.x*.8+mask.y*.2);
    }
    vec3 reefOptics(vec3 col,float z,vec2 coord){
      vec3 dir=mat3(reefFrame)*vec3((coord-.5)/proj,-1.);
      vec3 eye=reefFrame[3].xyz;
      float level=${WL.toFixed(4)};
      float start=eye.y>level ? (eye.y-level)/max(.001,-dir.y) : 0.;
      float endDepth=dir.y>.001?min(z,(level-eye.y)/dir.y):z;
      float reach=endDepth-start;
      if(reach<=.02)return col;
      vec3 bed=eye+dir*endDepth;
      if(bed.z<428.)return col;
      float wet=smoothstep(428.,470.,bed.z)*reefOrigin.z;
      float dive=reefInfo.y, t=reefInfo.z;
      float d=max(0.,level-bed.y),sunlit=reefInfo.w;
      float tint=smoothstep(.04,.52,d);
      float path=reach*length(dir);
      float clarity=mix(exp(-.38*d),1.,dive);
      vec2 shaft=reefLamp.xz*min(1.7,1./max(.34,reefLamp.y));
      vec2 uv=bed.xz+shaft*d*.69;
      vec2 drift=vec2(t*.011,t*.018);
      vec2 bend=texture2D(reefRipple,uv*.047+drift*.41).gb-.5;
      vec2 q=uv*.126+bend*.116;
      vec2 a=texture2D(reefRipple,q+drift).rg;
      vec2 b=texture2D(reefRipple,q.yx*.934-drift*.827).rg;
      float glint=(a.x*b.x*.82+min(a.x,b.x)*.43+.23*(a.x+b.x));
      // The seabed's dark halo fades quickly up the rock face. A difference
      // in depth keeps it off fish, the swimmer and the hull overhead.
      vec2 sediment=texture2D(reefBed,(bed.xz-reefOrigin.xy)/80.+.5).rg;
      float contact=dive*sediment.x*(1.-smoothstep(.06,.33,abs(d-24.*sediment.y)));
      float grain=texture2D(reefRipple,bed.xz*.46+bed.y*.25).a;
      vec3 lit=col*(1.+tint*clarity*(grain-.5)*.41);
      lit*=1.-tint*.21*contact;
      glint*=tint*sunlit*clarity*exp(-.067*d);
      lit+=glint*(.19+.51*lit)*vec3(.68,1.,.88)*(1.-.31*contact);
      if(dive>.001){
        float light=daylight.x;
        // Red light disappears first. Near the swimmer the water remains clear.
        float depth=max(0.,path-min(3.,reefInfo.x*.45));
        vec3 transmit=exp(-depth*vec3(.12,.073,.054));
        vec3 waterTint=mix(vec3(.014,.046,.108),vec3(.018,.387,.51),light);
        waterTint*=.88+.19*exp(-d*.15)-.32*daylight.z;
        vec3 sky=mix(lit*vec3(.9,1.,1.05),waterTint,1.-transmit);
        // Sun shafts integrate along the submerged portion of the view ray.
        vec3 enter=eye+dir*start;
        vec2 base=enter.xz+shaft*(level-enter.y)*.69;
        vec2 du=(uv-base)*.058;
        vec2 u=base*.058+drift*.33;
        float shafts=(reefTap(u+.1*du)+reefTap(u+.3*du)+reefTap(u+.5*du)+
                      reefTap(u+.7*du)+reefTap(u+.9*du))*.2;
        sky+=vec3(.64,.94,1.)*sunlit*(.31*shafts*shafts+.075*shafts)*
          (1.-exp(-.32*path))*exp(-max(0.,level-enter.y)*.115);
        lit=mix(lit,sky,dive);
      }
      return mix(col,lit,wet);
    }
  `;
  // Tileable caustic ridges in R, smooth lateral refraction in G and B.
  function ripple(){
    const n=192,m=8,r=SH.rng(510237),pixels=new Uint8Array(n*n*4);
    const sites=Array.from({length:m*m},()=>[.13+.74*r(),.13+.74*r()]);
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const u=x/n*TAU,v=z/n*TAU,k=4*(x+z*n);
      const a=x*m/n+.225*sin(v*2+.5*cos(u*3))+.076*sin(4*u+3*v);
      const b=z*m/n+.198*cos(u*2+.76*sin(v))+.071*sin(5*v-3*u);
      let d=9,e=9;
      for(let j=floor(b)-1;j<=floor(b)+1;j++)for(let i=floor(a)-1;i<=floor(a)+1;i++){
        const p=sites[(i+m)%m+(j+m)%m*m],q=(p[0]+i-a)**2+(p[1]+j-b)**2;
        if(q<d){e=d;d=q}else if(q<e)e=q;
      }
      const gap=sqrt(e)-sqrt(d);
      pixels[k]=roundByte(230*Math.exp(-gap*gap*136)+23*Math.exp(-gap*gap*12));
      pixels[k+1]=roundByte(128+56*sin(u*2-v)+42*cos(v*3+u)+23*sin(v*5-u*4));
      pixels[k+2]=roundByte(128+67*cos(v*2+u)+33*sin(u*3-v*2)+23*cos(u*5-v*4));
      pixels[k+3]=roundByte(124+74*sin(7*u+3*v+sin(5*u)+cos(4*v))*
        cos(8*v-5*u+2*sin(u*3+5*v))+47*(r()-.5)+36*sin(18*u+11*v+7*cos(4*v)));
    }
    const tex=new T.DataTexture(pixels,n,n,T.RGBAFormat);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
    return tex;
  }
  function roundByte(v){return min(255,max(0,Math.round(v)))}
  // Small indexed meshes share one batch per species. Radii use metres.
  const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0);
  function model(){
    const points=[],indices=[],colors=[],paint=new T.Color();
    function pt(p,c,k=1){
      points.push(p.x,p.y,p.z);paint.setHex(c).convertSRGBToLinear();
      colors.push(k*paint.r,k*paint.g,k*paint.b);return colors.length/3-1;
    }
    function join(a,b){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        indices.push(a[i],a[j],b[i],b[i],a[j],b[j]);
      }
    }
    function twig(a,b,w,v,c,k,l,n=5){
      const axis=b.clone().sub(a).normalize();
      const e=axis.clone().cross(abs(axis.y)>.97?vec(0,0,1):up).normalize();
      const f=axis.clone().cross(e),q=[],r=[];
      for(let i=0;i<n;i++){
        const u=i*TAU/n,d=e.clone().multiplyScalar(cos(u)).addScaledVector(f,sin(u));
        q.push(pt(a.clone().addScaledVector(d,w),c,k));r.push(pt(b.clone().addScaledVector(d,v),c,l))
      }
      join(q,r);
      for(let i=1;i<n-1;i++)indices.push(r[0],r[i],r[i+1]);
    }
    function rows(x,y,z,r,shape,n,R){
      const rad=[],elev=[];
      for(let i=0;i<n;i++){rad.push(.88+.21*R());elev.push((R()-.5)*.17)}
      let prev;
      for(const [h,w,c,k]of shape){
        const row=[];
        for(let i=0;i<n;i++){
          const u=TAU*i/n,d=w*r*rad[i];
          row.push(pt(vec(x+sin(u)*d,y+r*h+elev[i]*d,z+cos(u)*d),c,k*(.91+.15*R())));
        }
        if(prev)join(prev,row);prev=row;
      }
    }
    function finish(){
      const g=new T.BufferGeometry();
      for(const [name,data] of [['position',points],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
      g.setIndex(indices);g.computeVertexNormals();return g;
    }
    return {pt,indices,twig,join,rows,finish}
  }
  function coral(style){
    const a=model(),R=SH.rng(15391+style),base=style===0?0x536052:0x486162;
    a.rows(0,0,0,1,[[-.46,.93,base,.52],[.11,.97,base,.72],[.31,.71,0x67796a,.91],[.42,0,0x899267,.92]],10,R);
    if(!style){
      // Staghorn colony. A forked crown with pale actively growing tips.
      for(let i=0;i<7;i++){
        const ang=i*2.39,f=.74+.3*R(),r=.48*R();
        const p=vec(cos(ang)*r,.24,sin(ang)*r),q=vec(cos(ang)*(r+.25),.59+R()*.26,sin(ang)*(r+.19));
        const c=i%3===0?0xff9359:0xff5844;
        a.twig(p,q,.115*f,.061,c,.48,.94);
        for(const j of [-1,1]){
          const v=ang+j*(.65+.6*R());
          const m=q.clone().add(vec(.21*cos(v),.05+R()*.19,.21*sin(v)));
          const top=m.clone().add(vec(.06*cos(v),f*(.17+.17*R()),.06*sin(v)));
          a.twig(q,m,.073,.055,c,.8,1.08);a.twig(m,top,.059,.033,0xff9061,.95,1.24);
          const fork=m.clone().lerp(top,.4).add(vec(.11*sin(v),.16,-.11*cos(v)));
          a.twig(m,fork,.044,.015,0xffbd87,.85,1.1,4);
          a.twig(top,top.clone().add(vec(0,.052,0)),.032,.011,0xffddac,1,1.09,4);
          const bud=m.clone().lerp(q,.6);
          a.twig(bud,bud.clone().add(vec(.042*cos(v),.115,.042*sin(v))),.037,.018,0xffaa77,.84,1.04,4);
          a.twig(fork,fork.clone().add(vec(.025*cos(v),.052,.025*sin(v))),.014,.009,0xffecd6,.84,1.22,4);
        }
      }
    }else if(style===1){
      // Scalloped terraced plates, ochre at the edges and umber below.
      for(let i=0;i<7;i++){
        const d=i===6?.08:.59+.09*R(),c=[0xf4a73e,0xc95546,0xe67834][i%3];
        a.rows(sin(i*2.41)*d,.24+i*.09,cos(i*2.41)*d,.36+R()*.27,
          [[-.72,.2,base,.36],[-.14,.66,c,.67],[.09,1,c,1],[.16,.98,0xffdc89,1.14],
           [.12,.92,c,1],[.08,.78,c,.78],[.09,.71,0xffb55a,1.06],[.01,.63,c,.93],
           [.01,.46,c,.86],[-.04,0,c,.61]],12,R)
      }
    }else{
      for(let i=0;i<12;i++){
        const d=.76*sqrt(i/12),h=1.25+R()*2;
        a.rows(sin(i*2.4)*d,.21,cos(i*2.4)*d,.17+R()*.056,
          [[-.42,.86,0x683c75,.6],[h*.6,.69,0xbd588d,.86],[h-.29,.82,0xcb5284,1],
           [h-.18,.93,0xfc6a9f,1],[h-.09,.87,0xbd588d,.84],[h,.97,0xff89a5,1.04],[h+.08,.8,0xffcbbc,1.1],
           [h,.61,0xb24182,.64],[h-.64,.43,0x60255a,.54],[h-.73,0,0x29153a,.29]],8,R)
      }
    }
    return a.finish();
  }
  function kelp(){
    const a=model(),R=SH.rng(27145);
    for(let i=0;i<6;i++){
      const t=i*2.399,d=.53*sqrt(i/6),h=(2.04+R()*1.04)*(1-.086*i);
      const anchor=vec(d*cos(t),-.18,d*sin(t));
      let left,right;
      for(let j=0;j<=11;j++){
        const u=j/11,theta=t+u*3.3;
        const x=anchor.x+u*(.34*cos(t)+.17*sin(theta*1.91));
        const z=anchor.z+u*(.34*sin(t)+.16*cos(theta*1.84));
        const y=anchor.y+h*u,w=.015+.033*(1-u);
        const c= i%2===0?0x8fa83a:0x379868;
        const l=a.pt(vec(x-cos(theta)*w,y,z-sin(theta)*w),c,.29+u*.73);
        const r=a.pt(vec(x+cos(theta)*w,y,z+sin(theta)*w),c,.38+u*.95);
        if(j)a.indices.push(left,l,r,left,r,right);
        left=l;right=r;
        if(!j)continue;
        const angle=theta+(j%2)*PI,reach=(.22+.44*R())*(1-.51*u);
        let m=l,n=r;
        for(let k=1;k<=4;k++){
          const v=k*.25,phi=angle+.37*sin(v*PI),e=reach*v;
          const width=.095*sin(v*PI),rise=e*(u+.9-.83*v);
          const X=x+cos(phi)*e,Z=z+sin(phi)*e;
          const L=a.pt(vec(X-sin(phi)*width,y+rise-.015,Z+cos(phi)*width),c,.42+.47*u+.27*v);
          const U=a.pt(vec(X+sin(phi)*width,y+rise+.022,Z-cos(phi)*width),c,.52+.52*u+.37*v);
          a.indices.push(m,L,U,m,U,n);m=L;n=U
        }
      }
    }
    return a.finish()
  }
  // Three kinds of stone bank: the old shingle heap, a big holed boulder with red weed, and a stack of flat slabs under long eelgrass.
  function rubble(K=0){
    const a=model(),R=SH.rng(18839+K*977);
    const stones=K===1?4:K===2?7:6,weed=K===1?16:K===2?34:26;
    const cols=K===1?[0x8a3a4a,0xc8566a]:K===2?[0x3f8f6a,0x86b85a]:[0x5aa85a,0xb6cc52];
    const hull=K===1?[[-.6,.8,0x2b3a44,.5],[.2,1,0x4a5f6a,.8],[.82,.86,0x62727a,1],[1.12,.45,0x77848a,1],[1.2,0,0x66777c,1.1]]
      :K===2?[[-.5,.95,0x3a4640,.56],[.03,1,0x59685c,.86],[.2,.92,0x6f7a6a,1],[.26,.5,0x869080,1],[.27,0,0x74806f,1.1]]
      :[[-.6,.86,0x324950,.56],[.09,1,0x51737a,.86],[.48,.71,0x657775,1],[.55,.22,0x7e8c83,1],[.57,0,0x657d74,1.1]];
    for(let i=0;i<stones;i++){
      const t=i*2.39,d=i?(K===2?.62:.83)*sqrt(i/stones):0;
      a.rows(sin(t)*d,K===2?i*.085:0,cos(t)*d,i?(K===1?.12+.2*R():K===2?.3+.32*R():.14+.39*R()):(K===1?.78:.69),hull,K===2?5:6,R);
    }
    // the dark mouth the crabs go to ground in
    if(K===1)a.rows(.52,.16,.5,.2,[[-.3,.9,0x10161a,.5],[.3,1,0x0c1114,.45],[.5,0,0x0c1114,.4]],5,R);
    for(let i=0;i<weed;i++){
      const t=TAU*R(),d=.55+.66*R(),h=(.23+R()*.39)*(K===2?1.9:1);
      const x=sin(t)*d,z=cos(t)*d,c=cols[i%2];
      const b=.037*sin(t),w=.037*cos(t),lean=R()-.5;
      const l=a.pt(vec(x-w,-.12,z+b),c,.35),r=a.pt(vec(x+w,-.12,z-b),c,.41);
      const u=a.pt(vec(x-w+.09,h*.64,z+b+.05),c,.88),v=a.pt(vec(x+w+.09,h*.64,z-b+.05),c,.64);
      const tip=a.pt(vec(x+.19+lean*.39,h,z+.07+.11*sin(t)),c,1.24);
      a.indices.push(l,r,u,u,r,v,u,v,tip);
    }
    return a.finish()
  }
  function fish(){
    const a=model(),fin=0xffbd4a;
    let prev;
    for(const [z,w,h,k] of [[-.214,.017,.018,.58],[-.104,.055,.087,.84],[.036,.075,.111,1],[.132,.054,.076,1],[.219,.01,.017,.91]]){
      const row=[];
      for(let i=0;i<8;i++){
        const t=i*PI/4,c=i===0?0x205772:i===2||i===6?0xf7cb5c:i===1||i===7?0x56b9d7:0xd7efeb;
        row.push(a.pt(vec(sin(t)*w,cos(t)*h,z),c,k));
      }
      if(prev)a.join(prev,row);prev=row;
    }
    function blade(p,q,s){
      const i=a.pt(vec(...p),fin,.8),j=a.pt(vec(...q),fin),k=a.pt(vec(...s),fin,1.1);
      a.indices.push(i,j,k)
    }
    for(const i of [-1,1]){
      blade([0,.021*i,-.19],[0,.104*i,-.346],[0,-.015*i,-.262]);
      blade([i*.061,.009,.096],[i*.109,-.033,-.031],[i*.049,-.057,.009]);
      const p=vec(i*.05,.023,.139);
      a.twig(p,p.clone().add(vec(i*.014,0,0)),.021,.015,0x152c40,.68,.82);
    }
    blade([0,.065,-.109],[0,.167,-.063],[0,.089,.064]);
    return a.finish();
  }
  const batches=[],slots=[],schools=[];
  let ready=false,enabled=false,seed,tx=Infinity,tz=Infinity,particles;
  const clock=uniform(0);
  // Deform in plant space to keep roots fixed. The tail increases its
  // amplitude from gills to caudal fin while the shoal follows a shared arc.
  function add(geometry,kind,count,name){
    const material=new T.MeshStandardMaterial({roughness:.84,side:T.DoubleSide,vertexColors:true});
    if(kind){
      material.customProgramCacheKey=()=> 'sunder-submerged-'+kind;
      material.onBeforeCompile=sh=>{
        sh.uniforms.reefTime=clock;
        sh.vertexShader='uniform float reefTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float sweep = instanceMatrix[3].x*.29+instanceMatrix[3].z*.36;
          ${kind===1?`
            float blade=max(0.,position.y);
            transformed.x+=blade*(.146*sin(sweep+reefTime*1.41-.91*blade)+.045*sin(sweep*2.79+reefTime*1.99-2.7*blade));
            transformed.z+=blade*.109*cos(reefTime*1.08+.7*sweep-.56*blade);
          `:`
            transformed.x+=sin(reefTime*11.+sweep+position.z*8.)*(.006+.084*smoothstep(.0,.43,.079-position.z));
          `}
        `);
      }
    }
    const m=new T.InstancedMesh(geometry,material,count);
    // Older Three allocates instanceColor from the current draw count,
    // which below starts at zero. Reserve the full capacity up front.
    if(kind!==2)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    m.count=0;m.visible=false;m.name='Reef / '+name;m.receiveShadow=true;
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(m);scene.add(m);
  }
  function motes(){
    const n=1260,p=[],R=SH.rng(451);
    for(let i=0;i<n;i++)p.push(R()*22-11,R()*12-6,R()*22-11);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{phase:clock,tint:uniforms.reefInfo,focus:uniform(new T.Vector3())},
      vertexShader:`
        uniform float phase;
        uniform vec4 tint;
        uniform vec3 focus;
        varying float weight;
        void main(){
          vec3 p=position;
          p.x+=.12*phase+.29*sin(phase*.44+position.z);
          p.y+=.061*phase+.08*cos(phase*.91+position.x);
          p.z+=.23*cos(phase*.41+position.y);
          vec3 period=vec3(22.,12.,22.);
          vec3 off=mod(p-focus+.5*period,period)-.5*period;
          vec3 world=focus+off;
          vec4 viewPoint=viewMatrix*vec4(world,1.);
          weight=(1.-smoothstep(.21,.49,length(off/period)))*
            smoothstep(.05,.68,${WL.toFixed(4)}-world.y)*(.15+.46*tint.w)*tint.y;
          gl_Position=projectionMatrix*viewPoint;
          gl_PointSize=clamp((28.+1.15*position.x)/max(1.,-viewPoint.z),1.,5.);
        }`,
      fragmentShader:`
        varying float weight;
        void main(){
          float mask=1.-smoothstep(.06,.5,length(gl_PointCoord-.5));
          gl_FragColor=vec4(.75,.94,1.,mask*weight);
        }`
    });
    particles=new T.Points(g,mat);
    particles.frustumCulled=false;particles.renderOrder=1;particles.name='Reef / plankton';
    scene.add(particles)
  }
  function init(){
    add(coral(0),0,44,'staghorn');add(coral(1),0,44,'shelves');add(coral(2),0,44,'chimneys');
    add(kelp(),1,112,'kelp');add(rubble(),0,192,'shingle');add(fish(),2,90,'shoals');
    add(rubble(1),0,128,'boulders');add(rubble(2),0,128,'slabs');
    const bed=new T.DataTexture(new Uint8Array(256*256*4),256,256,T.RGBAFormat);
    bed.magFilter=bed.minFilter=T.LinearFilter;
    uniforms.reefBed.value=bed;
    uniforms.reefRipple.value=ripple();motes();ready=true
  }
  const matrix=new T.Matrix4(),rot=new T.Quaternion(),pos=vec(0,0,0),sc=vec(1,1,1);
  const wash=new T.Color();
  function instance(i,x,y,z,yaw,r,h=r,pitch=0){
    const mesh=batches[i];
    if(mesh.count>=mesh.instanceMatrix.count)return;
    rot.setFromAxisAngle(up,yaw);
    if(pitch)rot.multiply(tilt.setFromAxisAngle(right,pitch));
    // Local differences in temperature and growth habit break up copies of
    // the same colony. Fish keep their colour throughout the swimming arc.
    const variety=i===5?0:sin(x*1.46+z*1.09);
    if(i!==5){
      wash.setRGB(1+.38*variety,1-.29*variety,1-.37*variety);
      mesh.setColorAt(mesh.count,wash)
    }
    matrix.compose(pos.set(x,y,z),rot,sc.set(r*(1+.19*variety),h*(.93+.07*variety),r*(1-.14*variety)));
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  const tilt=new T.Quaternion(),right=vec(1,0,0);
  // Stamp root density and bed depth on a small world-aligned tile at
  // survey time. No extra shadow draw or extra terrain mesh.
  function shadeRoots(x,z){
    const tile=uniforms.reefBed.value,bytes=tile.image.data;
    const ox=floor(3.2*x),oz=floor(3.2*z);
    uniforms.reefOrigin.value.set(ox/3.2,oz/3.2,1);
    bytes.fill(0);
    for(const p of slots){
      const u=3.2*p.x-ox+127.5,v=3.2*p.z-oz+127.5;
      const r=(p.i===3?3.7:4.7)*p.r,bed=roundByte((WL-p.y)*255/24);
      for(let j=max(1,floor(v-r));j<=min(254,v+r);j++){
        for(let i=max(1,floor(u-r));i<=min(254,u+r);i++){
          const t=1-((i-u)**2+(j-v)**2)/(r*r);
          if(t<=0)continue;
          const k=4*(j*256+i),v0=roundByte(255*t*t*(3-2*t));
          if(v0>bytes[k]){bytes[k]=v0;bytes[k+1]=bed}
        }
      }
    }
    tile.needsUpdate=true
  }
  function survey(x,z){
    tx=x;tz=z;slots.length=schools.length=0;
    const S=9;
    for(let i=floor(x/S)-5;i<=floor(x/S)+5;i++)
      for(let j=floor(z/S)-5;j<=floor(z/S)+5;j++){
        const R=SH.rng((Math.imul(i,31337)^Math.imul(j,95713)^seed)>>>0);
        const X=(i+.13+R()*.74)*S,Z=(j+.13+R()*.74)*S;
        const range=(x-X)**2+(z-Z)**2;
        if(Z<443||range>39*39||!SH.inWorld(X,Z,2)||OceanSurface.salt(X,Z)<.48)continue;
        const depth=SH.waterDepth(X,Z);
        if(depth<1.21)continue;
        R();   // the decorative schools are gone: the only fish in the sea are the ones you can catch
        const lush=SH.noise(X/29,Z/29,seed+326);
        // Leave broad channels of open sand between the seeded reefs.
        const bank=SH.noise(X/52,Z/52,seed+121);
        if(bank<.49||bank*.68+lush*.32<.53+.015*max(0,depth-7))continue;
        const bed=SH.noise(X/45,Z/45,seed^7091);
        const pieces=1+floor(lush*8);
        for(let k=0;k<pieces;k++){
          const q=k*2.399+R(),r=k===0?0:1.08+sqrt(R())*2.19;
          const a=X+cos(q)*r,b=Z+sin(q)*r,h=GH(a,b),d=WL-h;
          if(d<1.14||SH.slopeAt(a,b)>.58)continue;
          const st=R(),f=(d>2&&st<.28+.45*bed&&lush>.32);
          const type=f&&bed>.49?3:f&&R()<.67&&d>6.5?floor(3*R()):4;   // coral is a deep-water sight: never in the shallows by the shore
          const scale=(.51+.65*R())*(type===4?1.21:1);
          const width=min(scale,(d-.81)/(type===4?.7:type===3?1:1.5));
          const height=type===3?min(width*(.87+.55*R()),(d-1.25)/3.2):width;
          if(width>.20&&height>.23)
            slots.push({i:type===4?[4,6,7][floor(abs(sin(a*12.9898+b*78.233))*43758.5453)%3]:type,x:a,z:b,y:h-.025,yaw:R()*TAU,r:width,h:height});
        }
      }
    shadeRoots(x,z);
    schools.sort((a,b)=>a.range-b.range);
  }
  const frustum=new T.Frustum(),bounds=new T.Sphere(),beds=[0,1,2,3,4,6,7];
  function drawBanks(){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const i of beds)batches[i].count=0;
    for(const p of slots){
      const h=p.h*(p.i===3?1.8:.77);
      bounds.center.set(p.x,p.y+h,p.z);
      bounds.radius=1.6*p.r+h;
      if(frustum.intersectsSphere(bounds))instance(p.i,p.x,p.y,p.z,p.yaw,p.r,p.h)
    }
    for(const i of beds)if(batches[i].count){
      batches[i].instanceMatrix.needsUpdate=true;
      batches[i].instanceColor.needsUpdate=true
    }
  }
  function shoals(t,x,z){
    const mesh=batches[5];
    mesh.count=0;
    for(const group of schools){
      const phase=group.phase+t*(.31+group.off*.14),fx=cos(phase),fz=sin(phase);
      const factor=min(1,max(0,(25-Math.hypot(group.x-x,group.z-z))*.17));
      if(factor===0)continue;
      bounds.center.set(group.x,WL-min(group.d*.56,5.2),group.z);
      bounds.radius=5.;
      if(!frustum.intersectsSphere(bounds))continue;
      for(let i=0;i<group.size;i++){
        const angle=phase-.065*i;
        const rad=2.32+.82*sin(i*17.17+group.phase)+.20*sin(t*1.33+i);
        const px=group.x+rad*sin(angle)+.28*fx*sin(i*11);
        const pz=group.z-rad*cos(angle)+.38*fz*cos(i*7);
        const h=GH(px,pz);
        const y=max(h+.41,WL-min(group.d*.56,5.2)+.23*sin(i*4.21+t*.94)+.48*cos(i*9.37));
        const s=(.81+.23*sin(i*2.37)+.06*group.off)*min(factor,max(0,(WL-.69-y)*2));
        if(s>.03)instance(5,px,y,pz,PI/2-angle+.13*sin(i*2+t*.75),s,s,-.16*cos(i*4.21+t*.94))
      }
    }
    if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
  }
  function hide(){
    uniforms.reefInfo.value.x=0;
    for(const m of batches)m.visible=false;
    if(particles)particles.visible=false;
    tx=Infinity
  }
  function enable(on){enabled=!!on;if(!enabled)hide()}
  function update(){
    const target=G.camTarget;
    if(!enabled||!Sea.on||!Sea.mesh?.visible||World.seed==null||!SH.terrain()||
       !target||target.z<412||target.x>SH.HALF+20){hide();return}
    const salt=OceanSurface.salt(target.x,target.z);
    if(target.z<436&&salt<=0){hide();return}
    if(!ready)init();
    const {x,z}=target,t=G.time||0;
    if(seed!==World.seed||abs(tx-x)>2.5||abs(tz-z)>2.5){
      seed=World.seed;survey(x,z);
    }
    clock.value=t;
    const dive=min(1,max(0,((Net.dive||0)-.2)/.8));
    const submerged=min(1,max(0,(WL-camera.position.y)*2.5));
    const light=clamp(sun.intensity*.81,0,1)*(1-.82*(G.night||0))*(1-.64*(Weather.rain||0));
    uniforms.reefOrigin.value.z=salt;
    uniforms.reefInfo.value.set(salt>0?max(.001,Net.dive||0):0,max(dive,submerged)*salt,t,light);
    uniforms.reefFrame.value.compose(camera.position,camera.quaternion,sc.setScalar(1));
    uniforms.reefLamp.value.subVectors(sun.position,sun.target.position).normalize();
    drawBanks();
    shoals(t,x,z);
    for(const m of batches)m.visible=m.count>0;
    particles.visible=uniforms.reefInfo.value.y>0;
    if(particles.visible)particles.material.uniforms.focus.value.set(x,min(target.y+1,WL-1),z)
  }
  return {enable,update,uniforms,glsl};
})();
