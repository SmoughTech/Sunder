/* Sunder local art test | Frogman body.
   All dimensions are local to the original animated bone groups. A segment
   remains independently removable, even where different materials meet. */
window.frogBody = function frogBody(c, kit) {
  const T=THREE, V=T.Vector3, {sin,cos,PI,sqrt,exp}=Math, tau=PI*2;
  const {skin,belly,dark,lip}=kit, dress=!!c.equip.chest;
  const cloth = new T.MeshStandardMaterial({color:0x302928,roughness:.93});
  const russet = new T.MeshStandardMaterial({color:0x48251b,roughness:.72});
  const leather = new T.MeshStandardMaterial({color:0x281a14,roughness:.64});
  const binding = new T.MeshStandardMaterial({color:0x724029,roughness:.62});
  const cord = new T.MeshStandardMaterial({color:0xaf804a,roughness:.79});
  const brass = new T.MeshStandardMaterial({color:0xd69947,roughness:.37,metalness:.72});
  const gauss=(x,w)=>exp(-x*x/(w*w));
  const mix=(a,b,t)=>a+(b-a)*t;
  const table=new Map();
  let part;
  // Store surfaces together by material. The skin shader samples coordinates
  // in the segment's own frame, so matching markings extend across contours.
  function surface(m,n,h,fn,wrap=false,rev=false) {
    if (!part) return;
    if (!table.has(part)) table.set(part,new Map());
    const groups=table.get(part);
    if (!groups.has(m)) groups.set(m,{p:[],uv:[],i:[]});
    const {p,uv,i}=groups.get(m), offset=p.length/3, w=wrap?n:n+1;
    for(let j=0;j<=h;j++) for(let k=0;k<w;k++){
      const u=k/n,v=j/h,xyz=fn(u,v); p.push(...xyz); uv.push(u,v);
      if(j===h||k===n)continue;
      const a=offset+j*w+k,b=offset+j*w+(k+1)%w;
      if(rev)i.push(a,a+w,b,b,a+w,b+w);
      else i.push(a,b,a+w,b,b+w,a+w);
    }
  }
  function bead(m,at,rx,ry=rx,rz=rx,n=10) {
    surface(m,n,Math.max(5,Math.round(n*.6)),(u,v)=>{
      const a=u*tau,b=(v-.5)*(PI-.0001),t=cos(b);
      return [at[0]+rx*sin(a)*t,at[1]+ry*sin(b),at[2]+rz*cos(a)*t];
    },true);
  }
  function strand(m,ps,r,n=8,h=ps.length*3) {
    const cv=new T.CatmullRomCurve3(ps.map(p=>new V(...p)));
    const frames=cv.computeFrenetFrames(h,false), pts=cv.getSpacedPoints(h);
    surface(m,n,h,(u,v)=>{
      const k=Math.round(v*h),d=typeof r==='function'?r(v):r;
      return pts[k].clone().addScaledVector(frames.normals[k],cos(u*tau)*d)
        .addScaledVector(frames.binormals[k],sin(u*tau)*d).toArray();
    },true);
  }
  // Interpolated cross-sections: height, breadth, depth, fore and side offsets.
  function shape(rings,warp) {
    const keys=rings.map(([y,x,z,d=0,s=0])=>[y,x,z,d,s]);
    return function(a,t,pad=0){
      const q=Math.min(.999999,Math.max(0,t))*(keys.length-1),i=Math.floor(q),r=q-i;
      const A=keys[Math.max(0,i-1)],B=keys[i],C=keys[i+1],D=keys[Math.min(i+2,keys.length-1)];
      const [y,x,z,d,s]=B.map((b,j)=>{
        const a=A[j],c=C[j],d=D[j];
        return b+.5*r*((c-a)+r*((2*a-5*b+4*c-d)+r*(-a+3*b-3*c+d)));
      });
      const f=warp?warp(a,y,t):0;
      return [s+sin(a)*(Math.max(.0002,x)+pad+f),y,d+cos(a)*(Math.max(.0002,z)+pad+f)];
    };
  }
  function sweep(m,fn,n=24,h=26){
    surface(m,n,h,(u,v)=>fn(tau*(u-.5),v),true);
  }
  function fleck(fn,a,t,w,h,m) {
    surface(m,11,3,(u,v)=>{
      const f=v*.997+.003;
      return fn(a+w*f*sin(tau*u),t+h*f*cos(tau*u),.0007+.0018*(1-f*f));
    },true);
  }
  function raised(m,fn,a0,t0,a1,t1,r,bend=0){
    const arc=Array.from({length:9},(_,i)=>fn(mix(a0,a1,i/8)+sin(i*PI/8)*bend,mix(t0,t1,i/8),-.0004));
    strand(m,arc,t=>r*Math.pow(sin(PI*t),.52),7,14);
  }

  part=c.segs.torso;
  if (dress) {
    sweep(cloth,shape([[-.06,.01,.01],[0,.14,.085],[.16,.135,.08],[.28,.144,.087],[.405,.165,.10],[.465,.165,.10],[.51,.123,.083],[.535,.09,.065],[.55,.01,.01]]));
    sweep(skin,shape([[.46,.074,.065],[.502,.116,.081],[.55,.11,.081,.007],[.61,.072,.045],[.645,.004,.004]]));
    bead(belly,[0,.568,.055],.097,.056,.054,24);
  } else {
    // A broad shoulder girdle that rolls into the throat. The ribs, pectoral
    // groove and breathing folds are on the same continuous surface.
    const body=shape([
      [-.071,.045,.047],[-.029,.156,.1],[.036,.167,.115],[.105,.156,.115,.01],
      [.182,.174,.138,.013],[.248,.181,.142,.01],[.315,.174,.131,.005],
      [.366,.176,.129],[.414,.189,.124,-.004],[.467,.187,.108,-.009],
      [.502,.164,.093,-.006],[.529,.126,.086,.003],[.575,.117,.089,.012],
      [.609,.106,.074,.021],[.63,.008,.004,.015]
    ],(a,y)=>{
      const b=Math.abs(a);
      return gauss(y-.402,.05)*(.009*gauss(b-.53,.56)-.003*gauss(b,.19))
        -.002*gauss(y-.353-.017*b,.025)*gauss(b-.48,.56)
        -.003*gauss(b,.09)*gauss(y-.27,.11)
        +.009*gauss(y-.227,.082)*gauss(b,.74)
        +.006*gauss(b-2.62,.23)*gauss(y-.355,.196)
        -.006*gauss(b-PI,.09)*gauss(y-.38,.13);
    });
    sweep(skin,body,56,57);
    const pale=(v,s)=>s*(.801+.145*sin(PI*v)+.124*gauss(v-.23,.12)-.14*gauss(v-.56,.1)+.046*sin(17*v+s*.6)+.018*sin(51*v+s));
    surface(belly,36,56,(u,v)=>{
      const t=.19+v*.753,a=pale(v,2*u-1);
      const p=body(a,t,.0028+.006*gauss(v-.41,.33)*sin(u*PI));
      if(v>.70)p[2]+=(.012+.002*sin(v*127))*gauss(v-.88,.11)*sin(u*PI);
      return p;
    });
    for(const s of [-1,1]) {
      raised(skin,body,s*2.06,.23,s*2.37,.849,.0095,s*.095);
      raised(lip,body,s*2.07,.31,s*2.365,.814,.0041,s*.093);
      raised(skin,body,s*1.53,.315,s*1.92,.618,.0055,s*.047);
      for(let i=0;i<27;i++){
        const t=.262+.514*((i*.617+.015*s)%1),a=s*(1.12+1.90*((i*.17931+.338)%1));
        const r=.031+.118*Math.pow(cos(i*5.189),4);
        fleck(body,a,t,r,r*.168,i%7===3?lip:dark);
      }
      for(let i=0;i<14;i++){
        const v=(i+.42)/15.5;
        fleck(body,pale(v,s)+s*(.063+.027*sin(i*1.94)),.19+.75*v,.024+.021*cos(i*2.2)**2,.006+.005*sin(i*1.33)**2,lip);
      }
    }
    if(!c.studioWrap){
    // Soft wrap, rolled edges, crossed sash with an offset knot.
    const waist=(a,t,lift=0)=>{
      const side=sin(a), front=cos(a), width=Math.abs(side);
      const drop=1-Math.min(1,Math.pow(width/.675,5));
      const hem=-.061-.019*(1-width)-drop*(.149-.067*width)+.006*sin(a*13)+.004*sin(a*21+.4);
      const l=.036+.014*side, h=.117+.024*side;
      const y=t<0?mix(l,hem,-t):mix(l,h,t);
      const k=Math.max(0,-t), r=Math.max(0,t);
      const fold=.008*sin(13*a+1.25*t)+.003*sin(26*a+2.2*t);
      const rad=.190-.033*r+.030*k;
      const dz=.151-.024*r+.034*k;
      return [(rad+k*fold+lift)*side,y,(dz+k*fold+lift)*front+.004+.022*k+.005*r];
    };
    surface(leather,144,15,(u,v)=>waist(tau*u,v-1),true);
    surface(leather,96,5,(u,v)=>waist(tau*u,v),true);
    function ribbon(a0,a1,b0,b1,r,m){
      surface(m,96,3,(u,v)=>waist(u*tau,mix(a0+a1*sin(tau*u+.32),b0+b1*sin(tau*u+.32),v),r+.0018*sin(v*PI)),true);
    }
    ribbon(.02,0,.356,.01,.003,russet);
    ribbon(.764,0,1.0,0,.0025,leather);
    ribbon(.954,0,1.0,0,.004,binding);
    ribbon(.02,-.14,.47,-.12,.006,leather);
    ribbon(.04,-.14,.452,-.12,.008,binding);
    ribbon(.069,-.14,.418,-.12,.010,russet);
    // The two apron panels follow the same flared support as the skirt.
    for(const origin of [0,PI]){
      const panel=(u,v,lift=0)=>{
        const a=origin+(2*u-1)*(.58-.126*(1-v))-.049*(1-v);
        const p=waist(a,v-1,.008+lift+.002*cos(a*25)*(1-v));
        p[1]-=(1-v)*(.012+.016*Math.abs(u-.5));return p;
      };
      surface(russet,52,18,(u,v)=>panel(u,v));
      for(const q of [0,1]){
        strand(binding,Array.from({length:14},(_,j)=>panel(q,j/13)),.0038,6,16);
        for(let k=0;k<11;k++)strand(cord,[.15,.42,.74].map(d=>panel(q?.953:.047,(k+d)*.083,.0017)),.00097,5,2);
      }
      strand(binding,Array.from({length:31},(_,j)=>panel(j/30,0)),.0036,6,38);
      for(const q of [.10,.90])bead(brass,panel(q,.866,.003),.0052);
    }
    ribbon(.21,.15,.81,.15,.014,leather);
    ribbon(.238,.15,.769,.15,.016,russet);
    for(let i=0;i<56;i++){
      const a=i*tau/56;
      strand(cord,[a,a+.037,a+.073].map(f=>waist(f,.664+.15*sin(f+.32),.019)),.0012,4,3);
      if(i%6===1)bead(brass,waist(a,.427+.15*sin(a+.32),.019),.0066);
    }
    // Knotted leather laces and small brass beads on the left hip.
    const knot=waist(.838,.61,.026);
    bead(leather,knot,.03,.027,.03,15);
    for(let i=0;i<3;i++){
      const line=[];
      for(let k=0;k<13;k++){
        const t=k/12*tau, d=.03+.002*cos(t*3);
        line.push([knot[0]+d*cos(t),knot[1]+(i-1)*.012+.011*cos(t+.7),knot[2]+d*sin(t)]);
      }
      strand(i===1?cord:binding,line,.0068,6,20);
    }
    for(let j=0;j<2;j++){
      const end=[.179+j*.034,-.145+j*.039,.167-j*.025];
      strand(j?binding:russet,[knot,[.172+j*.020,.018,.133-j*.02],[.193+j*.02,-.052,.143-j*.022],end],.0076,7,13);
      bead(brass,end,.010,.014,.010);
    }
    }
  }
  for(const side of ['L','R']){
    const s=side==='R'?1:-1, suit=dress?cloth:skin;
    part=c.segs['uArm'+side];
    const arm=shape([
      [-.062,.004,.005,0,-.016*s],[-.044,.045,.044,0,-.01*s],[.004,.064,.066],
      [.071,.064,.06,-.002,.005*s],[.107,.055,.056],[.161,.05,.059,-.002],
      [.208,.045,.05,-.008],[.25,.042,.043,-.003],[.282,.041,.041],[.312,.012,.015]
    ].map(([y,x,z,d,o])=>[y,x*(dress?.846:1),z*(dress?.827:1),d,o]),
    (a,y)=>.008*gauss(y-.139,.061)*gauss(a,.78)-.005*gauss(y-.103,.011)*gauss(a-s,.59));
    sweep(suit,arm,28,29);
    if(!dress) {
      raised(skin,arm,2.22*s,.078,1.81*s,.714,.005,-.26*s);
      for(let i=0;i<11;i++)fleck(arm,s*(1.49+.87*cos(i*5)),.17+i*.051,.08+.12*cos(i*2.3)**2,.023+.018*sin(i)**2,i===4?lip:dark);
    }
    part=c.segs['fArm'+side];
    const fore=shape([[-.036,.009,.01],[-.013,.036,.036],[.022,.045,.048,-.005],[.066,.054,.052,-.004,.003*s],[.115,.049,.044],[.174,.033,.036],[.21,.027,.03],[.23,.022,.027],[.245,.008,.009]]
      .map(([y,x,z,d,o])=>[y,x*(dress?.825:1),z*(dress?.87:1),d,o]),
      (a,y)=>.0041*gauss(a-s*1.07,.62)*gauss(y-.094,.066));
    sweep(suit,fore,26,24);
    if(!dress) {
      raised(skin,fore,s*1.76,.155,s*1.29,.788,.0047,-s*.17);
      raised(lip,fore,s*1.77,.226,s*1.31,.715,.0026,-s*.17);
      for(let i=0;i<9;i++)fleck(fore,s*(.957+.61*cos(i*5.2)),.205+i*.058,.115+.127*sin(i*2.39)**2,.018+.016*sin(i)**2,i%4?dark:lip);
    }
    if(!c.studioHands){
    const closed=!!(side==='R'?c.equip.main:c.equip.off);
    if(closed){
      sweep(skin,shape([[.192,.019,.018],[.221,.028,.03],[.258,.036,.045,.001,.009*s],[.281,.036,.045,.001,.012*s],[.31,.028,.036,.002,.013*s],[.321,.006,.012,.004,.016*s]]),20,17);
      for(let i=-1;i<=1;i++){
        const z=i*.028,tip=[-.029*s,.268,z];
        strand(skin,[[.021*s,.274,z],[.023*s,.308,z],[.004*s,.32,z],[-.025*s,.301,z],tip],t=>.0156-.003*t,10,14);
        bead(lip,tip,.013,.014,.012);
      }
      strand(skin,[[0,.241,.02],[-.022*s,.245,.039],[-.038*s,.265,.028],[-.039*s,.292,.016]],.016,10,14);
      bead(lip,[-.039*s,.292,.016],.015,.017,.014);
    } else {
      sweep(skin,shape([[.193,.016,.023],[.222,.028,.03],[.255,.029,.043],[.28,.024,.044],[.297,.009,.032],[.302,.001,.006]]),22,16);
      const lengths=[.365,.386,.347],fingers=[];
      for(let i=-1;i<=1;i++){
        const y=lengths[i+1],z=.062*i-.015;
        const ray=[[-s*.006,.26,i*.027],[s*.005,.297,.037*i],[s*(.011-.024*i),(y+.30)/2,i*.048-.006],[s*(.003-.035*i),y-.017,z+.004],[s*(-.007-.040*i),y,z]];
        strand(skin,ray,t=>.014-.005*t+.002*sin(3*PI*t)**2,9,14);
        bead(lip,ray[4],.012,.017,.015,12);
        fingers.push(new T.CatmullRomCurve3(ray.map(p=>new V(...p))));
      }
      for(let i=0;i<2;i++) {
        const fn=(u,v,shell)=>{
          const k=v*(.7-.155*sin(u*PI));
          const p=fingers[i].getPoint(k).lerp(fingers[i+1].getPoint(k),u);p.x+=s*(shell*.0018-.004*sin(u*PI)); return p.toArray();
        };
        for(const d of [-1,1])surface(lip,6,9,(u,v)=>fn(u,v,d),false,s*d>0);
      }
      const thumb=[[-.002*s,.231,.021],[-.021*s,.254,.04],[-.032*s,.27,.065],[-.044*s,.294,.076]];
      strand(skin,thumb,t=>.018-.006*t,9,12); bead(lip,thumb[3],.013,.018,.016);
    }
    }
    // Folded hindquarters: the quadriceps swell on the outer edge and the
    // tendon narrows before the ankle. The bone lengths remain unchanged.
    part=c.segs['thigh'+side];
    const thigh=shape([
      [-.046,.023,.044],[-.017,.063,.074],[.028,.087,.103,0,.006*s],[.106,.095,.11,.005,.009*s],
      [.177,.092,.101,.009,.011*s],[.254,.077,.087,.01,.006*s],
      [.32,.061,.071,.008],[.372,.058,.06,.004],[.409,.055,.062,.01],[.445,.041,.043,.008],[.461,.007,.012]
    ].map(([y,x,z,d,o])=>[y,x*(dress?.81:1),z*(dress?.78:1),d,o]),
    (a,y)=>.008*gauss(a+s*.5,.49)*gauss(y-.277,.048)-.006*gauss(a-s*1.12,.17)*gauss(y-.225,.13)+.005*gauss(a,.52)*gauss(y-.399,.039));
    sweep(suit,thigh,28,32);
    if(!dress){
      raised(skin,thigh,s*1.83,.137,s*1.46,.729,.006,-s*.211);
      raised(lip,thigh,s*1.84,.25,s*1.46,.716,.0027,-s*.144);
      for(let i=0;i<12;i++)fleck(thigh,s*(1.39+.793*sin(i*5.12)),.23+.456*(i*.618%1),.094+.112*cos(i)**2,.016+.028*sin(i)**2,i%5===1?lip:dark);
      
    }
    part=c.segs['shin'+side];
    const calf=shape([
      [-.046,.017,.016],[-.009,.05,.05],[.04,.052,.063,-.014],[.101,.065,.074,-.021,.005*s],
      [.143,.062,.075,-.027,.007*s],[.211,.049,.058,-.026,.004*s],[.276,.038,.047,-.013],
      [.348,.032,.039,-.006],[.398,.035,.041],[.428,.026,.033],[.452,.008,.01]
    ].map(([y,x,z,d,o])=>[y,x*(dress?.8:1),z*(dress?.715:1),(d||0)*(dress?.55:1),o]),
    (a,y)=>.005*gauss(a,.28)*gauss(y-.17,.16));
    sweep(suit,calf,26,30);
    if(!dress){
      raised(skin,calf,s*.427,.159,s*.484,.816,.0058,s*.166);
      raised(lip,calf,s*.416,.159,s*.485,.74,.0027,s*.161);
      for(let i=0;i<9;i++)fleck(calf,s*(1.61+.77*cos(i*5.12)),.15+.484*(i*.617%1),.147+.149*cos(i)**2,.02+.017*sin(i)**2,i%4===0?lip:dark);
    }else sweep(skin,shape([[.339,.026,.032,-.004],[.367,.033,.039],[.408,.036,.041],[.44,.026,.032],[.452,.011,.014]]),18,12);

    part=c.segs['foot'+side];
    // The toe bone tilts down, so the sole height rises in foot-local space.
    const floor=y=>-.056+.292*y;
    const heel=shape([
      [-.056,.004,.003,.023],[-.049,.03,.024,.028],[-.023,.043,.045,.046],[.004,.047,.050,.051],
      [.036,.042,.036,.037],[.072,.05,.027,.027],[.102,.054,.021,.022],
      [.124,.047,.018,.018],[.141,.029,.012,.014],[.154,.005,.004,.011]
    ].map(([y,x,z,d])=>[y,x,z,d+floor(y)]));
    sweep(skin,heel,26,23);
    const toes=[];
    for(let k=0;k<4;k++){
      const x=s*[-.084,-.031,.035,.093][k],y=[.188,.226,.238,.202][k];
      const at=(u,v,d)=>[x*u,v,d+floor(v)];
      const points=[at(.22,.047,.041),at(.41,.091,.033),at(.72,y*.73,.02),at(.92,y-.024,.02),at(1,y,.012)];
      const cv=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
      toes.push(cv);
      strand(skin,points,t=>.009+.005*(1-t)+.0025*cos(3*PI*t)**2,9,14);
      bead(lip,at(1,y,.011),.017,.020,.011,12);
      bead(skin,at(.98,y-.003,.015),.014,.018,.009,10);
    }
    for(let k=0;k<3;k++){
      const thumb=toes[k],finger=toes[k+1];
      function web(u,v,sgn){
        const t=v*(.874-.209*sin(PI*u));
        const p=thumb.getPoint(t).lerp(finger.getPoint(t),u);
        p.z+=sgn*.00185-.006*sin(PI*u);return p.toArray();
      }
      for(const d of [1,-1])surface(lip,10,12,(u,v)=>web(u,v,d),false,s*d<0);
      strand(skin,Array.from({length:9},(_,i)=>web(i/8,1,0)),.0026,6,14);
    }
  }
  for (const [seg,groups] of table) for (const [m,b] of groups){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    geom.setIndex(b.i);
    geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,m);
    mesh.name='Marsh | '+(seg.userData.seg||'body');
    mesh.castShadow=mesh.receiveShadow=true;
    seg.add(mesh);
  }
};


