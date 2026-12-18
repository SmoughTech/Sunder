'use strict';
// All stations are millimetres in the head frame. Each shell fits the actual
// attachment surface, keeping the ears, whiskers, flame and serpent roots free.
window.RoyalHelms=(()=>{
 const T=THREE,V=T.Vector3,{sin,cos,PI,exp,sqrt,abs,pow,max,min}=Math,tau=2*PI;
 const {ball,patch,curve,paint,mesh,merge}=Celestial;
 const {loft}=HDKit;
 const names={djinn:'Sunspire',gorgon:'Coilguard','rat-king':'Burrow King'};
 const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 const bell=(a,w)=>exp(-((a/w)**2)),soft=(x,a,b)=>ease((x-a)/(b-a));
 const tones={};
 function metal(c,r,m=.76){
   const mat=paint(c,r,m);mat.side=T.DoubleSide;
   mat.customProgramCacheKey=()=>'SunderRoyalSteel';
   mat.onBeforeCompile=shader=>{
     shader.vertexShader='varying vec3 helmV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhelmV=position;');
     shader.fragmentShader='varying vec3 helmV;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 headP=fract((helmV+7.)*vec3(.047,.213,.039));
      headP+=dot(headP,headP.zxy+18.7762);
      float fleck=fract((headP.x+headP.z)*headP.y);
      float polish=sin(helmV.y*3.91+cos(helmV.x*.05)*3.2+2.65*sin(.031*helmV.z));
      diffuseColor.rgb*=.932+.124*fleck+.029*polish;
      roughnessFactor+=.041*fleck;
     `)
   };
   return mat
 }
 function finish(m){
  const native=m.gear.helmet==='sig-'+m.id,tag=m.id+native;
  if(tones[tag])return tones[tag];
  const id=m.id,rat=id==='rat-king',fire=id==='djinn';
  const crystal=rat?0xc5103b:fire?0x40defd:0xba54ea;
  const k={steel:metal(native?(rat?0x876139:0x33417f):0x7b90a6,.295),
    dark:metal(native?(rat?0x482932:0x172343):0x384861,.35),
    rim:metal(native?0xffde91:0xdae6ea,.254,.81),
    gold:metal(0xeab455,.281,.79),bronze:metal(0x86502e,.392),
    trim:metal(0xffde8c,.244,.75),ink:paint(0x111a24,.522,.36),
    red:paint(rat?0x8e142d:fire?0x174684:0x16564e,.487,.19),
    gem:paint(crystal,.209,.197,rat?0x820b27:fire?0x127dce:0x571d8e,.479),
    bright:paint(rat?0xff8a78:fire?0xc1faff:0xe39dff,.163,.104,crystal,.61)};
  for(const material of Object.values(k))material.side=T.DoubleSide;
  return tones[tag]=k
 }
 function tools(p,k){
  const path=(mat,fn,r,n=22,d=5)=>curve(p,mat,Array.from({length:n+1},(_,i)=>fn(i/n)),r,n,d);
  const pin=(pt,r,col=k.trim)=>ball(p,col,pt,[r,r,r],7);
  const wire=(mat,pts,r,n=16)=>curve(p,mat,pts,r,n,6);
  const border=(fn,mat,w,d=0,n=18)=>{
   for(let i=0;i<=1;i++){
    path(mat,u=>fn(u,i,d),w,n);
    path(mat,t=>fn(i,t,d),w,n)
   }
  };
  const edge=(fn,mat,w,d=0,n=26)=>{
   for(let i=0;i<=1;i++)path(mat,u=>fn(u,i,d),w,n)
  };
  function plate(mat,f,n=24,h=10,edgeColor=k.rim,r=2.26){
   patch(p,mat,n,h,f);border(f,edgeColor,r,0,min(n,20))
  }
  function stone(pt,w,h,r=1){
   const [x,y,z]=pt;
   const at=(a,t,w0,b=0)=>[x+sin(a)*w0*w,y+cos(a)*w0*h,z+b];
   const ring=(mat,w0,t,d)=>path(mat,u=>at(-u*tau,0,w0,d),t,18,6);
   ball(p,k.ink,pt,[w*1.19,h*1.19,6*r],16);
   ring(k.gold,1.08,2.85*r,2*r);ring(k.trim,.91,1.1*r,3.4*r);
   patch(p,k.gem,10,3,(u,t)=>at(-u*tau,t,[.92,.85,.48,.004][Math.round(t*3)],r*[2.4,4.4,8.8,9.5][Math.round(t*3)]),true);
   pin([x-.29*w,y+.421*h,z+8.7*r],1.82*r,k.bright)
  }
  function cheek(s,rows,slit,orn){
   // Nested side plates articulate around the hinge above the cheek.
   const station=loft(rows);
   const panel=(u,v,d=0)=>{
    const y=mix(rows[0][0],rows.at(-1)[0],v)+23*abs(2*u-1)*(1-v)**4,a=mix(slit(0,v),slit(1,v),u);
    return station(s*a,y,d+5.5*sin(PI*u))
   };
   plate(k.steel,panel,12,20,k.rim,2.16*orn);
   patch(p,k.dark,8,16,(u,t)=>panel(.48+.448*u,.045+.904*t,1.39*orn));
   for(let j=0;j<2;j++)path(j?k.gold:k.bronze,t=>panel(.46+j*.091,.012+.966*t,1.89*orn),j?1.39*orn:1.66*orn,17);
   for(const u of [.17,.82])for(const t of [.165,.763])pin(panel(u,t,1.92*orn),2.86*orn);
   for(let i=0;i<3;i++){
    path(k.ink,t=>panel(.155+.214*t,.361+.097*i+.045*t,1.23*orn),2*orn,5);
    path(k.rim,t=>panel(.155+.214*t,.337+.097*i+.045*t,1.24*orn),.82*orn,5)
   }
   
   const mid=panel(.52,.906,0);
   pin(mid,11.76*orn,k.bronze);
   pin(panel(.52,.906,6*orn),8.18*orn,k.gold);
   pin(panel(.52,.906,11*orn),4.41*orn,k.trim)
  }
  return {path,pin,wire,plate,edge,border,stone,cheek}
 }
 function gorgon(head,p,k){
  const diadem=head.getObjectByName('Amethyst fillet');if(diadem)diadem.visible=false;
  const {path,pin,plate,stone,cheek,wire}=tools(p,k);
  // A cutaway Corinthian helmet. The raked upper edge rises between the two
  // front snakes and leaves their rear articulation completely uncovered.
  const form=loft([[-104,117,116,8],[-62,137,142,3],[0,150,155],[26,151,157],[60,158,164],[94,157,159,-2],[125,145,149,-6],[155,128,131,-7],[203,77,79,-10]]);
  const low=a=>23+21*bell(abs(a)-.584,.392)-36*soft(abs(a),.785,1.34);
  const high=a=>122+37*bell(a,.262)-73*soft(abs(a),.44,1.19);
  const shell=(u,t,d=0)=>{
   const a=(u-.5)*2.58,y=mix(low(a),high(a),t);
   const q=form(a,y,d+6.8*sin(PI*t));
   q[2]+=7.1*bell(a,.38);return q
  };
  plate(k.steel,shell,58,15,k.rim,2.81);
  patch(p,k.dark,48,6,(u,v)=>shell(u,.021+.268*v,1.16));
  for(const t of [.035,.281,.938])path(k.gold,u=>shell(u,t,2.16),1.91,38);
  // Recessed meander strip above the brows.
  for(const s of [-1,1]){
   const angle=t=>.5+s*(.063+.38*t);
   for(let j=0;j<5;j++){
    const glyph=[[0,.099],[0,.219],[.79,.219],[.79,.097],[.30,.097],[.30,.164],[.54,.164]];
    for(let i=1;i<glyph.length;i++){
     const a=glyph[i-1],b=glyph[i];path(k.trim,t=>shell(angle((j+mix(a[0],b[0],t))/5),mix(a[1],b[1],t),2.54),1.05,3,4)
    }
   }
   for(let j=0;j<4;j++){
    const fan=(u,t,d=0)=>{
      const a=.056+.081*j,span=(u-.5)*.077*pow(max(0,sin(PI*t)),.676);
      return shell(.5+s*(.022+a*(.14+.86*t)+span),.297+.609*t,1.26+4.67*sin(PI*t)*(1-abs(u*2-1))+d)
    };
    patch(p,j%2?k.dark:k.steel,7,12,fan);
    for(const u of [0,.5,1])path(u===.5?k.gold:k.rim,t=>fan(u,t,.85),1.19,13)
   }
   // Side cheeks and protective hinges leave the ear cups and drops free.
   cheek(s,[[-121,104,139,5],[-85,134,149,3],[-47,148,157],[0,154,167],[39,156,169]],
     (u,v)=>u?1.315-.14*(1-v):.628+.314*v+.122*bell(v-.744,.19),1);
   for(let i=0;i<2;i++){
    const lam=(u,t,d=0)=>{
     const a=s*(1.75+1.394*u),y=-112+27*i+38*t+26*(1-u)**2;
     return form(a,y,d+5*(1-t)+6*i)
    };
    plate(k.dark,lam,22,7,k.gold,1.93)
   }
  }
  // A narrow nasal with an open-ended spear bevel avoids the fangs.
  const ridge=(u,t,d=0)=>{
    const x=(u*2-1)*(6+9*pow(t,3)+5*bell(t-.12,.146));
    return [x,-42+106*t+4*abs(u*2-1),160+9*(1-abs(u*2-1))+d]
  };
  plate(k.dark,ridge,8,14,k.rim,1.63);
  path(k.gold,t=>ridge(.5,t,1),1.55,18);
  const center=[0,87,176];
  ball(p,k.bronze,[0,87,157],[26,46,22],18);
  for(const s of [-1,1])wire(k.gold,[[0,156,127],[16*s,130,150],[24*s,91,173],[17*s,63,173],[0,34,172]],3,20);
  stone(center,15.5,27.8);
 }

 function rat(head,p,k){
  for(const child of head.children)if(child.name==='Gutter crown')child.visible=false;
  const {path,pin,plate,stone,wire,edge}=tools(p,k);
  // The keyhole cutouts clear both ear cups, with the plate relieved much
  // farther towards the outside of each ear. The nasal is a separate rail.
  function dome(u,t,d=0){
   const a=(u-.5)*tau,b=abs(a),f=cos(a),ear=bell(b-1.746,.314);
   const start=.099+.367*bell(b-.66,.467)+.176*max(f,0)-.456*soft(b,.827,1.376)+1.56*ear;
   const h=mix(start,PI*.5,t),st=sin(h),ct=cos(h),r=ct*(1+.015*cos(8*a)*sin(t*PI));
   const flare=-33*max(0,f)**6*pow(max(0,1-t),2);
   return [sin(a)*(352+d)*r,199+(318+d)*st,(f*(326+d)+flare)*r+52]
  }
  patch(p,k.steel,96,22,(u,t)=>dome(u,t),true);
  const brow=(u,v,d=0)=>dome(u,.003+.134*v,d+13+6*sin(v*PI));
  patch(p,k.dark,108,7,brow,true);
  edge(brow,k.rim,5,0,114);
  path(k.gold,t=>brow(t,.226,1.24),2.5,102);
  for(let j=0;j<36;j++){
    const a=(j+.5)/36;
    if(abs(.5-a)>.031&&abs(.322-abs(.5-a))>.03&&abs(.25-abs(.5-a))>.022)
     pin(brow(a,.593,1.24),6.3,k.gold)
  }
  for(let j=0;j<8;j++){
   const a=j/8;
   path(k.rim,t=>dome(a,.114+.868*t,2.74),5.74,24);
   path(k.gold,t=>dome(a,.143+.854*t,7.18),2.71,22)
  }
  for(const s of [-1,1]){
   // Long slotted cheek plates follow the wedge of the muzzle, while
   // the lower edge lifts away from the flexing whisker pads.
   const guard=loft([[54,299,264,55],[97,343,289,61],[165,366,311,55],[231,351,302,59],[304,335,285,61],[366,286,264,56]]);
   const f=(u,v,d=0)=>{
    const a=mix(.779+.12*sin(v*PI)+.158*v,1.481-.156*v,u);
    return guard(s*a,67+246*v+38*abs(u*2-1)*(1-v)+14*sin(u*PI),d+7*cos(PI*(u-.5)))
   };
   plate(k.dark,f,17,18,k.rim,4.73);
   for(let j=0;j<3;j++){
      const wing=(u,t,d=0)=>f(.033+u*.92,.036+.267*j+.342*t+.048*u,5+12*(1-t)+d);
      patch(p,k.steel,18,8,wing);
      path(k.gold,u=>wing(u,.015,.82),3,21);
      for(const u of [.12,.886])pin(wing(u,.23,.74),5.63);
   }
   pin(f(.685,.889,11),26,k.bronze);pin(f(.685,.889,23),18,k.gold);pin(f(.685,.889,31),12,k.red);
   const outline=[[8,246,361],[79,290,346],[149,329,323],[217,359,280],[273,346,209],[303,306,162]];
   const visor=outline.map(([x,y,z])=>[x*s,y,z]);
   const lower=new T.CatmullRomCurve3(visor.map(v=>new V(...v)));
   const hood=(u,v,d=0)=>{
     const a=lower.getPoint(u),b=dome(.5+s*(.002+.189*u),.098,20);
     return a.lerp(new V(...b),v).add(new V(s*d*sin(1.26*u),d,(d+5*sin(PI*v))*cos(1.26*u))).toArray()
   };
   plate(k.steel,hood,24,9,k.gold,4.21);
   path(k.rim,t=>hood(t,.34,1.43),2.96,25);
  }
  // A central scalloped bridge and riveted nasal sit well short of the nose.
  const f=(u,v,d=0)=>{
   const j=2*u-1,w=33+22*v-16*sin(PI*v);
   return [j*w,176+154*v+18*abs(j),494-173*v-34*sin(v*PI)-9*abs(j)+d+12*(1-abs(j))]
  };
  plate(k.dark,f,10,14,k.rim,4.5);path(k.gold,t=>f(.5,t,1.8),4.2,13);
  for(let j=0;j<3;j++)for(const u of [.19,.81])pin(f(u,.179+j*.254,2.39),4.91,k.gold);
  ball(p,k.bronze,[0,362,307],[53,70,32],20,[-.45,0,0]);
  ball(p,k.gold,[0,355,320],[48,62,28],20,[-.25,0,0]);
  for(const s of [-1,1])wire(k.trim,[[0,424,292],[39*s,400,320],[46*s,362,327],[37*s,314,347],[0,291,352]],3.41,22);
  stone([0,351,344],32,43,1.981);
  // Castellated coronet bolted onto the domed cap. Each point is backed
  // with oxblood enamel and has its own golden finial.
  const circ=(a,y,d=0)=>[(135+d+.197*(y-472))*sin(a),y,55+(134+d+.197*(y-472))*cos(a)];
  const cap=(u,v,d=0)=>circ(tau*u,466+62*v,d+6*sin(PI*v));
  patch(p,k.red,56,9,cap,true);edge(cap,k.gold,7,0,51);
  path(k.trim,u=>cap(u,.329,1.441),2.34,45);
  for(let j=0;j<8;j++){
    const a=tau*j/8;
    const point=(u,v,d=0)=>{
      const th=a+(u-.5)*.776*(1-.75*pow(sin(PI*.5*v),.86));
      return circ(th,505+v*(j%2?59:87),d+11*sin(PI*u))
    };
    plate(k.gold,point,9,11,k.trim,2.94);
    pin(point(.5,1,0),10,k.gold);pin(point(.5,.317,2),9,k.gem)
  }
  ball(p,k.dark,[0,503,55],[151,38,151],25);
  pin([0,539,55],15,k.gold)
 }

 function djinn(head,p,k){
  for(const child of head.children){
   if(child.name==='Gutter crown'||child.isGroup&&child.position.z<-.135&&child.position.y>.24)child.visible=false
  }
  const {path,pin,plate,stone,wire,cheek,edge}=tools(p,k);
  const shape=loft([[66,109,111,8],[135,129,131],[169,134,136],[209,135,144],[242,138,146],[284,134,138,-8],[319,118,112,-19],[348,112,103,-29],[380,99,98,-38]]);
  const shell=(u,v,d=0)=>{
    const a=(u-.5)*tau,b=abs(a);
    const ear=bell(b-1.881,.39);
    const y0=193+23*bell(b-.643,.52)-121*soft(b,1.13,2.41)+82*ear;
    const y1=295+42*bell(b,.275)+52*bell(b-1.396,.416);
    return shape(a,mix(y0,y1,v),d+6.77*sin(v*PI))
  };
  patch(p,k.steel,76,15,shell,true);
  edge(shell,k.rim,2.51,0,64);
  patch(p,k.dark,76,5,(u,t)=>shell(u,.027+.217*t,1.91),true);
  for(const t of [.06,.228,.88])path(k.gold,u=>shell(u,t,3.59),1.49,70);
  for(let i=0;i<34;i++){
    const u=(i+.429)/34;
    pin(shell(u,.143,3.52),2.04,k.trim)
  }
  for(const s of [-1,1]){
    cheek(s,[[63,103,128,8],[83,116,132,7],[115,127,138,3],[145,134,139],[180,137,141],[221,134,142]],
      (u,v)=>u?1.397-.077*v:.627+.196*bell(v-.698,.297),.864);
    // Winglike lames rise along the outside of the updraft. A broad central
    // gap lets the glowing locks flow backwards without cutting the crest.
    for(let i=0;i<3;i++){
      const base=[[74,231,112],[109,229,82],[129,216,56]][i];
      const bend=[[162,293,95],[168,296,33],[179,292,-23]][i];
      const end=[[167,383,-18],[199,369,-75],[208,328,-138]][i];
      const arc=new T.QuadraticBezierCurve3(new V(...base),new V(...bend),new V(...end));
      const vane=(u,t,d=0)=>{
        const mid=arc.getPoint(t),w=(4+23*sin(PI*t)**.723)*(1-.48*t),j=(2*u-1)*w;
        return [s*(mid.x+j*.712+d+6*(1-abs(2*u-1))),mid.y-j*.683+d*.64,mid.z-j*.331+d*.649]
      };
      plate(i%2?k.dark:k.steel,vane,8,22,k.gold,1.884);
      path(k.trim,t=>vane(.5,t,1.59),1.46,16);
      pin(vane(.5,.28,3),4.51,k.gem)
    }
    const crest=[[1,212,151],[38,223,144],[78,243,126],[99,276,106],[127,317,55]];
    wire(k.gold,crest.map(([x,y,z])=>[s*x,y,z]),2.93,22);
    for(let i=0;i<4;i++){
     const a=.264+.18*i;
     const inlay=(u,t,d=0)=>{
      const j=a+.34*t+.071*(2*u-1)*pow(max(0,sin(PI*t)),.72);
      return shell(.5+s*j/tau,.264+.629*t,d+2+4*sin(PI*t)*sin(PI*u))
     };
     patch(p,i%2?k.steel:k.dark,6,14,inlay);
     path(k.rim,t=>inlay(0,t,1.78),1.14,12);
     path(k.gold,t=>inlay(.5,t,1.78),1.14,12);
    }
    for(let j=0;j<3;j++){
      const neck=(u,v,d=0)=>{
       const a=2.14+u*(PI-2.14);
       return shape(s*a,88+35*j+39*v+61*pow(1-u,2),d+11*(1-v)+7)
      };
      patch(p,j%2?k.dark:k.steel,21,8,neck);
      edge(neck,k.gold,2.3,0,21)
    }
  }
  // Fluted keystone over the flame aperture.
  const ridge=(u,t,d=0)=>{
    const w=14+12*sin(t*PI)-9*pow(t,4),j=2*u-1;
    return [j*w,192+152*t,145+23*sin(PI*t)-46*t*t-18*abs(j)+d]
  };
  plate(k.dark,ridge,10,18,k.gold,2.5);
  path(k.rim,t=>ridge(.5,t,1.61),2.23,18);
  ball(p,k.gold,[0,246,155],[23,35,12],17);
  stone([0,246,167],14,23,1.13)
 }
 function fit(m){
   const head=m.c.segs.head,build={gorgon,djinn,'rat-king':rat}[m.id];
   if(!build||!head)return;
   const p=new T.Group();p.scale.setScalar(.001);p.name=names[m.id];
   build(head,p,finish(m));merge(p);head.add(p);
   return p
 }
 return {fit,names}
})();

