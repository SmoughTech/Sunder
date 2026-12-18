// The post roads end at two working shores. Everything here is set dressing.
// Keep the inherited beach, the approach to a pier, and navigable water clear.
const Coasts=(()=>{
  const T=THREE,{sin,cos,hypot,min,max,abs,floor,PI}=Math,TAU=2*PI,WL=SH.WL;
  const groynes=new Map(),harbors=[],light={value:0};
  const oak=0x875533,tar=0x4c3327,larch=0xc28e59,line=0xb59768,iron=0x433934;
  let active=false,terrain=null,culled=0,flock=null;
  const limit=t=>min(1,max(0,t));
  function dressed(w,name){
    const o=w.mesh('Coast / '+name),m=o.material,base=m.onBeforeCompile;
    m.onBeforeCompile=function(sh,r){
      base.call(this,sh,r);
      sh.uniforms.beachGrit={value:GX.tex('detail')};
      sh.vertexShader='varying vec3 harbourP;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nharbourP=position;');
      sh.fragmentShader='varying vec3 harbourP; uniform sampler2D beachGrit;\n'+sh.fragmentShader.replace(
        '#include <lights_physical_fragment>',`
        vec2 lay=harbourP.xz+harbourP.y*vec2(.31,.58);
        vec3 grit=texture2D(beachGrit,lay*.59).rgb;
        float streak=texture2D(beachGrit,lay*vec2(.22,1.95)).r;
        diffuseColor.rgb*=.675+.34*grit.g+.31*streak;
        #include <lights_physical_fragment>`);
    };
    m.customProgramCacheKey=()=> 'sunder-harbour-timber-1';
    return o
  }
  function free(x,z,r){
    let ok=true;
    Col.near(x,z,r+3,o=>{
      if(o.box){
        if(hypot(x-max(o.x0,min(o.x1,x)),z-max(o.z0,min(o.z1,z)))<r)ok=false;
      }else if(hypot(o.x-x,o.z-z)<r+(o.r||.55))ok=false;
    });
    return ok;
  }
  function outfitter(site){
    const {south,kind,seed}=site,rnd=GX.rng(seed),cloth=south?0x247d82:0xad4c31,
      accent=south?0xbc5333:0x26596a,pale=south?0xf1dfb9:0xedbe78;
    const w=Craft.start(south?Districts.se:Districts.isle,light);
    const {beam,box,lathe,face,tri,drum}=w;
    const co=cos(site.yaw),sn=sin(site.yaw);
    const floor=(x,z)=>GH(site.x+x*co+z*sn,site.z+z*co-x*sn)-site.y;
    function post(x,z,y,width=.075){
      const a=floor(x,z)-.18;
      lathe(x,z,7,[[a,width*1.25],[y-.17,width,oak],[y-.14,width*1.1,iron],[y-.04,width*1.1,tar],
        [y,width*.97,line],[y,.0,larch]],tar,.14,0,.34);
    }
    function lightpot(x,y,z){
      lathe(x,z,6,[[y-.21,0],[y-.16,.12],[y-.13,.112],[y+.12,.112,0xf4d287],[y+.15,.15],[y+.23,0]],iron);
      drum(y-.13,.25,.115,0xebad4f,6,x,z,.115,0,1.5);
      for(let i=0;i<3;i++)box(x+sin(i*TAU/3)*.118,y,z+cos(i*TAU/3)*.118,.019,.29,.019,iron)
    }
    function rope(a,b,sag,n=7,width=.019){
      const p=t=>a.map((v,i)=>v+(b[i]-v)*t-(i===1?sag*4*t*(1-t):0));
      for(let i=0;i<n;i++)beam(p(i/n),p((i+1)/n),width,line);
      return p
    }
    function barrel(x,z,r,paint=oak){
      const a=floor(x,z),h=r*2.5;
      lathe(x,z,11,[[a-.1,r*.83],[a+.5*h,r],[a+h,r*.86],[a+h,r*.76,larch],[a+.97*h,r*.76,tar],[a+.97*h,0]],paint,0,0,.35);
      for(let t of [.16,.83])drum(a+t*h,.045,r*.96,iron,11,x,z);
      box(x,a+.98*h,z,r*1.4,.015,.026,larch,.48);
    }
    function setting(x,z){
      barrel(x,z,.31);barrel(x+.38,z-.49,.214,tar);
      for(let i=0;i<3;i++){
        const h=.13+.03*rnd(),a=x-.58-i*.15,b=z-.46+i*.2,y=floor(a,b);
        lathe(a,b,8,[[y-.03,.08],[y+h,h],[y+2*h,.077],[y+2*h+.049,.065],[y+2*h+.05,0,line]],i===1?cloth:accent)
      }
    }
    function pennants(a,b,n){
      const p=rope(a,b,.3,9);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,[x,y,z]=p(t);
        tri(p(t-.26/n),p(t+.26/n),[x+.06,y-.36-.12*rnd(),z+.096],[cloth,pale,accent][i%3])
      }
    }
    if(kind==='sail'){
      // Curved canvas panels held at four corners, with rope binding,
      // overlapping weather strips and a swallow-tail above the ridge.
      const width=south?2.48:2.12,d=1.76,y=max(.15,floor(0,-d))*.85+2.33;
      const point=(u,v)=>{
        const x=u*width,z=v*d;
        const bow=.26*(1-u*u)*(1+.4*v);
        const h=south?1.14*(1-abs(v)):.93*(1-u*u)+.49*(1-abs(v));
        return [x,y+h-.13*v-bow+.047*sin(u*PI*6),z];
      };
      for(let i=-6;i<6;i++){
        const paint=(i===-6||i===5)?accent:(i%2?cloth:pale);
        for(let j=-4;j<4;j++){
          const a=i/6,b=(i+1)/6,s=j/4,t=(j+1)/4;
          face(point(a,s),point(a,t),point(b,t),point(b,s),paint,.93+.075*rnd(),0,1.08);
        }
        const drop=p=>[p[0],p[1]-.196,p[2]+.05];
        const a=point(i/6,1),b=point((i+1)/6,1);
        face(a,b,drop(b),drop(a),paint,.72);
        tri(drop(a),drop(b),[(a[0]+b[0])/2,(a[1]+b[1])/2-.3,a[2]+.058],paint,.79);
        beam(point(i/6,0),point((i+1)/6,0),.077,tar);
      }
      for(const side of [-1,1]){
        for(const end of [-1,1]){
          const x=(width-.24)*side,z=(d-.22)*end;
          post(x,z,y+.11,.088);
          beam([x,y-.5,z],[x-.5*side,y-.07,z],.068,oak);
          beam([x,y-.045,z],point(side,0),.069,tar);
          beam(point(side,0),point(side,end),.056,larch);
        }
        beam([side*(width-.24),y-.055,d-.22],[side*(width-.24),y-.055,-d+.22],.093,tar);
        beam([side*(width-.24),y-.055,-d+.22],[0,y-.055,-d+.22],.088,tar);
      }
      const a=width-.24;
      post(-a,0,y+1.95,.061);
      tri([-a,y+1.85,0],[-a,y+1.36,0],[-a+.65,y+1.56,.08],accent);
      tri([-a,y+1.85,0],[-a+.65,y+1.56,.08],[-a+1.22,y+1.69,.16],accent);
      tri([-a,y+1.36,0],[-a+.65,y+1.56,.08],[-a+1.23,y+1.28,.16],accent);
      beam([a,y-.07,d-.22],[a,y-.07,d+.33],.058,tar);
      beam([a,y-.36,d+.22],[a,y-.07,d+.22],.019,iron);
      lightpot(a,y-.5,d+.22);
      setting(-a+.35,-.81);
      // Fish laid in shallow salt trays along the back, clear through the middle.
      for(const s of [-1,1])post(s*.87,-1.28,1.04,.05);
      box(0,1.03,-1.28,2.08,.12,.49,oak);
      for(let i=0;i<8;i++){
        const x=-.86+.24*i,y=1.12;
        beam([x-.09,y,-1.44],[x+.04,y+.008,-1.2],.084,i%3?0x9ab6ba:0xbd7556,.066,.49);
        tri([x+.04,y,-1.2],[x+.016,y,-1.08],[x+.135,y,-1.125],0x7d9c9b)
      }
    }else if(kind==='net'){
      // A hanging bag net. Alternate strips weave real diamond apertures.
      const W=2.12,H=2.07;
      for(const x of [-W,W])post(x,0,H+.51,.071);
      const top=rope([-W,H,0],[W,H,0],.39,14,.031);
      pennants([-W,H+.36,.03],[W,H+.36,.03],8);
      const net=(i,j)=>{
        const [x,y]=top(i/16);
        return [x,y-j*.141,-.235*sin(j*PI/8)*(1-(i/8-1)**2)+.022*sin(i*3+j*.77)]
      };
      for(let j=0;j<8;j++){
        for(let i=j%2;i<=16;i+=2){
          const a=net(i,j);
          for(const end of [-1,1]){
            if(i+end<0||i+end>16)continue;
            const b=net(i+end,j+1);
            face(a,b,[b[0]+.021,b[1],b[2]],[a[0]+.021,a[1],a[2]],j%2?line:0x79583a);
          }
        }
      }
      for(let i=1;i<16;i+=2){
        const [x,y,z]=net(i,0);
        drum(y-.049,.107,.069,i%4===1?accent:pale,6,x,z,.08);
        const [X,Y,Z]=net(i,8);
        drum(Y-.069,.086,.04,iron,5,X,Z,.055);
      }
      barrel(W-.27,.37,.24);
    }else if(kind==='catch'){
      for(const x of [-1.44,1.44])post(x,0,2.17,.086);
      beam([-1.68,2,0],[1.68,2,0],.103,oak);
      for(let i=0;i<7;i++){
        const x=-1.15+i*.378,y=1.67-rnd()*.32;
        beam([x,2,0],[x,y+.185,0],.018,line);
        const s=i%3===0?0xbb6f41:0x7f9993;
        lathe(x,0,6,[[y-.36,.01],[y-.204,.102],[y,.071],[y+.17,.032]],s);
        tri([x,y+.12,.012],[x-.106,y+.26,.015],[x+.106,y+.26,.018],s);
        box(x,y-.26,.086,.045,.041,.024,iron)
      }
      setting(-1.02,.46);
    }else if(kind==='lamp'){
      post(0,0,3.17,.104);
      beam([-.33,2.86,0],[.91,2.86,0],.095,larch);
      beam([0,2.34,0],[.56,2.86,0],.079,tar);
      beam([.76,2.85,0],[.76,2.57,0],.026,iron);
      lightpot(.76,2.36,0);
      for(let i=0;i<3;i++)drum(1.28+i*.073,.04,.137,i%2?accent:line,7)
    }
    return dressed(w,kind);
  }

  function wreck(site){
    const rnd=GX.rng(site.seed),w=Craft.start(Districts.isle,light);
    const {beam,box,lathe,face,tri}=w;
    // A beached hull with its stern torn away. The keel follows the beach;
    // ribs and strakes share the same section even at the fracture line.
    const pos=(i,h,s)=>{
      const t=i/12;
      const x=(t-.48)*7.65;
      const r=(1-.88*t**3)*(.88+.16*sin(t*PI))*s;
      return [x,.86*h-.33+.52*t*t+.19*h*s,r*(.29+1.04*h**.7)];
    };
    const plank=[0x72513c,0x886447,0x68503e,0x583d2e,0x966942];
    for(const side of [-1,1]){
      for(let i=0;i<12;i++){
        const h=.83+rnd()*.43;
        beam(pos(i,0,side),pos(i,.34,side),.121,tar);
        beam(pos(i,.34,side),pos(i,h,side),.133,0x6c4832,.137,.7);
        if(side===1&&i%3===2){
          beam(pos(i,.23,-1),pos(i,.23,1),.087,0x685342);
          const y=i===8?.62:.39;
          beam(pos(i,y,-1),pos(i,y,1),.24,0x7a604a,.089);
        }
      }
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+.91)/6,k=1+floor(rnd()*4);
        for(let i=k;i<12;i++){
          if(i<8&&rnd()<.19)continue;
          const color=j===4&&i>6?0x4a6e6a:plank[floor(rnd()*plank.length)];
          const lower=pos(i,a,side),upper=pos(i,b,side);
          face(lower,upper,pos(i+1,b,side),pos(i+1,a,side),color,.9+rnd()*.22);
          if(i===k)tri(lower,upper,pos(i-.8*rnd(),b-.05,side),color)
        }
      }
      beam(pos(12,0,side),pos(12,1.47,side),.16,tar);
      for(let j=7;j<12;j++)beam(pos(j,1,side),pos(j+1,1,side),.089,oak,.086);
    }
    beam(pos(12,.98,1),[4.58,1.66,.02],.129,0x625044,.151,.47);
    const mast=[-1.12,1.87,.84];
    beam([-.44,-.45,0],mast,.203,tar,.212,.4);
    beam([-.94,1.13,.32],[-1.35,2.26,.82],.088,larch,.081,.16);
    const hitch=pos(10,.94,-1);
    beam(mast,hitch,.032,line);
    // Frayed remnants hang from the fore-stay without a whole sail
    // occluding the player on the beach.
    const hem=(t,d)=>[mast[0]+(hitch[0]-mast[0])*t,mast[1]+(hitch[1]-mast[1])*t-d,
      mast[2]+(hitch[2]-mast[2])*t+.15*d*sin(t*22)];
    const torn=[.58,.73,.24,.39,.53,.17,0,.103,.24,.135,.07,0];
    for(let i=0;i<torn.length-1;i++){
      const a=i/16,b=(i+1)/16;
      face(hem(a,0),hem(b,0),hem(b,torn[i+1]),hem(a,torn[i]),
        i===2?0x883d2e:0xd6b785,.98,0,.71);
    }
    beam([-.12,.05,-.73],[1.23,.21,.97],.14,oak);
    for(let i=0;i<9;i++){
      const side=i%2?1:-1;
      box(-2.5+4.5*rnd(),.04+rnd()*.074,(1.4+rnd()*.61)*side,.36+rnd()*.98,.08,.145,i%3?oak:tar,rnd()-.5);
    }
    lathe(-2.34,.86,7,[[-.22,.285],[.265,.33],[.65,.27],[.65,.199],[.26,.21]],0x785134,.2,0,.37);
    return dressed(w,'riven keel')
  }

  // Sample the beach behind the last road marker. Candidate locations face
  // the tide, with clearance for the trade lane and the player's own pier.
  function port(route){
    const end=route.points.at(-1),south=route.from==='Dunmere';
    const side=south?1:-1,spots=[],rng=GX.rng((terrain.seed^(south?3711:9821))>>>0);
    for(const [kind,sx,sz,r,yaw] of [
      ['sail',-7,6,3,.32],['catch',6,5,1.9,-.29],['net',-12,3,2.4,.08],
      ['lamp',-3.7,2.9,.92,.2],['sail',12,12,3,-.49],['lamp',3.7,3.4,.92,-.5],
      ['net',9,7.4,2.4,.72],['catch',-9,12,1.9,.18]
    ]){
      let best,score=Infinity;
      const seed=floor(rng()*2147483647);
      for(let k=0;k<116;k++){
        const a=2.39996*k,t=.84*Math.sqrt(k);
        const u=sx+t*sin(a),v=sz+t*cos(a),x=end.x+side*u,z=end.z-side*v;
        if(v<1.8||abs(u)<r+2.48||u*sx<=0||!SH.inWorld(x,z,r+2))continue;
        const y=GH(x,z);
        if(y<WL+.24||SH.settlementAt(x,z,r+3))continue;
        if(spots.some(p=>hypot(p.x-x,p.z-z)<r+p.r+.65))continue;
        if(route.points.some(p=>abs(p.x-x)<r+2.27&&hypot(p.x-x,p.z-z)<r+2.27))continue;
        if(route.props.some(p=>hypot(p.x-x,p.z-z)<r+1.65))continue;
        const sl=SH.slopeAt(x,z);
        if(sl>.41||t+sl*5>=score)continue;
        let ok=true;
        for(let j=0;j<8;j++){
          const q=GH(x+cos(j*PI/4)*r,z+sin(j*PI/4)*r);
          if(q<WL+.067||abs(q-y)>r*.38)ok=false;
        }
        if(!ok||!free(x,z,r+.28))continue;
        score=t+sl*5;
        best={x,z,y,r,kind,seed,south,yaw:(south?0:PI)+yaw};
      }
      if(best)spots.push(best)
    }
    return spots;
  }
  // Sand bank and directional probes distinguish a true open coast from
  // a pond or a depression in a forest. No stones in navigable water.
  function shore(ch){
    const rnd=GX.rng((terrain.seed^Math.imul(ch.ci,3433)^Math.imul(ch.cj,31883))>>>0);
    const C=World.CH,x0=ch.ci*C,z0=ch.cj*C;
    if(z0+C<410||x0>=SH.HALF)return;
    let cliff,wash,gulls;
    for(let i=0;i<C;i+=4)for(let j=0;j<C;j+=4){
      const x=x0+i,z=z0+j,y=GH(x,z);
      if(y<WL-.41||y>WL+1.48||!SH.inWorld(x,z,8))continue;
      const gx=GH(x-1,z)-GH(x+1,z),gz=GH(x,z-1)-GH(x,z+1),sl=hypot(gx,gz)*.5;
      if(sl<.065)continue;
      const a=Math.atan2(gx,gz),sn=sin(a),co=cos(a),u=(l,d)=>x+co*l+sn*d,v=(l,d)=>z-sn*l+co*d;
      const h=(l,d)=>GH(u(l,d),v(l,d));
      if(h(0,7)>WL-.5||h(0,18)>WL-1.16||h(0,32)>WL-1.4||h(0,-5)<WL+.21)continue;
      if(!gulls)gulls={x:u(0,8),z:v(0,8),id:ch.ci*31+ch.cj*67};
      if(harbors.some(q=>hypot(q.x-x,q.z-z)<24)||SH.settlementAt(x,z,9))continue;
      if(sl>.29&&h(0,-4)>WL+1.17&&(!cliff||sl>cliff.sl))cliff={x,z,a,sl};
      if(sl>.19||abs(y-WL-.3)>.34||wash||!free(x,z,4.5))continue;
      const b=h(-3,0),c=h(3,0);
      if(abs(b-y)>.29||abs(c-y)>.29||min(b,c)<WL+.04||h(0,-2)>WL+1.25)continue;
      wash={x,z,y,seed:floor(rnd()*2147483647),yaw:a+(rnd()-.5)*.21,r:4.25}
    }
    if(!gulls)return;
    // A felled tree or a newly built wall can change a headland's
    // tessellation. Keep the wreck lottery independent of that detail.
    /* the slate headland stones were only for show (no collision on the server, nothing to mine), so they are no longer raised */
    // One hull to a stretch of shore: a chunk keeps its wreck only if it outranks all eight of its neighbours, so two never lie side by side.
    const rank=(i,j)=>(Math.imul(i,73856093)^Math.imul(j,19349663)^terrain.seed)>>>0,mine=rank(ch.ci,ch.cj);
    let lone=true;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if((i||j)&&rank(ch.ci+i,ch.cj+j)>=mine)lone=false;
    rnd();
    if(wash&&lone){
      const obj=wreck(wash);
      const {x,y,z,yaw}=wash;
      obj.position.set(x,y+.04,z);
      obj.rotation.set(min(.22,SH.slopeAt(x,z)),yaw,.013,'YXZ');
      scene.add(obj);wash.obj=obj;(globalThis.SunderWrecks||(globalThis.SunderWrecks=new Set())).add(wash);
    }else wash=null;
    return {gulls,cliff,wash};
  }
  function outcrop(q,rnd){
    const w=Craft.start(Districts.isle,light),{tri,face}=w,co=cos(q.a),sn=sin(q.a);
    const x=(s,t)=>q.x+s*co+t*sn,z=(s,t)=>q.z-s*sn+t*co;
    // Thin bedded faces fracture into a fan of dipping slate, following
    // the existing steep bank. Keep the exposed cap close to the hill.
    let count=0;
    const drift=rnd()*2-1,dip=.09+drift*.16;
    for(let k=-3;k<=3;k++){
      const s=k*1.93+(rnd()-.5)*1.04,extent=.46+rnd()*.74;
      const t=-1.1+.5*sin(k*1.26)+.65*drift;
      if(rnd()<.12)continue;
      for(let j=0;j<8;j++){
        const u=j?s+(rnd()-.5)*3.5:s;
        const v=j?t+.79+(rnd()-.5)*3.54:t;
        const a=x(u,v),b=z(u,v),base=GH(a,b);
        if(base<WL+.14||base>3.7||SH.slopeAt(a,b)<.19)continue;
        const scale=j===0?extent:j<3?.28+rnd()*.5:.09+rnd()*.24;
        const rx=scale*(.91+rnd()*.82),rz=scale*(.63+rnd()*.45),peak=scale*(.29+rnd()*.27);
        if(!free(a,b,rx))continue;
        const wheel=[],n=5+floor(rnd()*3),off=rnd()*1.2;
        for(let l=0;l<n;l++){
          const m=l*TAU/n+off,px=u+sin(m)*rx*(.78+.38*rnd()),pz=v+cos(m)*rz+dip*(px-u);
          const X=x(px,pz),Z=z(px,pz),h=GH(X,Z);
          const f=limit((h-WL+.06)/(abs(base-h)+.15));
          // Don't extend the offshore edge past the low-water mark.
          const dx=a+f*(X-a),dz=b+f*(Z-b),g=GH(dx,dz);
          const y=min(g+.71,base+peak-.17*(pz-v)+dip*(px-u)+.096*scale*rnd());
          wheel.push([[dx,g-.49,dz],[dx,y-.148*scale,dz],[dx*.81+a*.19,y,dz*.81+b*.19]]);
        }
        const stone=[0x706a5d,0x837b6b,0x877a68,0x7d7a71,0x635f59][floor(rnd()*5)];
        for(let l=0;l<n;l++){
          const A=wheel[l],B=wheel[(l+1)%n];
          const tint=.64+.31*rnd();
          face(A[0],B[0],B[1],A[1],stone,tint*.56,0,1.36);
          face(A[1],B[1],B[2],A[2],stone,tint,0,1.18);
          tri(A[2],B[2],[a,base+peak+.075*scale,b],stone,(j<3?1:.86)*(.92+.21*rnd()));
        }
        count++;
      }
    }
    if(!count)return;
    const obj=dressed(w,'slate headland');scene.add(obj);return obj;
  }
  // A single moving mesh for all nearby gulls. Their outer primaries
  // follow the wrist with a lag, then lock during a banking glide.
  function seabirds(){
    const g=new T.BufferGeometry();
    for(const k of ['position','color'])g.setAttribute(k,new T.BufferAttribute(new Float32Array(9*24*32),3).setUsage(T.DynamicDrawUsage));
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const o=new T.Mesh(g,m);
    o.name='Coast / gulls';o.frustumCulled=false;o.castShadow=true;
    scene.add(o);return o
  }
  function glide(centers){
    if(!centers.length||G.night>.97){
      if(flock)flock.visible=false;
      return
    }
    if(!flock)flock=seabirds();
    const g=flock.geometry,{position:p,color:c}=g.attributes;
    let k=0;
    const storm=Weather.rain||0,t=G.time||0;
    for(const {x,z,id} of centers){
      const f=sin(id)*5;
      const total=3+(abs(id)%3);
      for(let i=0;i<total;i++){
        const u=f+i*2.14,r=8.5+2.8*sin(u)+1.21*i;
        const a=t*(.33+.061*sin(u*1.82))+u+storm*.49;
        const X=x+r*sin(a)+2.06*sin(a*1.6+u),Z=z+.74*r*cos(a);
        const Y=5+1.6*sin(a*.87+i*.9)+i*.97+storm*1.6;
        const d=hypot(X-camera.position.x,Y-camera.position.y,Z-camera.position.z);
        if(d<4.5||d>85||Y<GH(X,Z)+2.5)continue;
        const yaw=Math.atan2(r*cos(a)+3.296*cos(a*1.6+u),-.74*r*sin(a)),sn=sin(yaw),co=cos(yaw);
        const scale=(.76+.12*sin(u))*limit((d-4.5)/4)*limit((85-d)/18)*limit((.97-(G.night||0))*7);
        const bank=.24*cos(a*.6+u)-.33;
        const beating=limit(.06+1.8*sin(t*1.05+i+u)+storm*.5);
        const phase=t*(17.2+sin(u)) +u;
        const joint=beating*.46*sin(phase)+.145;
        const tips=beating*.58*sin(phase-.84)-.18;
        const V=(l,h,q)=>[X+scale*(co*l+sn*q),Y+scale*(h+bank*l),Z+scale*(co*q-sn*l)];
        function tri(a,b,d,v=1,bill=false){
          for(const pt of [a,b,d]){
            p.setXYZ(k,...pt);c.setXYZ(k++,v,bill?v*.52:v,bill?v*.12:v*.984)
          }
        }
        const chest=V(0,.086,.061),foot=V(0,-.052,.024),neck=V(0,.086,.255),tail=V(0,-.015,-.29);
        for(const s of [-1,1]){
          const a=V(.075*s,0,.071),b=V(.073*s,.01,-.128),c=V(.062*s,.029,.23);
          tri(a,neck,c);tri(a,chest,neck);tri(chest,b,a);tri(a,b,foot,.82);tri(foot,c,a);
          tri(c,neck,V(0,.035,.359),.88,true);tri(b,chest,tail,.81);tri(foot,b,tail,.82);
          tri(b,V(.139*s,.012,-.327),tail);
          const e=V(.33*s,joint*.44,.119),f=V(.32*s,joint*.42,-.063),g=V(.55*s,joint*.48+tips*.17,.02);
          const h=V(.53*s,joint*.48+tips*.17,-.121),i=V(.816*s,joint*.48+tips*.39,-.196);
          tri(a,b,e,.83);tri(b,e,f,.88);tri(e,f,g,.77);tri(f,g,h,.71);tri(g,h,i,.081);
          tri(i,h,V(.676*s,joint*.49+tips*.283,-.188),.096)
        }
      }
    }
    g.setDrawRange(0,k);p.needsUpdate=true;c.needsUpdate=true;
    if(k)g.computeVertexNormals();
    flock.visible=!!k;
  }
  function dispose(obj){
    if(!obj)return;
    scene.remove(obj);obj.geometry.dispose();obj.material.dispose()
  }
  function release(l){
    dispose(l?.cliff?.obj);dispose(l?.wash?.obj);if(l?.wash)globalThis.SunderWrecks?.delete(l.wash);
  }
  function clear(){
    for(const v of groynes.values())release(v);
    groynes.clear();
    for(const p of harbors)for(const s of p.sites||[])dispose(s.obj);
    harbors.length=0;
    dispose(flock);flock=null;
    terrain=null;culled=0;
  }
  function enable(on){
    active=!!on;
    if(!on)clear();
  }
  function update(){
    if(!active)return;
    const p=G.camTarget;
    if(terrain!==SH.terrain()){
      clear();terrain=SH.terrain();
      for(const r of SH.trails.routes())if(r.coast){
        const end=r.points.at(-1);
        harbors.push({x:end.x,z:end.z,route:r});
      }
    }
    if(!terrain)return;
    light.value=(.041+.95*(G.night||0))*(.968+.045*sin((G.time||0)*8.1));
    const check=culled++%13===0;
    const centers=[];
    for(const h of harbors){
      const close=hypot(h.x-p.x,h.z-p.z)<106;
      if(close&&!h.sites){
        h.sites=port(h.route);
        for(const s of h.sites){
          const o=outfitter(s);
          o.position.set(s.x,s.y,s.z);o.rotation.y=s.yaw;
          s.obj=o;scene.add(o)
        }
      }
      if(close)centers.push({x:h.x,z:h.z+(h.route.from==='Dunmere'?9:-9),id:13});
      for(const s of h.sites||[]){
        if(check||s.blocked===undefined)s.blocked=!free(s.x,s.z,s.r);
        const player=G.player?.pos;
        const hide=s.kind==='sail'&&player&&hypot(player.x-s.x,player.z-s.z)<s.r;
        s.obj.visible=close&&!s.blocked&&!hide
      }
    }
    for(const [ch,q] of groynes)if(!ch.ground.parent){
      release(q);groynes.delete(ch);
    }
    const C=World.CH;
    if(p.z>290&&p.x<SH.DUN.x)for(const ch of World.chunks.values()){
      const close=hypot((ch.ci+.5)*C-p.x,(ch.cj+.5)*C-p.z)<130;
      if(close&&!groynes.has(ch))groynes.set(ch,shore(ch));
      const q=groynes.get(ch);
      if(!q)continue;
      const {cliff,wash,gulls}=q;
      if(cliff?.obj)cliff.obj.visible=close&&ch.ground.visible;
      if(wash?.obj){
        if(check||wash.blocked===undefined)wash.blocked=!free(wash.x,wash.z,wash.r);
        wash.obj.visible=close&&ch.ground.visible&&!wash.blocked;
      }
      if(centers.length<3&&hypot(gulls.x-p.x,gulls.z-p.z)<65&&
        !centers.some(c=>hypot(c.x-gulls.x,c.z-gulls.z)<43))centers.push(gulls)
    }
    /* the gulls are real birds now, kept by the server; the painted flock stays grounded */
    if(flock)flock.visible=false;
  }
  return {enable,update,reset:clear};
})();
