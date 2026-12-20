// The waterline, ladders, companionway, wheel and both decks share the
// navigation dimensions. Static work is batched once per vessel class.
const Shipwright=(()=>{
  const {PI,sin,cos,min,max,abs}=Math;
  const oak=0x925731,cedar=0x6f3c23,walnut=0x4b2a1f,pitch=0x2d211f,iron=0x343338,
    brass=0xb67932,gilt=0xe0b359,rope=0xa17c4c,ropeD=0x4b3729,bone=0xebd396;
  const yard=new Map(),live=new WeakMap(),night={get value(){return .055+(G.night||0)*(.976+.042*sin(G.time*9)+.021*cos(G.time*19))}};
  const craft=()=>Craft.start({id:'mariner'},night);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function line(m,a,b,w,c,sag=0,n=1){
    let p=a;
    for(let i=1;i<=n;i++){
      const t=i/n,q=mix(a,b,t);q[1]-=4*t*(1-t)*sag;
      m.beam(p,q,w,c);p=q;
    }
  }
  function loop(m,center,U,V,r,w,c,n=12){
    const at=t=>center.map((v,i)=>v+r*(U[i]*cos(t)+V[i]*sin(t)));
    let p=at(0);
    for(let j=1;j<=n;j++){const q=at(j*2*PI/n);m.beam(p,q,w,c);p=q}
  }
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  function coil(m,x,y,z,k){
    let p;
    for(let j=0;j<=39;j++){
      const a=j*PI/6,r=k*(.26-j*.0045);
      const q=[x+r*cos(a),y+.02*k,z+r*.82*sin(a)];
      if(p)m.beam(p,q,k*.039,rope);
      p=q;
    }
  }
  function lamp(m,x,y,z,k){
    const r=.169*k;
    m.lathe(x,z,6,[[y,0],[y,r*1.17,iron],[y+r*.29,r,brass],[y+r*.48,r*.82,iron]],iron);
    m.drum(y+r*.43,r*1.7,r*.84,0xffb858,6,x,z,r,0,1.62);
    for(let j=0;j<6;j++){
      const a=j*PI/3;
      m.beam([x+sin(a)*r*.86,y+r*.37,z+cos(a)*r*.86],[x+sin(a)*r,y+r*2.13,z+cos(a)*r],.028*k,iron);
    }
    m.lathe(x,z,6,[[y+r*2.08,r*1.2],[y+r*2.34,r*1.2,brass],[y+r*2.89,r*.27,iron],[y+3*r,0,gilt]],iron);
  }
  function lampPost(m,x,y,z,s){
    m.drum(y-.09,.45*s,.071*s,iron,7,x,z);
    m.drum(y+.27*s,.08*s,.095*s,brass,7,x,z);
    lamp(m,x,y+.32*s,z,s);
  }
  // Lamp pools use hull-local coordinates. Roll and pitch carry the light
  // with the boat, without adding shadow casters or changing global lighting.
  function finish(m,name,lights=[]){
    const obj=m.mesh(name),mat=obj.material,base=mat.onBeforeCompile;
    const pools=lights.map(([x,y,z,r])=>'pool=max(pool,1.-length(vTimber-vec3('+[x,y,z].map(v=>v.toFixed(3)).join(',')+'))/'+r.toFixed(3)+');').join('\n');
    mat.userData.grain=.6;
    mat.customProgramCacheKey=()=>'sunder-vessel-2-'+name;
    mat.onBeforeCompile=function(sh,r){
      base.call(this,sh,r);
      sh.uniforms.woodFiber={value:GX.tex('detail')};
      sh.vertexShader='varying vec3 vTimber;\n'+sh.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vTimber=position;');
      sh.fragmentShader='varying vec3 vTimber; uniform sampler2D woodFiber;\n'+sh.fragmentShader
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          vec2 fiberUV=vec2(vTimber.x+vTimber.y*.81+.006*sin(vTimber.z*2.4+vTimber.x*4.),vTimber.z+.69*vTimber.y);
          float fiber=texture2D(woodFiber,fiberUV*vec2(1.68,.156)).r-.5;
          float saw=texture2D(woodFiber,fiberUV*vec2(5.71,.488)).g-.5;
          float salt=texture2D(woodFiber,fiberUV*.268).b-.5;
          float waterline=smoothstep(-.14,.31,vTimber.y+salt*.23);
          diffuseColor.rgb*=.98+fiber*.33+saw*.18+salt*.29;
          diffuseColor.rgb*=mix(vec3(.52,.68,.61),vec3(1.),waterline);
          float pool=0.;
          ${pools}
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.42,.57,.17)*civicLight*pool*pool;
        `);
    };
    return obj;
  }

  function dinghy(){
    const h=craft(),B=SH.BOATS.rowboat,H=hullShape(B.len,B.beam,.30,B.draft+.06);
    const pt=(t,q,d,extra=0)=>[d*(H.w(t)*Math.pow(max(0,cos(q*PI*.5)),.55)+extra),
      H.yb(t)+(H.yt(t)-H.yb(t))*(1-sin(q*PI*.5)),H.z(t)];
    for(let k=0;k<8;k++){
      const q=k/8,Q=(k+1)/8;
      const p=(d,r)=>pt(0,r,d);
      h.face(p(-1,q),p(1,q),p(1,Q),p(-1,Q),k%2?cedar:oak);
      for(let j=0;j<20;j++)for(const d of [-1,1]){
        const t=j/20,u=(j+1)/20;
        h.face(pt(t,q,d),pt(u,q,d),pt(u,Q,d),pt(t,Q,d),[0x235d61,0xbb8850,0x90512d,0x834323,0x68361d,walnut,pitch,pitch][k],.92+.08*cos(j*4+k),0,.82);
        if(k>0&&k<5)h.beam(pt(t,q,d,.005),pt(u,q,d,.005),.013,k===1?gilt:walnut);
        if(!k){
          h.beam(pt(t,q,d),pt(u,q,d),.064,walnut,.083);
          h.beam(pt(t,q,d,.031),pt(u,q,d,.031),.018,brass);
        }
        if(k<4&&j%3===2)h.beam(pt(t,q,d,-.024),pt(t,Q,d,-.024),.049,oak);
      }
    }
    h.box(0,.3,-1.6,.97,.073,.08,walnut);
    h.beam([0,-.135,1.56],[0,.53,1.65],.093,walnut);
    h.box(0,.51,1.65,.11,.055,.11,brass);
    for(let k=-2;k<=2;k++)h.box(k*.14,-.222,-.135,.13,.046,1.99-abs(k)*.18,k%2?oak:0xc08851);
    for(const [,z] of B.seats){
      const w=H.w(z/B.len+.5)-.032;
      h.box(0,.158,z,2*w,.068,.29,walnut);
      for(const d of [-1,1]){
        h.box(0,.197,z+d*.068,2*w,.021,.13,0xc18b51);
        h.box(d*(w-.05),.208,z,.04,.013,.21,brass);
      }
    }
    for(const d of [-1,1]){
      h.box(d*.58,.33,-.30,.097,.08,.11,brass);
      loop(h,[d*.597,.355,-.30],Z,Y,.052,.022,iron,8);
    }
    h.box(0,.148,-1.34,.987,.06,.43,oak);
    coil(h,.18,.178,-1.36,.76);lamp(h,-.26,.18,-1.34,.62);
    const oars=[-1,1].map(d=>{
      const o=craft();
      o.beam([-d*.42,0,0],[d*1.52,0,0],.052,0xb68048,.052,.87);
      o.box(d*1.55,0,0,.51,.036,.158,oak);
      o.box(d*1.74,0,0,.094,.04,.16,0x205359);
      o.box(d*1.67,0,0,.03,.042,.16,gilt);
      for(const x of [-.33,.04,1.32])o.box(d*x,0,0,.081,.06,.061,x<0?walnut:brass);
      return finish(o,'Oar '+d);
    });
    return {lower:finish(h,'Clinker hull',[[-.26,.43,-1.34,1.64]]),oars};
  }


  // Curved carved prow. The raked bill and stepped flight feathers repeat
  // the gull silhouette of the small rig and the griffin of the flagship.
  function figure(m,y,z,k,big){
    const p=(x,h,u)=>[x*k,y+h*k,z+u*k];
    m.beam(p(0,-1,-.26),p(0,.25,1.04),.39*k,walnut,.49*k,.38);
    m.beam(p(0,-.36,.39),p(0,.4,.95),.42*k,brass,.35*k,.68);
    m.beam(p(0,.21,.91),p(0,.43,1.23),.31*k,gilt,.35*k,.74);
    m.beam(p(0,.41,1.18),p(0,.35,1.53),.237*k,0xffcd5b,.21*k,.36);
    m.beam(p(0,.355,1.49),p(0,.205,1.51),.091*k,brass,.11*k,.11);
    for(const d of [-1,1]){
      m.box(...p(.153*d,.45,1.09),.053*k,.069*k,.07*k,iron);
      m.beam(p(.125*d,.49,1.11),p(.141*d,.56,.82),.048*k,bone,.064*k,.31);
      if(big)m.beam(p(.119*d,.51,.83),p(.214*d,.79,.55),.127*k,gilt,.123*k,.11);
      for(let i=0;i<6;i++){
        const x=d*(.49+.251*i),h=.29+.096*i,u=.17-i*.19;
        m.beam(p(d*(.17+i*.053),.08-i*.059,.75-i*.118),p(x,h,u),.16*k,i%2?brass:gilt,.24*k,.5);
        m.beam(p(x,h,u),p(x*1.17,h+.13,u-.16),.11*k,gilt,.128*k,.1);
      }
    }
  }
  // Mainmast lookout. Bake the ladder into the same mesh as the deck so the
  // lashings and rungs ride the roll of the hull without extra draw calls.
  function lookout(m,ship){
    const {x,z,y,r,step}=ship.nest,[mx,mz]=ship.masts[1],D=ship.deck[0];
    const steps=Math.round((y-D)/step),width=.345;
    // The platform edge is the last step. Each hand rope continues up to
    // a rail post, leaving the aft side open for the final step through.
    for(const sign of [-1,1]){
      const u=x+sign*width;
      m.box(u,D+.03,z,.165,.06,.215,iron);
      m.drum(D+.04,.139,.063,brass,7,u,z);
      m.drum(D+.16,y-D-.16,.032,rope,6,u,z);
      for(const h of [D+.145,y-.34]){
        m.drum(h,.16,.047,ropeD,6,u,z);
        for(let k=0;k<3;k++)m.drum(h+.015+k*.05,.031,.05,bone,6,u,z);
      }
    }
    for(let j=1;j<steps;j++){
      const top=D+j*step;
      m.box(x,top-.032,z,.764,.064,.098,j%3?0xbd864d:0xa36b3a);
      for(const d of [-1,1])m.box(x+d*width,top-.038,z,.084,.104,.111,j%5?ropeD:bone);
    }
    // Tapered timber base, brass hoops and an oak floor around the mast.
    m.lathe(mx,mz,12,[[y-.69,.30],[y-.63,.41,brass],[y-.30,r-.16,walnut],
      [y-.25,r-.09,brass],[y-.14,r,cedar],[y-.085,r,gilt],[y-.009,r,pitch],
      [y-.009,0,pitch]],walnut,PI/12,0,.22);
    for(let j=-5;j<=5;j++){
      const p=j*r/6,w=Math.sqrt((r*.978)**2-(abs(p)+r/12)**2);
      m.box(mx,y-.028,mz+p,2*w,.056,r/6-.01,j%2?0xb1804c:0xa97544);
    }
    // The two ends of the horseshoe double as handholds for the climber.
    const post=(i,h)=>{
      if(i===0||i===11)return [x+(i?1:-1)*width,y+h,z];
      const a=(i+.5)*PI/6;
      return [mx-r*.96*sin(a),y+h,mz-r*.96*cos(a)];
    };
    m.box(x,y-.05,z,.86,.10,.21,oak);
    for(let i=0;i<12;i++){
      m.beam(post(i,-.139),post(i,.835),.089,walnut);
      m.beam(post(i,.806),post(i,.88),.109,gilt);
      if(i===11)break;
      m.beam(post(i,.074),post(i+1,.074),.076,cedar,.18);
      line(m,post(i,.445),post(i+1,.445),.032,rope,.036,2);
      m.beam(post(i,.767),post(i+1,.767),.119,brass,.085);
    }
  }
  function ship(sp){
    const upper=craft(),low=craft(),helm=craft(),fin=craft();
    const big=sp==='galleon',Gd=SH.SHIPS[sp],{L,masts,wheel,stair:st,sideZ,zl}=Gd,[D,F]=Gd.deck;
    const H=z=>SH.hullHalfOf(sp,min(L,max(-L,z))),K=big?1:.71;
    const paint=big?0x17494d:0x923d31,wood=big?cedar:oak;
    const rand=GX.rng(big?12573:847),shade=()=>.86+rand()*.24;
    const a=st.z0-.05,b=st.z1,w=st.w+.09;
    const sheer=z=>D+.54*K+K*(big?1:.53)*(
      1.06*min(1,max(0,(-z/L-.58)/.3))+.69*max(0,(z/L-.52)/.48));
    const keel=big?-1.68:-1.025,lip=D-.24;
    const N=big?36:28;
    const zi=i=>L*(i<=N-4?(2*i/N-1):1-8/N*((N-i)/4)**1.47);
    // Lower hull follows a round bilge, tightening to the keel. The upper
    // bands flare toward the rail. Both meshes meet below the weather deck.
    const strakes=[[keel,0,pitch],[keel+.12,.32,walnut],[keel+.23,.54,0x443532],
      [keel+.39,big?.72:.925,0x70422c],[keel+.62,big?.875:.945,0x8c4a2a],
      [-.17,big?.935:.951,0x7c3e28],[.083,.971,pitch],[.21,.978,brass]];
    const courses=big?6:3;
    for(let i=1;i<=courses;i++)
      strakes.push([.21+(lip-.21)*i/courses,.978+.023*i/courses,i%2?wood:0x85502e]);
    // The ladder cut is measured independently of the frame spacing.
    const stations=Array.from({length:N+1},(_,i)=>zi(i)).filter(z=>abs(z-sideZ)>.7);
    stations.push(sideZ-.56,sideZ-.38,sideZ+.38,sideZ+.56);
    stations.sort((a,b)=>a-b);
    const h=z=>abs(z-sideZ)<.41?D+.086:sheer(z);
    for(const d of [-1,1]){
      const hullPt=(z,k)=>[d*(.035+H(z)*strakes[k][1]),strakes[k][0],z];
      const pt=(z,h,m=0)=>[d*(H(z)+m),h,z];
      for(let j=0;j<stations.length-1;j++){
        const z=stations[j],u=stations[j+1],mid=(u+z)*.5;
        for(let k=1;k<strakes.length;k++){
          low.face(hullPt(z,k-1),hullPt(u,k-1),hullPt(u,k),hullPt(z,k),strakes[k][2],.93+.09*sin((j>>2)+k*1.9),0,1.136);
          if(k>=7){
            const p=hullPt(z,k),q=hullPt(u,k);
            const line=k===8||k===strakes.length-1;
            low.beam(p,q,line?.102:.022,line?pitch:walnut,line?.093:.023);
          }
          if(j===0&&d===1){
            const p=hullPt(z,k-1),q=hullPt(z,k);
            low.face([-p[0],p[1],z],p,q,[-q[0],q[1],z],strakes[k][2],shade());
          }
        }
        const holes=abs(mid-sideZ)<.56;
        const left=pt(z,lip,.035),right=pt(u,lip,.035);
        upper.face(left,right,pt(u,h(u),.08),pt(z,h(z),.08),paint,shade(),0,1.15);
        upper.face(pt(u,D-.08,-.087),pt(z,D-.08,-.087),pt(z,h(z),-.049),pt(u,h(u),-.049),wood,shade());
        upper.beam(pt(z,D-.145,.083),pt(u,D-.145,.083),.095*K,brass);
        upper.beam(pt(z,h(z),.013),pt(u,h(u),.013),.22*K,walnut,.139*K);
        upper.beam(pt(z,h(z)+.068*K,.035),pt(u,h(u)+.068*K,.035),.177*K,gilt,.047*K);
        if(!holes){
          upper.beam(pt(z,h(z)-.119*K,.089),pt(u,h(u)-.119*K,.089),.037*K,gilt);
          if(j%2===0){
            upper.beam(pt(z,D,-.112),pt(z,h(z),-.083),.12*K,walnut,.135*K);
            upper.beam(pt(z,D-.15,.081),pt(z,h(z)-.06,.081),.062*K,brass);
            low.beam(pt(z,F,-.18),pt(z,lip,-.066),.151*K,walnut,.11*K);
          }
        }
      }
      if(big)for(let j=-5;j<=4;j++){
        const z=j*1.78+.36;
        if(abs(z-sideZ)<.68)continue;
        const x=d*H(z),angle=d*Math.atan((H(z+.33)-H(z-.33))/.66);
        low.box(x,1.105,z,.115,.537,.628,walnut,angle);
        low.box(x+d*.082,1.105,z,.078,.424,.51,0x191514,angle);
        low.box(x+d*.129,1.35,z,.132,.065,.615,brass,angle);
        low.box(x+d*.126,.861,z,.129,.06,.61,brass,angle);
      }
      // The open side of the bulwark matches the game's actual ladder.
      const x=d*(H(sideZ)+.152);
      for(const e of [-1,1]){
        low.box(x,D/2-.12,sideZ+e*.307,.063,D+.65,.06,ropeD);
        upper.beam([x,D+.15,sideZ+e*.307],[x-d*.335,D+.09,sideZ+e*.307],.067,ropeD);
        upper.box(x-d*.32,D+.05,sideZ+e*.307,.14,.098,.101,brass);
      }
      for(let sy=D-.11;sy>-.44;sy-=.286){
        low.box(x,sy,sideZ,.083,.067,.72,0xb67f47);
        for(const e of [-1,1])low.box(x,sy,sideZ+.303*e,.102,.092,.069,walnut);
      }
    }
    low.box(0,keel+.024,0,.135,.14,2*L+.07,walnut);
    low.box(0,(lip+keel)/2,L,.131,lip-keel,.123,pitch);

    // Saw the deck around the real stairwell, then fit the treads
    // to the local height function used by walking characters.
    function floor(m,y,z0,z1,hold){
      const width=hold?.265:.217;
      const n=Math.ceil((z1-z0)/width);
      const cuts=Array.from({length:n+1},(_,i)=>z0+(z1-z0)*i/n);
      if(!hold)cuts.push(a,b);
      cuts.sort((a,b)=>a-b);
      for(let j=1;j<cuts.length;j++){
        const u=cuts[j-1],v=cuts[j];if(v-u<.001)continue;
        const open=!hold&&u>=a&&v<=b;
        const panel=(z,d)=>max(.03,H(z)-(hold?.185:.009))*d;
        const run=(lo,hi)=>{
          const poly=(x0,z,y)=>[x0,y,z];
          const begin=lo===-1?z=>panel(z,-1):()=>lo,end=hi===1?z=>panel(z,1):()=>hi;
          const edge=(p,q,h,c,k)=>m.face(poly(begin(p),p,h),poly(begin(q),q,h),poly(end(q),q,h),poly(end(p),p,h),c,k);
          edge(u,v,y-.008,pitch,1);
          edge(u+.008,v-.008,y,hold?0x825131:big?0xb27c48:0xbc895a,.8+rand()*.33);
          const mid=(u+v)*.5,s=begin(mid),t=end(mid);
          if(t-s>3.2)m.box(s+.66+(t-s-1.32)*rand(),y+.001,mid,.013,.003,v-u-.009,walnut);
          for(const e of [s+.12,t-.12])if(t-s>.43){
            const bolt=(x,z)=>[x,y+.004,z];
            m.face(bolt(e-.016,mid-.016),bolt(e-.016,mid+.016),bolt(e+.016,mid+.016),bolt(e+.016,mid-.016),iron);
          }
        };
        if(open){run(-1,-w);run(w,1)}else run(-1,1);
      }
    }
    floor(upper,D,-L,L,false);floor(low,F,zl[0]-.44,zl[1]+.41,true);
    for(const e of [-1,1]){
      upper.box(e*(w+.058),D-.055,(a+b)/2,.129,.235,b-a+.112,walnut);
      upper.box(e*(w+.058),D+.078,(a+b)/2,.14,.042,b-a+.113,gilt);
      for(let i=0;i<=3;i++){
        const z=a+(b-a-.55)*i/3;
        upper.box(e*(w+.058),D+.457,z,.077,.79,.077,walnut);
        upper.box(e*(w+.058),D+.786,z,.103,.082,.103,brass);
      }
      upper.box(e*(w+.058),D+.865,(a+b-.55)/2,.092,.084,b-a-.48,brass);
      low.beam([e*st.w,F-.087,st.z0],[e*st.w,D-.083,b],.095,walnut,.178);
    }
    for(const h of [.073,.866])upper.box(0,D+h,a-.023,w*2+.164,.091,.094,brass);
    const run=b-st.z0;
    for(let i=0;i<13;i++){
      const t=(i+.5)/13;
      low.box(0,D-(D-F)*t-.033,b-t*run,2*w,.075,run/13+.021,i%2?oak:0xb37946);
    }


    const trans=sheer(-L),half=H(-L);
    upper.box(0,(lip+trans)/2,-L,half*2+.1,trans-lip,.168,paint);
    for(const [y,wid] of [[lip,.083],[trans,.128],[trans-.197*K,.04]])
      upper.box(0,y,-L-.05,2*half+.26,wid,.202,gilt);
    // The gallery windows light from within. A compass rose marks the stern.
    if(big)for(const dir of [-1,1])for(let k=0;k<3;k++){
      const x=dir*(.97+k*.727);
      upper.box(x,D+.603,-L-.106,.631,.86,.13,walnut);
      upper.box(x,D+.62,-L-.18,.48,.695,.066,0x73432a,0,1,.79);
      for(const h of [.23,.953])upper.box(x,D+h,-L-.218,.645,.089,.13,brass);
      upper.box(x,D+.605,-L-.239,.04,.7,.032,iron);
      upper.box(x,D+.605,-L-.236,.5,.032,.036,iron);
    }
    const rose=(a,r)=>[r*K*cos(a),D+.54*K+r*K*sin(a),-L-.226];
    for(let j=0;j<8;j++){
      const a=PI*j/4;
      upper.tri(rose(a-.39,.195),rose(a,j%2?.365:.531),rose(a,0),gilt);
      upper.tri(rose(a+.39,.195),rose(a,j%2?.365:.531),rose(a,0),brass);
    }
    loop(upper,[0,D+.54*K,-L-.194],X,Y,.40*K,.046*K,gilt,18);
    // A tiller hinge behind the transom rotates about the stock only.
    const fy=big?1.107:.65;
    fin.box(0,(fy+keel)*.5,-.41*K,.168*K,fy-keel,.79*K,cedar);
    for(let j=0;j<3;j++)fin.box(0,fy-(j+.35)*(fy-keel)/3,-.477*K,.19*K,.09*K,.984*K,iron);
    fin.drum(keel,fy-keel+.25,.111*K,brass,8);
    const [wx,wz]=wheel,cy=D+1.05;
    upper.box(wx,D+.498,wz+.156,.233,1.01,.248,walnut);
    upper.box(wx,D+.076,wz+.156,.431,.135,.373,brass);
    upper.box(wx,D+.983,wz+.156,.245,.242,.238,brass);
    for(const [r,t,c] of [[.405,.084,walnut],[.434,.026,gilt],[.093,.071,brass]])
      loop(helm,[0,0,0],X,Y,r,t,c,24);
    helm.box(0,0,0,.142,.142,.162,iron);
    for(let i=0;i<8;i++){
      const a=i*PI/4,p=r=>[r*cos(a),r*sin(a),0];
      helm.beam(p(.091),p(.606),.053,oak);
      helm.beam(p(.519),p(.59),.075,i===2?bone:brass);
      helm.beam(p(.391),p(.43),.092,brass);
    }
    const lights=[];
    for(const d of [-1,1]){
      for(const z of [-L+.354,L*.69]){
        const x=d*H(z),y=sheer(z)+.05;
        lampPost(upper,x,y,z,K*1.09);
        lights.push([x,y+.55*K,z,big?4.62:3.32]);
      }
      const mz=sideZ+.99;
      if(big)lampPost(upper,d*H(mz),sheer(mz)+.075,mz,.83);
      const anchorZ=.515*L,xx=d*(H(anchorZ)+.22),yy=D-.19;
      // Stock, ring, shank, flukes and a bight of cable.
      const A=(z,h)=>[xx-d*.22*z*K,yy+h*K,anchorZ+z*K];
      loop(upper,A(0,.486),Y,Z,.132*K,.043,iron);
      upper.beam(A(0,.397),A(0,-.89),.081*K,iron);
      upper.beam(A(-.465,.177),A(.465,.177),.105*K,walnut);
      for(const e of [-1,1]){
        upper.beam(A(0,-.87),A(e*.34,-.747),.081*K,iron);
        upper.beam(A(e*.34,-.747),A(e*.53,-.482),.077*K,iron);
        upper.tri(A(e*.354,-.468),A(e*.59,-.333),A(e*.47,-.633),iron);
      }
      line(upper,A(0,.53),[d*H(anchorZ),sheer(anchorZ)+.108,anchorZ-.31],.049*K,rope,.025,3);
      for(const z of [-.831*L,.703*L]){
        const x=d*(H(z)-.206);
        upper.drum(D,.205*K,.088*K,iron,7,x,z);upper.drum(D+.184*K,.061*K,.123*K,brass,7,x,z);
      }
    }
    coil(upper,-half+.521,D+.012,-L+.721,K*1.21);
    coil(upper,H(L*.592)-.539,D+.014,L*.592,K);
    const inside=[];
    for(const d of [-1,1])for(const z of [zl[0]*.66,zl[1]*.66]){
      const x=d*(H(z)-.41),y=D-.768;
      low.box(x,D-.333,z,.044,.41,.044,iron);
      lamp(low,x,y,z,.69);inside.push([x,y+.122,z,4.04*K]);
    }
    // Standing rigging: ratlines, deadeyes, yard braces and mast bands.
    const peaks=big?[18,20.5,15.5]:[13.5],braces=big?masts.map(()=>craft()):[];
    masts.forEach(([mx,mz,r],i)=>{
      const high=peaks[i],base=[mx,high*.755,mz],mastY=high*.78+1;
      for(const y of [D+.238,D+.675,high*.45+1.63,high*.742,high-.19]){
        const t=(y-D)/(high-D);
        upper.drum(y,.094*K,r*(1-.29*t)+.021,brass,11,mx,mz);
      }
      upper.drum(high-.11,.207*K,r*.797,gilt,9,mx,mz,r*.193);
      if(i===1)lookout(upper,Gd);
      // Lead the stays to the cheeks under the lookout. A centreline stay
      // from the masthead to the mizzen would cross the climber's head.
      if(big&&i!==1)for(const side of [-1,1]){
        const [cx,cz]=masts[1],N=Gd.nest;
        line(upper,[cx+side*N.r*.82,N.y-.21,cz+Math.sign(mz-cz)*.43],[mx,high-.31,mz],.036,ropeD,.22,6);
      }
      for(const d of [-1,1]){
        const spread=big?1.47:1.05;
        const foot=u=>{
          const z=mz+.06-spread*u;
          return [d*(H(z)-.034),sheer(z)+.095,z];
        };
        for(const u of [0,.5,1]){
          const f=foot(u);
          upper.beam(f,base,.037*K,ropeD);
          upper.beam(mix(f,base,.015),mix(f,base,.044),.105*K,walnut,.125*K);
          upper.beam(mix(f,base,.017),mix(f,base,.029),.118*K,brass,.135*K);
        }
        const n=Math.floor((base[1]-foot(.5)[1])/.428);
        for(let j=1;j<n*.79;j++){
          const t=j/n;upper.beam(mix(foot(0),base,t),mix(foot(1),base,t),.022*K,rope);
        }
        if(big)for(const [y,wid] of [[high*.45+1.5,9.4-i*.9],[mastY,7-i*.7]]){
          // Lifts and hardware turn with their yard around the mast axis.
          // The upper main yard hangs from beneath the lookout platform.
          const tip=[d*(wid*.5+.17),y,r+.01],lift=i===1&&y===mastY?y+.35:min(high-.32,y+4.18);
          braces[i].beam([tip[0]-d*.21,y,tip[2]],tip,.176,brass);
          line(braces[i],tip,[0,lift,0],.031,ropeD,.19,5);
          braces[i].beam(tip,[tip[0],y-.286,tip[2]],.079,rope);
        }
      }
    });
    const tip=[0,D+(big?2.95:1.059),L+(big?5.91:2.253)];
    for(const d of [-1,1]){
      const z=L*.763;
      line(upper,tip,[d*H(z),sheer(z)+.163,z],.038*K,ropeD,.168,6);
      line(upper,[0,peaks.at(-1)-.74,masts.at(-1)[1]],[half*d,trans,-L],.038*K,ropeD,.29,6);
    }
    if(!big)line(upper,tip,[0,peaks[0]-.4,masts[0][1]],.034,ropeD,.114,5);
    else for(let i=0;i<3;i++){
      const p=mix([0,D+.35,L-1.39],tip,.7+i*.086);
      upper.beam(p,[0,p[1]+.035,p[2]+.09],.29,brass);
    }
    figure(upper,D+(big?.39:.11),L,big?1:.52,big);
    const steering=finish(helm,sp+' helm'),blade=finish(fin,sp+' rudder');
    steering.position.set(wx,cy,wz);blade.position.set(0,0,-L-.151);
    return {lower:finish(low,sp+' hold',inside),upper:finish(upper,sp+' deck',lights),steering,blade,
      braces:braces.map(m=>m.mesh('Yard lifts'))};
  }


  // Build a shared template only when a boat of this class is needed.
  function build(sp){
    if(!yard.has(sp))yard.set(sp,sp==='rowboat'?dinghy():ship(sp));
    return yard.get(sp);
  }
  function mount(b){
    const P=b.boatParts,g=b.root,template=build(b.sp);
    const rec={};
    if(P.oars){
      P.oars.forEach((o,i)=>o.add(template.oars[i].clone()));
    }else{
      P.upper.add(template.upper.clone());
      template.braces.forEach((mesh,i)=>P.rigs[i].pivot.add(mesh.clone()));
      P.wheel=rec.helm=template.steering.clone();
      P.upper.add(rec.helm);
      rec.rudder=template.blade.clone();
      g.add(rec.rudder);
    }
    g.add(template.lower.clone());
    live.set(b,rec);
    return rec;
  }
  function update(b){
    if(!b.boatParts||b.scene!==scene||b.gone)return;
    const rec=live.get(b)||mount(b);
    if(rec.helm){
      const turn=b.wheelA||0;
      rec.helm.rotation.z=turn;
      rec.rudder.rotation.y=max(-.48,min(.48,-turn*.25));
    }
  }
  return {update};
})();

