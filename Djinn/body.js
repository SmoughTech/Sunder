/* Djinn anatomy. All shapes and highlights are in segment coordinates.
   Batch the organic surfaces per bone and finish to retain the original poses. */
window.djinnBody=function(c,k){
  'use strict';
  const T=THREE,V=T.Vector3,{sin,cos,exp,abs,pow,PI,sqrt,min,max}=Math,tau=2*PI;
  const {skin,dark,gold,lightGold,copper,glow,armored}=k, fit=armored?.947:1;
  const smooth=(a,b,x)=>{const v=min(1,max(0,(x-a)/(b-a)));return v*v*(3-2*v)};
  const mix=(a,b,r)=>a+r*(b-a), g=(x,d)=>exp(-x*x/(d*d));
  const shade=new T.MeshStandardMaterial({color:0x212049,roughness:.4,metalness:.5});
  const nail=new T.MeshStandardMaterial({color:0x7678b8,roughness:.32,metalness:.33});
  let parent=c.segs.torso;
  const groups=new Map();
  function patch(m,n,h,fn,wrap=true,flip=false){
    if(!parent)return;
    if(!groups.has(parent))groups.set(parent,new Map());
    const bag=groups.get(parent);
    if(!bag.has(m))bag.set(m,{pos:[],uv:[],idx:[]});
    const {pos,uv,idx}=bag.get(m),start=pos.length/3, w=n+(wrap?0:1);
    for(let j=0;j<=h;j++)for(let i=0;i<w;i++){
      pos.push(...fn(i/n,j/h));uv.push(i/n,j/h);
      if(j===h||i===n)continue;
      const a=start+j*w+i,b=start+j*w+(i+1)%w;
      if(flip)idx.push(a,a+w,b,b,a+w,b+w);
      else idx.push(a,b,a+w,b,b+w,a+w);
    }
  }
  function bulb(m,at,x,y=x,z=x,n=12){
    patch(m,n,Math.floor(n*.7),(u,v)=>{
      const a=tau*u,b=(v-.5)*(PI-.001);
      return [at[0]+x*sin(a)*cos(b),at[1]+y*sin(b),at[2]+z*cos(a)*cos(b)];
    });
  }
  function tube(m,ps,r,n=7,h=12){
    const path=new T.CatmullRomCurve3(ps.map(p=>new V(...p)));
    const frame=path.computeFrenetFrames(h,false),pts=path.getSpacedPoints(h);
    patch(m,n,h,(u,v)=>{
      const i=Math.round(v*h),rad=typeof r==='function'?r(v):r;
      return pts[i].clone().addScaledVector(frame.normals[i],cos(u*tau)*rad)
        .addScaledVector(frame.binormals[i],sin(u*tau)*rad).toArray();
    });
  }
  // Radii interpolate in height. The continuous skin is displaced into muscle
  // groups, keeping the markings conformal as they wrap around the body.
  function contour(keys,warp){
    const Q=keys.map(([y,x,z=x,f=0])=>[y,x,z,f]);
    return (a,y,offset=0)=>{
      let i=0;while(i<Q.length-2&&Q[i+1][0]<y)i++;
      const A=Q[max(0,i-1)],B=Q[i],C=Q[i+1],D=Q[min(Q.length-1,i+2)];
      const t=max(0,min((y-B[0])/(C[0]-B[0]),1));
      const at=j=>{
        const b=B[j],c=C[j],da=(c-A[j])*(C[0]-B[0])/(C[0]-A[0]),db=(D[j]-b)*(C[0]-B[0])/(D[0]-B[0]);
        return b+t*(da+t*((3*(c-b)-2*da-db)+t*(2*(b-c)+da+db)));
      };
      const d=warp?warp(Math.atan2(sin(a),cos(a)),y):0;
      const s=mix(fit,1,smooth(.48,.55,y));
      return [sin(a)*(max(.00025,at(1)+d)*s+offset), y, at(3)+(max(.00025,at(2)+d)*s+offset)*cos(a)];
    }
  }
  function lathe(m,fn,bottom,top,n,h,delta=0){
    patch(m,n,h,(u,v)=>fn(tau*u,mix(bottom,top,v),delta));
  }
  function inlay(m,fn,path,r,n=32,base=.0005){
    const cv=new T.CatmullRomCurve3(path.map(([a,y])=>new V(a,y,0)));
    const points=Array.from({length:n+1},(_,i)=>{const q=cv.getPoint(i/n);return fn(q.x,q.y,base)});
    tube(m,points,t=>r*(.015+.985*pow(max(0,sin(PI*t)),.48)),6,n);
  }
  function stone(m,fn,a,y,r,offset=.001){
    bulb(m,fn(a,y,offset),r,r,r,9);
  }
  const trunk=contour([
    [-.038,.122,.11],[0,.145,.124],[.067,.138,.10],[.126,.132,.098],
    [.188,.143,.106],[.253,.160,.108],[.304,.18,.112],
    [.341,.192,.112],[.388,.203,.121],[.443,.211,.118],[.46,.212,.115],
    [.484,.206,.106],[.499,.182,.093],[.527,.134,.084],
    [.548,.098,.077],[.571,.078,.071],[.612,.072,.068,.002],[.64,.064,.054,.006],
    [.654,.012,.015]
  ],(a,y)=>{
    const x=abs(a);
    if(x<1.56){
      const pec=.028*g(y-.392-.016*x,.064)*g(x-.49,.49)
        +.009*g(y-.386,.046)*g(x-.24,.22)
        -.008*g(x,.051)*g(y-.371,.095)
        -.009*g(y-.323-.021*x*x,.010)*g(x-.45,.47);
      const rib=.008*g(x-.88,.16)*g(y-.243,.09)
        +.009*g(x-1.05,.25)*g(y-.27,.08)*pow(.5+.5*cos(169*y-5*x),2)
        -.005*g(x-.589,.09)*g(y-.22,.1);
      const abdomen=g(x-.275,.258)*(.014*g(y-.285,.029)+.013*g(y-.222,.03)+.011*g(y-.155,.027))
        -.004*g(x,.05)*g(y-.24,.128)-.006*g(x,.043)*g(y-.10,.007)
        +.006*g(x-.86,.17)*g(y-.135,.055);
      const collar=.007*g(y-.473-.022*x+.008*cos(3*x),.011)*g(x-.6,.58)
        -.004*g(x,.16)*g(y-.485,.026)+.007*g(x-.24-(y-.5)*6,.17)*g(y-.545,.059)
        +.0048*g(x,.21)*g(y-.563,.016);
      return pec+rib+abdomen+collar;
    }
    const x2=PI-x;
    return .021*g(x2-.57,.38)*g(y-.415,.081)
      +.014*g(x2-.3,.15)*g(y-.293,.164)
      -.008*g(x2,.064)*g(y-.34,.173)
      +.011*g(x2-1,.39)*g(y-.351,.069)
      +.008*g(x2-.36,.28)*g(y-.534,.045);
  });
  lathe(skin,trunk,-.038,.654,armored?52:84,armored?50:106);
  // Interlocking compass-star and wisps around the sternum. The fine
  // illuminated marks widen into lacquered bands on each upper arm.
  if(!armored){
    for(const s of [-1,1]){
      const path=pts=>pts.map(([x,y])=>[x*s,y]);
      inlay(glow,trunk,path([[0,.338],[.084,.373],[.215,.39],[.092,.412],[0,.46]]),.0039);
      inlay(lightGold,trunk,path([[.018,.328],[.18,.361],[.44,.374],[.77,.41],[.93,.469]]),.0026);
      inlay(glow,trunk,path([[.195,.413],[.31,.431],[.52,.425],[.675,.438],[.86,.467]]),.0032);
      inlay(gold,trunk,path([[.263,.391],[.535,.401],[.714,.426]]),.0017,18);
      inlay(glow,trunk,path([[.032,.318],[.087,.302],[.04,.278],[.007,.246]]),.0023,18);
      inlay(glow,trunk,path([[1.28,.365],[1.11,.314],[.809,.27],[.681,.225],[.889,.176],[1.047,.219],[.944,.243]]),.0037,45);
      inlay(gold,trunk,path([[1.221,.298],[.987,.27],[.806,.227],[.937,.196]]),.0021);
      inlay(glow,trunk,path([[1.28,.257],[1.34,.214],[1.02,.152],[.88,.093]]),.003);
      inlay(lightGold,trunk,path([[PI,.446],[2.92,.416],[2.59,.40],[2.27,.427],[2.08,.482]]),.0038);
      inlay(glow,trunk,path([[PI,.411],[2.853,.386],[2.43,.381],[2.094,.311],[2.26,.253],[2.44,.309],[2.31,.338]]),.0038);
      inlay(gold,trunk,path([[2.798,.452],[2.467,.44],[2.232,.461]]),.0022);
      inlay(glow,trunk,path([[PI,.421],[2.945,.387],[PI,.328]]),.0041);
      inlay(gold,trunk,path([[PI,.304],[2.768,.338],[2.667,.285],[2.88,.208],[PI,.102]]),.0034);
      for(const p of [[.32,.411],[.43,.406],[.208,.366],[.902,.216],[1.067,.253],[2.316,.308],[2.903,.287]])stone(glow,trunk,p[0]*s,p[1],.0038);
    }
    for(const [face,center] of [[0,.39],[PI,.372]]){
      for(const d of [-1,1])inlay(lightGold,trunk,[[face,center+.024],[face+d*.072,center],[face,center-.024]],.005,15);
      stone(glow,trunk,face,center,.009);
    }
    for(let i=0;i<5;i++)stone(glow,trunk,PI,.204+i*.019,.002+i*.00065);
  }
  for(const side of ['R','L']){
    const out=side==='R'?1:-1;
    parent=c.segs['uArm'+side];
    const upper=contour([
      [-.077,.002,.002],[-.069,.036],[-.046,.069],[-.008,.088,.082],[.035,.089,.081],
      [.072,.078,.074],[.113,.064,.061],[.148,.062,.061],
      [.174,.061,.063],[.209,.052,.057],[.251,.042,.042],[.285,.043,.045],[.305,.032],[.321,.001]
    ],(a,y)=>{
      const b=a*out;
      return .011*g(b-.36,.92)*g(y-.165,.056)+.008*g(b-2.14,.62)*g(y-.17,.085)
        +.009*g(b-1.41,.97)*g(y-.069,.047)-.0063*g(b-.83,.231)*g(y-.121,.078)
        +.012*g(b+.25,.72)*g(y-.014,.056)
        -.004*g(b-1.701,.58)*g(y-.191,.11);
    });
    lathe(skin,upper,-.077,.321,36,41);
    const pattern=pts=>pts.map(([x,y])=>[x*out,y]);
    if(!armored){
      inlay(glow,upper,pattern([[-.4,-.026],[.37,-.01],[1.03,.024],[1.58,.081],[1.85,.101],[2.48,.081],[2.87,.054]]),.0047);
      inlay(lightGold,upper,pattern([[.087,.012],[.42,.022],[.813,.043],[1.148,.094],[1.55,.112]]),.0029);
      inlay(glow,upper,pattern([[.52,-.041],[1.43,-.023],[1.55,.017],[1.82,.042],[2.15,.006],[1.814,-.007],[1.784,.014]]),.0039);
      inlay(gold,upper,pattern([[.65,-.042],[1.59,-.05],[2.402,-.019],[2.521,.028],[1.957,.078]]),.0028);
      for (const b of [.242,.4,.567])stone(glow,upper,b*out,.049,.0041);
      for(const [m,l,h,d] of [[copper,.119,.141,.003],[gold,.119,.127,.005],[gold,.132,.141,.005],[lightGold,.119,.122,.006],[lightGold,.137,.141,.006]]){
        lathe(m,upper,l,h,32,2,d);
      }
    }
    inlay(glow,upper,pattern([[-.2,.145],[.624,.173],[1.156,.184],[1.806,.214],[2.07,.25]]),.0034);
    inlay(lightGold,upper,pattern([[.052,.154],[.21,.184],[.714,.207],[.808,.239]]),.0021);
    parent=c.segs['fArm'+side];
    const fore=contour([[-.038,.002],[-.027,.035],[.003,.049],[.052,.056,.055],
      [.087,.054,.053],[.137,.045,.045],[.182,.036,.036],[.223,.032,.031],
      [.255,.032],[.282,.028],[.30,.005]],
    (a,y)=>.007*g(y-.08,.067)*g(a-out,.63)+.005*g(y-.089,.056)*g(a+out*2.18,.51)
        +.003*g(a-out*(.71+y*2.66),.22)*g(y-.18,.092));
    lathe(skin,fore,-.038,.30,31,29);
    if(!armored){
      inlay(glow,fore,pattern([[-.45,.001],[.06,.038],[1,.076],[1.285,.112],[1.967,.121]]),.004);
      inlay(gold,fore,pattern([[.279,.026],[.91,.045],[1.85,.069],[1.997,.111]]),.0031);
      inlay(glow,fore,pattern([[.086,.063],[.516,.101],[.64,.166]]),.0035);
      const cuff=contour([[.107,.05],[.11,.065],[.115,.069],[.124,.067],[.134,.06],
        [.171,.052],[.21,.047],[.224,.05],[.231,.046],[.243,.044],[.247,.031]]);
      lathe(gold,cuff,.107,.247,40,24);
      lathe(copper,cuff,.129,.216,40,15,.0006);
      lathe(shade,cuff,.14,.204,40,9,.001);
      for(const y of [.115,.128,.14,.205,.217,.232]){
        lathe(lightGold,cuff,y-.0025,y+.0025,40,3,.003);
      }
      const N=8;
      for(let j=0;j<N;j++){
        const a=tau*j/N;
        for(const sign of [-1,1]){
          inlay(gold,cuff,[[a,.137],[a+sign*.295,.173],[a,.206]],.0041,11,.0024);
          inlay(lightGold,cuff,[[a,.144],[a+sign*.268,.173],[a,.199]],.0011,10,.0052);
        }
        stone(glow,cuff,a,.172,.006,.003);
        stone(copper,cuff,a+.37,.172,.0047,.002);
        stone(copper,cuff,a,.119,.0031,.003);
      }
    }
    parent=c['palm'+side];if(!parent)continue;
    const s=-out;
    if(armored&&side==='R'){
      const Y=new V(-.32,.94,.12).normalize(),X=Y.clone().cross(new V(0,0,1)).normalize(),Z=X.clone().cross(Y);
      const local=(x,y,z)=>X.clone().multiplyScalar(x).addScaledVector(Y,y).addScaledVector(Z,z).toArray();
      bulb(skin,local(0,-.001,-.016),.045,.054,.038,17);
      for(let i=0;i<4;i++){
        const y=.036-i*.023;
        const pts=[[.019,y,-.024],[-.022,y,-.016],[-.036,y,.004],[-.019,y,.032],[.007,y,.032],[.025,y,.012]].map(v=>local(...v));
        tube(skin,pts,t=>(.0142-.003*t)*(i===3?.87:1),10,19);
        bulb(skin,pts[5],.0106,.0102,.011,9);
      }
      const th=[[.016,.004,-.017],[.044,.015,-.004],[.034,.033,.025],[.013,.026,.04],[-.002,.013,.04]].map(v=>local(...v));
      tube(skin,th,t=>.022-.009*t,11,20);bulb(skin,th[4],.013);bulb(nail,local(-.001,.016,.051),.009,.009,.0035);
    }else{
      const flip=([x,y,z])=>[s*x,y,z];
      const p=[[-.012,-.003,-.019],[.005,-.004,.012],[.022,-.005,.044],[.03,-.001,.068],[.031,.004,.076]];
      const cv=new T.CatmullRomCurve3(p.map(q=>new V(...flip(q))));
      const fr=cv.computeFrenetFrames(13,false);
      patch(skin,22,13,(u,v)=>{
        const j=Math.round(v*13),w=cv.getPointAt(v),r=sin(v*PI)**.4;
        const a=fr.normals[j],b=fr.binormals[j];
        const radius=(.025+.005*v)*(.45+.55*r);
        return w.addScaledVector(a,cos(tau*u)*radius).addScaledVector(b,sin(tau*u)*radius).toArray();
      });
      bulb(skin,flip([.023,-.005,.042]),.049,.023,.037,17);
      const hands=[
        [[-.011,0,.044],[-.021,.002,.082],[-.026,.008,.112],[-.028,.027,.139],[-.034,.047,.144]],
        [[.011,0,.048],[.009,-.003,.088],[.013,.005,.128],[.012,.024,.156],[.009,.052,.17]],
        [[.036,0,.045],[.04,-.003,.08],[.053,.001,.115],[.055,.017,.139],[.058,.039,.149]],
        [[.053,0,.035],[.066,-.002,.066],[.087,.007,.093],[.095,.022,.109],[.1,.044,.115]],
        [[-.002,-.004,.016],[-.026,.007,.03],[-.056,.019,.039],[-.075,.039,.053],[-.079,.062,.058]]
      ];
      for(let i=0;i<hands.length;i++){
        const ps=hands[i].map(flip),thumb=i===4;
        const R=thumb?.016:i===3?.009:.0115;
        tube(skin,ps,t=>R*(1.24-.58*t+.096*cos(t*PI*6)),10,18);
        const tip=ps[4],q=ps[3];
        bulb(skin,tip,.76*R,.75*R,.76*R,10);
        bulb(nail,[tip[0],mix(tip[1],q[1],.1),tip[2]+R*.66],.54*R,.66*R,.22*R,10);
        if(i===2||thumb)tube(gold,[ps[1],ps[1].map((k,j)=>mix(k,ps[2][j],.16)),ps[1].map((k,j)=>mix(k,ps[2][j],.29))],t=>R*(1.21+.08*sin(t*PI)),10,5);
      }
    }
  }
  for(const [part,mats] of groups){
    for(const [mat,{pos,uv,idx}] of mats){
      const geo=new T.BufferGeometry();geo.setIndex(idx);
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;
      mesh.name='Djinn | anatomy';part.add(mesh);
    }
  }
};
