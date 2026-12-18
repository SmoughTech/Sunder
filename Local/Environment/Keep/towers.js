// Keep the native ladder alignment, parapet gap and deck height. The ruin,
// scaffold, inhabited tower and pennants are all client-side representations.
const KeepTowers=(()=>{
  const T=THREE,{PI,cos,sin,abs,floor,max,min}=Math,half=PI/2;
  const iron=0x312c2b,oak=0x70452c,heart=0xad7040,dark=0x45291e,edge=0xcd9858;
  const bronze=0xb57831,gilt=0xf5c779,slate=0x364754,ash=0x382f2b;
  const templates=new Map(),clothMaps=new Map(),lamps={value:0};
  const neutral={...Districts.town,id:'claim',roof:slate,wood:oak,metal:bronze};
  function quarter(a,x,y,z){return [x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]}
  function slot(m,a,u,y,r,w,h,d,c,k=1,e=0){
    m.box(...quarter(a,u,y,r),w,h,d,c,a,k,e)
  }
  function tile(m,a,u,y,r,w,h,c){
    const p=(x,Y)=>quarter(a,u+x,y+Y,r);
    m.face(p(-w,0),p(0,-h),p(w,0),p(0,h),c);
  }
  function lamp(m,x,z,y){
    m.drum(y,.07,.122,iron,6,x,z,.162);
    m.drum(y+.07,.27,.139,0xefa947,6,x,z,.137,.25,.84);
    for(const d of [-1,1])for(const b of [-1,1])m.box(x+d*.094,y+.2,z+b*.094,.022,.3,.022,iron);
    m.drum(y+.345,.105,.187,bronze,6,x,z,.064);
    m.drum(y+.448,.073,.053,iron,6,x,z,.028)
  }
  // Timber grain in object space stays anchored even in the hit animation.
  // A warm falloff below each eave lights the fittings without point lights.
  function weather(o,lit){
    const mat=o.material,previous=mat.onBeforeCompile;
    mat.userData.grain=.72;
    mat.customProgramCacheKey=()=>lit?'keep-beacon-1':'keep-wood-1';
    mat.onBeforeCompile=function(sh,r){
      previous.call(this,sh,r);
      sh.uniforms.keepGrain={value:GX.tex('detail')};
      sh.vertexShader='varying vec3 vKeep;\n'+sh.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n vKeep=position;');
      sh.fragmentShader='varying vec3 vKeep; uniform sampler2D keepGrain;\n'+sh.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          vec2 peg=vec2(vKeep.x+vKeep.z+.005*sin(5.*vKeep.y+2.*vKeep.x),vKeep.y+.11*vKeep.z);
          vec2 wear=texture2D(keepGrain,peg*.42).rg-.5;
          float fibre=texture2D(keepGrain,peg*vec2(2.15,.136)).r-.5;
          float timber=smoothstep(.01,.124,diffuseColor.r-diffuseColor.b);
          diffuseColor.rgb*=1.+wear.y*.27+wear.x*.13+fibre*timber*.51;
          float patina=1.-smoothstep(.01,.66,vKeep.y+.33*wear.y+.22*wear.x);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.68,.43),patina);
          ${lit?`
          vec3 d=vec3(abs(vKeep.x)-1.528,vKeep.y-6.72,abs(vKeep.z)-1.53);
          float warmth=1.-smoothstep(.075,2.225,length(d));
          totalEmissiveRadiance+=vec3(1.88,.74,.13)*diffuseColor.rgb*civicLight*warmth*warmth;
          `:''}
        `);
    };
    return o
  }
  function towerShell(kind,p,style,variant){
    const guard=kind==='guard_post',claim=kind==='claim_tower',banner=kind==='town_banner';
    const D=SH.TOWERS[kind]?.deck??3.18,H=SH.TOWERS[kind]?.half??1.14;
    const P=H-(guard?.19:.13),Y=D+(claim?2:guard?1.12:1.1),peak=Y+(claim?1.6:1.3);
    const rand=GX.rng(246791+123*variant),a0=Craft.start(style,lamps),a1=Craft.start(style,lamps);
    const {box,beam,drum}=a0,roof=style.roof,brass=style.metal;
    function footing(){
      // Recessed grout and battered stone faces, with displaced coping stones
      // where an old tower has collapsed.
      const broken=p<.18,level=broken?2+floor(12*p):4;
      box(0,-.25,0,2.93,.58,2.93,0x5e5752);
      for(let i=0;i<level;i++){
        const R=1.51-i*.055,y=.127+i*.275;
        box(0,y,0,R*2-.22,.275,R*2-.22,0x514840);
        for(let f=0;f<4;f++){
          const a=half*f,n=5+(f+i)%2,step=(R*2-.365)/n;
          for(let j=0;j<n;j++){
            const u=-R+.36+(j+.5)*step,l=step*.5-.008;
            const t=broken&&i===level-1?rand()*.21:0;
            const k=.68+rand()*.46;
            slot(a0,a,u,y-t*.48,R-.184,step-.013,.256-t,.342,0x847f76,k);
            const b=.022+rand()*.041;
            const q=(x,h,r=0)=>quarter(a,u+x,y+h,R+r);
            const color=rand()<.17?0x807568:0x968f81;
            a0.face(q(-l,-.119),q(l,-.119),q(l,.124-b-t),q(-l,.124-b-t),color,k,0,1.12);
            a0.face(q(-l,.124-b-t),q(l,.124-b-t),q(l-b,.125-t,-b),q(-l+b,.125-t,-b),color,k*1.27);
            if((broken||!i)&&rand()<.56)slot(a0,a,u+.04,y-.105,R+.01,step*.74,.082,.042,0x697043,k);
          }
          if(!broken)slot(a0,a,.004,1.145,1.255,2.436,.142,.25,0xb4ae9f,.86+.18*rand())
        }
      }
      if(!broken)box(0,1.139,0,2.46,.138,2.46,0x756e65);
      if(!broken)return;
      // Splintered tenons, charred remains of an old ladder, fallen truss.
      const y=level*.275;
      for(let j=0;j<48;j++){
        const a=rand()*2*PI,r=.4+rand()*.99;
        const rock=j%4===0?0x727856:j%3===0?0x82695d:0x938c7f;
        drum(y-.09,.14+rand()*.23,.113+rand()*.19,rock,5,r*cos(a),r*sin(a),.116,a)
      }
      for(let j=0;j<24;j++){
        const a=half*(j%4),u=rand()*2.85-1.43;
        const [x,,z]=quarter(a,u,0,1.52+rand()*.14);
        drum(-.13,.16+rand()*.28,.105+rand()*.144,j%3?0x8a8271:0x727452,5,x,z,.12,u)
      }
      // One roof corner survived, now resting at an angle on the old hearth.
      const corner=(x,t)=>[-1.22+.42*x+.39*t,y+.168+1.02*t+.12*x,.58+x*.85-1.36*t];
      for(let j=0;j<5;j++)for(let i=0;i<4;i++){
        const l=i/4,r=(i+1)/4,b=j/5,h=b+.203;
        if(j===4&&i===3)continue;
        a0.face(corner(l,b),corner(r,b),corner(r,h),corner(l,h),slate,.7+.45*rand(),0,.65);
        const lowered=x=>{const p=corner(x,b);p[1]-=.041;return p};
        a0.face(lowered(l),lowered(r),corner(r,b),corner(l,b),iron)
      }
      beam(corner(0,0),corner(0,1),.082,0x796035);
      for(const x of [-P,P])for(const z of [-P,P]){
        const h=.36+rand()*.94;
        box(x,y+h*.5,z,.24,h,.24,ash);
        box(x,y+h*.61,z,.269,.087,.27,iron);
        for(let j=-1;j<=1;j++)beam([x+j*.072,y+h-.08,z],[x+j*.08+.02,y+h+.14+rand()*.35,z+.05],.077,j?ash:0x996a38,.18,.1)
      }
      for(let i=0;i<4;i++){
        const z=rand()*1.55-.83;
        beam([-1.37,y+.11*i,z],[1.28,y+.06*i+.28*rand(),-z+.19],.17,i===1?dark:oak,.14)
      }
      for(let j=0;j<2;j++)beam([-.32,y+.5,-.88+j*.55],[1.08,y+.69,-.52+j*.55],.068,ash);
      for(let i=0;i<5;i++)beam([-.27+i*.29,y+.53+i*.038,-.88+i*.074],[-.27+i*.29,y+.53+i*.038,-.33+i*.074],.059,heart);
    }
    if(claim)footing();
    function finish(){
      const lower=weather(a0.mesh(kind+' · frame'),claim&&p>=.81);
      const upper=(claim||guard)&&p>=.81?weather(a1.mesh(kind+' · crown'),claim):null;
      return {lower,upper,refs:0,peak,H,D}
    }
    if(claim&&p<.18)return finish();
    if(guard&&p<.18){
      // A destroyed post remains at its coordinates and can be rebuilt.
      for(const x of [-P,P])for(const z of [-P,P]){
        drum(-.13,.32,.22,0x887f6b,6,x,z,.19);
        const h=.41+rand()*.53;
        box(x,h*.5,z,.231,h,.223,ash);
        box(x,h*.65,z,.264,.105,.254,iron);
        for(const j of [-1,1])beam([x+j*.054,h-.04,z],[x+j*.06,h+.08+rand()*.18,z-.014],.104,dark,.194,.065)
      }
      for(let j=0;j<7;j++){
        const u=rand()*1.45-.76,a=[-1.028,.1+j*.022,u],b=[.95,.083+j*.069,-u];
        beam(a,b,.15,j%2===0?ash:0x5b3824,.156)
      }
      for(const d of [-1,1]){
        const p=(x,t)=>[x-.18,.14+.567*t,.39+d*(1-t)*.74];
        for(let j=0;j<4;j++)for(let k=0;k<3;k++){
          const x=k*.31-.47,l=j*.25;
          if(k!==2||j!==0)a0.face(p(x,l),p(x+.31,l),p(x+.31,l+.25),p(x,l+.25),roof,.56+rand()*.36,0,.78);
        }
        beam(p(-.47,0),p(-.47,1),.079,ash,.11)
      }
      for(let j=0;j<17;j++){
        const a=rand()*2*PI,b=.72+rand()*.51;
        box(cos(a)*b,.063,sin(a)*b,.17,.119,.24,j%2?iron:roof,a)
      }
      return finish()
    }
    if(banner){
      const h=max(.2,3.2*p*1.65);
      drum(-.17,.3,.318,0x797367,8,0,0,.227);
      drum(.123,.158,.201,0xbdad92,8,0,0,.154);
      drum(.28,min(2.985,h),.073,oak,8,0,0,.054);
      for(let i=0;i<3;i++)drum(.26+i*.091,.041,.099,brass,8);
      if(p>.61){
        for(const y of [2.88,3.15])drum(y,.065,.083,brass,8);
        box(.463,3.03,0,1.234,.057,.054,oak);
        for(const x of [-.13,1.047])box(x,3.03,0,.09,.093,.088,brass);
        beam([0,3.205,0],[0,3.53,0],.162,brass,.11,.03);
        for(let n=0;n<4;n++)box(.108+n*.258,2.99,0,.077,.115,.036,bronze)
      }
      return finish()
    }
    const y0=claim?1.2:0;
    const h=p===1?Y:y0+(Y-y0)*min(1,max(.08,(p-(claim?.15:0))/.5));
    for(const x of [-P,P])for(const z of [-P,P]){
      if(!claim){drum(-.34,.54,.233,0x827966,6,x,z,.201);drum(.17,.092,.229,0xaba28a,6,x,z)}
      box(x,(y0+h)*.5,z,.223,h-y0+.05,.224,dark);
      for(const d of [-1,1]){
        box(x+d*.093,(y0+h)*.5,z,.043,h-y0,.227,style.wood);
        box(x,(y0+h)*.5,z+d*.112,.19,h-y0,.014,oak)
      }
      for(const y of [y0+.19,D-.54,D+.09,D+.9,Y-.14]){
        if(y>=h)continue;
        box(x,y,z,.267,.114,.257,iron);box(x,y+.005,z,.274,.036,.264,brass)
      }
      if(p===1&&!claim&&!guard)drum(Y-.04,.15,.193,0xa78149,4,x,z,.051)
    }
    function platform(v,ht,high){
      box(0,v-.131,0,2*H+.18,.103,2*H+.18,dark);
      const span=2*H+.2,boards=12,w=span/boards;
      for(let i=0;i<boards;i++){
        const x=-span*.5+w*(i+.5);
        box(x,v-.046,0,w-.006,.092,span,0xad7c4a,0,.76+.27*rand());
        if(high){
          const r=rand()*.08;
          box(x+r,v+.0008,.2,.009,.0015,rand()*1.35,0x6c422a)
        }
      }
      for(let j=-2;j<=2;j++){
        box(j*H*.446,v-.26,0,.117,.17,H*2+.392,oak);
        for(const side of [-1,1])box(j*H*.446,v-.26,side*(H+.201),.092,.113,.021,heart)
      }
      for(let f=0;f<4;f++){
        const a=f*half,R=H-.04;
        slot(a0,a,0,v-.149,H+.062,2*H+.23,.152,.126,dark);
        slot(a0,a,0,v-.082,H+.126,2*H+.25,.04,.035,brass);
        const rails=f===0?[[-H,-.49],[.49,H]]:[[-H,H]];
        for(const [l,r] of rails){
          const n=Math.round((r-l)/.211),w=(r-l)/n;
          for(let i=0;i<n;i++)slot(a0,a,l+w*(i+.5),v+ht*.462,R,w-.014,ht*.927,.074,oak,.84+rand()*.45);
          slot(a0,a,(l+r)*.5,v+ht*.25,R+.045,r-l,.076,.054,dark);
          slot(a0,a,(l+r)*.5,v+ht*.87,R+.046,r-l,.066,.062,iron);
          slot(a0,a,(l+r)*.5,v+ht,R,r-l,.124,.171,heart);
          for(let i=0;i<n;i+=2)slot(a0,a,l+w*(i+.5),v+ht*.87,R+.08,.042,.042,.021,brass)
        }
      }
    }
    for(let f=0;f<4;f++){
      const a=half*f,lo=y0+.26,hi=D-.297;
      const along=(x,y,d=0)=>quarter(a,x,y,P+d);
      if(p>=.37){
        const m=min(hi,h-.04),mid=.5*(lo+m);
        for(const v of [lo,mid,m])slot(a0,a,0,v,P,P*2,.136,.12,oak);
        for(const side of [1,-1]){
          beam(along(-side*P,lo,side*.052),along(side*P,m,side*.052),.116,heart,.126);
          if(m>hi-.1)beam(along(side*P-.45*side,m+.07),along(side*P,m-.54),.127,dark)
        }
        const r=P+.146;
        slot(a0,a,0,mid,r,.262,.262,.075,iron);
        tile(a0,a,0,mid,r+.04,.124,.12,brass);
        tile(a0,a,0,mid,r+.042,.063,.064,iron);
      }
      if((claim||guard)&&p>=.81){
        for(const d of [-1,1]){
          const point=quarter(a,P*d,Y-.52,P);
          beam(point,quarter(a,(P-.454)*d,Y-.057,P),.116,heart)
        }
      }
    }
    if(guard&&h>1.65)platform(1.46,.47,false);
    if(p>=.62)platform(D,guard?.515:.921,true);
    if(p>=.5){
      const z=guard?1.25:H+.24,top=min(D+(guard?.12:.9),h);
      for(const x of [-.27,.27]){
        box(x,top/2,z,.078,top,.086,heart);
        for(let j=.28;j<top;j+=1.24)box(x,j,z,.091,.1,.096,iron)
      }
      for(let j=.3;j<top-.034;j+=.32)box(0,j,z,.592,.051,.074,edge);
    }
    if(!(claim||guard)||p<.81)return finish();
    const R=H+(claim?.55:.3);
    for(let f=0;f<4;f++){
      const a=half*f;
      // A concave four-sided hip with shingled eaves and a gilded ridge.
      const b=(u,t,o=0)=>quarter(a,u*(1-t)*R,Y+o+(peak-Y)*(.72*t+.28*t*t*t),R*(1-t));
      a1.beam(b(-1,0,-.052),b(1,0,-.052),.14,style.wood,.15);
      a1.beam(b(-1,0,-.03),b(1,0,-.03),.156,brass,.032);
      if(claim){
        const q=quarter(a,1.528,Y-.58,1.53);
        lamp(a1,q[0],q[2],q[1]);
        a1.beam(quarter(a,1.528,Y-.128,1.53),b(.827,0,.014),.03,iron)
      }
      const rows=8;
      for(let j=0;j<rows;j++){
        const t=j/rows,next=(j+1)/rows;
        a1.face(b(-1,t,-.031),b(1,t,-.031),b(1,next,-.031),b(-1,next,-.031),iron);
        a1.beam(b(-1,t,.077),b(-1,next,.077),.099,brass,.075);
        if(j/rows>max(0,(p-.81)/.19))continue;
        const n=(rows-j)*2;
        for(let k=0;k<n;k++){
          const left=-1+2*k/n,right=-1+2*(k+1)/n,r=.027+.025*rand(),tone=.78+.46*rand();
          const ll=b(left,t,r),rr=b(right,t,r);
          a1.face(ll,rr,b(right,next,.006),b(left,next,.006),roof,tone,0,.83);
          a1.face(b(left,t,-.01),b(right,t,-.01),rr,ll,roof,tone*.57);
        }
      }
    }
    if(p===1){
      a1.drum(peak-.094,.216,.253,iron,8,0,0,.137);
      a1.drum(peak+.1,1.1,.051,dark,8,0,0,.034);
      for(const y of [.16,.42,1.12])a1.drum(peak+y,.06,.071,brass,8);
      a1.drum(peak+1.18,.218,.113,gilt,6,0,0,.001)
    }
    return finish()
  }
  // Paint the same sun-and-citadel on the field above the crest and on the
  // shield cloths. Forts may change hands without swapping the native model.
  function silk(hex,vertical){
    const key=hex+'-'+vertical;
    let cloth=clothMaps.get(key);
    if(cloth){cloth.refs++;return cloth}
    const c=document.createElement('canvas'),w=c.width=vertical?192:384,h=c.height=vertical?288:192;
    const q=c.getContext('2d'),rand=GX.rng(508),gold='#f3c568',ivory='#fff5d1';
    const path=(color,points)=>{
      q.beginPath();for(let i=0;i<points.length;i+=2)q.lineTo(points[i],points[i+1]);q.closePath();q.fillStyle=color;q.fill()
    };
    q.fillStyle='#'+hex.toString(16).padStart(6,'0');q.fillRect(0,0,w,h);
    path('rgba(0,0,0,.23)',[0,0,w,h,w,0]);
    path('rgba(254,240,221,.084)',[0,h,0,h*.7,w,w*.19,w,h*.66]);
    for(let i=0;i<2;i++){
      q.lineWidth=i?2:7;q.strokeStyle=i?ivory:gold;
      q.strokeRect(6+i*8,6+i*8,w-(12+i*16),h-(12+i*16))
    }
    q.translate(vertical?w*.5:w*.406,vertical?h*.426:h*.5);
    for(let j=0;j<12;j++){
      path(gold,[-5,-51,0,j%3===0?-78:-66,5,-51]);q.rotate(PI/6)
    }
    q.beginPath();q.arc(0,0,48,0,PI*2);q.strokeStyle=ivory;q.lineWidth=3;q.stroke();
    path(gold,[-34,23,-27,13,-27,-10,-33,-16,-33,-26,-25,-26,-25,-18,-17,-18,-17,-26,-8,-26,-8,-18,8,-18,8,-26,17,-26,17,-18,25,-18,25,-26,33,-26,33,-16,27,-10,27,13,34,23,8,23,8,6,0,0,-8,6,-8,23]);
    path(ivory,[-35,23,-8,23,-8,29,-35,29]);path(ivory,[8,23,35,23,35,29,8,29]);
    path(ivory,[0,-40,6,-32,0,-24,-6,-32]);
    q.setTransform(1,0,0,1,0,0);
    for(let i=0;i<1900;i++){
      q.fillStyle=rand()<.5?'rgba(24,21,19,.087)':'rgba(251,242,221,.066)';
      q.fillRect(rand()*w,rand()*h,2+rand()*8,1)
    }
    const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=4;
    cloth={map,key,refs:1};clothMaps.set(key,cloth);return cloth
  }
  function release(cloth){
    if(cloth&&!--cloth.refs){clothMaps.delete(cloth.key);cloth.map.dispose()}
  }
  function fade(m,f){
    if(m.opacity===f)return;
    m.opacity=f;m.depthWrite=f>.95;m.transparent=f<.999
  }
  function flying(root,s,sheet,hanging,panels){
    const index=[],uv=[],X=hanging?6:14,Y=hanging?9:8;
    const pos=new T.BufferAttribute(new Float32Array(panels.length*(X+1)*(Y+1)*3),3);
    pos.setUsage(T.DynamicDrawUsage);
    const geo=new T.BufferGeometry();
    for(const panel of panels)for(let i=0;i<=Y;i++)for(let j=0;j<=X;j++){
      const id=uv.length*.5;uv.push(j/X,1-i/Y);
      if(i!==Y&&j!==X)index.push(id,id+X+1,id+1,id+1,id+X+1,id+X+2)
    }
    geo.setIndex(index);geo.setAttribute('position',pos);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const material=new T.MeshStandardMaterial({roughness:.92,side:T.DoubleSide});
    const flag=new T.Mesh(geo,material);
    flag.name=hanging?'Citadel standard':'Crown pennant';
    flag.castShadow=flag.receiveShadow=true;root.add(flag);
    let tint,cloth;
    const offset=abs(.516*s.x+.27*s.z)%9;
    function update(hex,f,t,theta,power){
      if(hex!==tint){
        release(cloth);cloth=silk(hex,hanging);tint=hex;
        material.map=cloth.map;material.needsUpdate=true
      }
      fade(material,f);
      let k=0;
      for(const [anchor,y,r,a,w,h] of panels){
        const angle=hanging?a:theta+.081*sin(t*1.77+offset),C=cos(angle),S=sin(angle);
        for(let i=0;i<=Y;i++)for(let j=0;j<=X;j++){
          const x=j/X,v=i/Y;
          let u,z,height;
          if(hanging){
            const t0=t*3.2-v*2.8+offset+a;
            u=anchor+(x-.5)*w+.042*v*v*power*cos(t0);
            height=y-h*v*(1-.248*abs(2*x-1))+.017*v*sin(t0+2.5*x);
            z=r+v*(.061+.031*sin(13*x+v*2)+power*(.061+.057*sin(t0+5*x)))
          }else{
            const ph=offset+t*(4+power)-x*7.1+v*.8;
            u=.028+x*w*(1-.264*(1-abs(2*v-1)))*(.85+.12*power);
            height=y-v*h-.115*x*x*(1.33-power)+.066*x*sin(ph*.72);
            z=x*(.162*power*sin(ph)+.093*sin(2.33*ph+v))
          }
          pos.setXYZ(k++,C*u+S*z,height,C*z-S*u)
        }
      }
      pos.needsUpdate=true;geo.computeVertexNormals();
      if(!geo.boundingSphere){
        geo.computeBoundingSphere();
        if(!hanging){geo.boundingSphere.center.set(0,sheet.peak+.71,0);geo.boundingSphere.radius=2.35}
        else geo.boundingSphere.radius+=.35
      }
    }
    return {update,dispose(){release(cloth);geo.dispose();material.dispose()}}
  }
  function make(s,d,frac){
    const kind=s.type,guard=kind==='guard_post',claim=kind==='claim_tower',banner=kind==='town_banner';
    if(!guard&&!claim&&!banner&&kind!=='lookout')return null;
    const district=guard&&FORTS_C.find(f=>abs(f.cx-s.x)<f.half+4&&abs(f.cz-s.z)<f.half+4);
    const style=Districts[district?.id]||neutral;
    const p=s.built?1:min(.986,floor(max(0,frac||0)*48)/48);
    const variant=claim&&p<.18?(Math.floor(abs(s.z+13*s.x))%5):0;
    const key=[kind,p,style.id,variant].join('/');
    let tmpl=templates.get(key);
    if(!tmpl){tmpl=towerShell(kind,p,style,variant);templates.set(key,tmpl)}
    tmpl.refs++;
    const {lower,upper,H,D,peak}=tmpl;
    const root=new T.Group();root.name='Fortifications · '+kind;
    function put(o){
      if(!o)return null;
      const m=o.clone();m.material=o.material.clone();
      m.material.onBeforeCompile=o.material.onBeforeCompile;
      m.material.customProgramCacheKey=o.material.customProgramCacheKey;
      root.add(m);return m
    }
    const body=put(lower),cap=put(upper);
    if(cap)root.userData.keepCap=cap;
    const pennant=s.built&&(claim||guard)?flying(root,s,tmpl,false,[[0,peak+1.131,0,0,claim?1.946:1.356,claim?.764:.613]]):null;
    const drapes=s.built&&(banner||claim||guard)?flying(root,s,tmpl,true,banner?
      [[.5,2.993,0,0,.93,1.38]]:[1,2,3].map(j=>[0,D+(guard?.54:.96),H+.154,half*j,guard?.682:.81,guard?.863:1.357])):null;
    function update(){
      lamps.value=(.025+.95*(G.night||0))*(.93+.06*sin(G.time*6));
      const fadeState=TowerFade.list.get(s.id),fb=fadeState?.fb??1,fr=fadeState?.fr??1;
      fade(body.material,fb);if(cap)fade(cap.material,fr);
      if(!pennant&&!drapes)return;
      const hex=guard?(s.obj.userData.townFlag?.color.getHex()??0x3a5a8a):
        !s.owner?(banner?0x8a2a22:0x8a8070):s.owner===Net.name||Social.inParty(s.owner)?0x208343:0xa42721;
      const W=Weather.wind,theta=-Math.atan2(W?.z||0,W?.x||.001)-s.obj.rotation.y;
      const power=min(1.29,max(.22,W?.k??1));
      pennant?.update(hex,fr,G.time,theta,power);
      drapes?.update(hex,fb,G.time,theta,power)
    }
    update();
    return {root,update,dispose(){
      body.material.dispose();cap?.material.dispose();pennant?.dispose();drapes?.dispose();
      if(!--tmpl.refs){
        templates.delete(key);
        for(const o of [lower,upper])if(o){o.material.dispose();o.geometry.dispose()}
      }
    }}
  }
  return {make}
})();
