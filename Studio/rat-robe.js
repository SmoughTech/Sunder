/* Split mantle and scavenged coronation jewelry. Distances are local to the pelvis. */
window.makeRatRobe=function(torso,k,withCloak){
 'use strict';
 const T=THREE, {sin,cos,PI,abs,pow,min,max}=Math, tau=2*PI;
 const {paint,mesh,patch,ball,curve,merge}=Celestial;
 const p=new T.Group();p.name='Mantle of the warren';torso.add(p);
 const rand=GX.rng(11077),sat=x=>min(1,max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x)),lerp=(a,b,u)=>a+(b-a)*u;
 const line=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));
 const wine=paint(0x86152b,.8,.02),hem=paint(0x510f22,.72,.025),red=paint(0xa22032,.75,.03),old=paint(0x79502a,.54,.56);
 const braid=paint(0xd89a47,.46,.5),brass=paint(0xb47935,.38,.7),black=paint(0x291c23,.86),cream=paint(0xe4cba1,.89),snow=paint(0xffebc4,.91),tan=paint(0xbda384,.92);
 const gem=paint(0xae001c,.21,.29,0xb0060c,.23),gold=k.gold,shine=k.shine;
 for(const m of [wine,hem,red,braid,cream,snow,tan,black,old])m.side=T.DoubleSide;
 // Fabric ridges become wider toward the ragged hem. The rear opening starts above the tail.
 if(withCloak!==false)for(const s of [-1,1]){
  const rip=Array.from({length:53},(_,j)=>.015*rand()+((j+(s<0?2:0))%10===5?.066+.051*rand():rand()>.84?.039:0));
  function cloak(u,v,d=0){
   const idx=min(51,Math.floor(u*52)),damage=lerp(rip[idx],rip[idx+1],52*u-idx);
   const y=.511-.906*v+(.038*cos(35*u+s)-.018*sin(17*u)+.026*sin(5*u+s))*v**3+v**11*damage
        +pow(u,5)*(.203*smooth((v-.48)/.5)+.036);
   const flare=smooth(v*1.43),throat=1.2+.49*smooth(v*6)-.53*smooth((v-.24)*1.67);
   const a=lerp(throat,PI-.42*smooth((v-.39)*2.45),u);
   const wave=sin(34*u+1.45*v+.31*s)+.26*sin(72*u+.7*v)+.35*sin(16*u-v);
   const fold=(.012+.03*v)*wave;
   const r=.321+.142*flare+.096*v*v+fold+d;
   const depth=.268+.148*flare+.159*v*v+fold+d;
   return [s*r*sin(a)+.034*sin(4*v)*v,y,.014-.049*flare-.192*v*v+depth*cos(a)];
  }
  patch(p,wine,52,21,cloak,false,s>0);
  const ar=(u,v,d)=>cloak(u,v,d);
  function facing(m,x,y,h=19){
   patch(p,m,2,h,(u,v)=>ar(lerp(x,y,u),v,.0038),false,s>0);
  }
  facing(hem,0,.072);facing(hem,.965,1);
  for(const f of [.01,.064,.986]){
   curve(p,braid,line(19,t=>ar(f,t,.006)),f===.01?.007:.0033,28,5)
  }
  for(const f of [.865,.885]){
   patch(p,braid,52,1,(u,v)=>ar(u,f+v*(f>.88?.017:.007),.0075),false,s>0)
  }
  // Small gold diamonds stitched into the curtain edge.
  for(let i=0;i<6;i++){
   const v=.218+i*.108;
   patch(p,braid,2,2,(a,b)=>ar(.036+.017*(1-abs(2*b-1))*(a*2-1),v+.029*(2*b-1),.007),false,s>0);
  }
 }
 // A shawl drapes over the attachment at the shoulders. Each side tapers to a rolled front lapel.
 function capelet(a,v,d=0){
   const b=cos(a),x=abs(sin(a)),front=pow(max(0,b),4);
   const y=.63-.063*front-(.281+.072*front-.049*x)*v+.015*cos(8*a)*v;
   const r=.027+.05*v+.024*x+.017*sin(a*16+.8*v)*v;
   const t=k.surface(a,y,r+d);
   t[0]+=.033*sin(a)*v;t[2]+=.023*cos(a);
   return t;
 }
 const lapel=(u,v,d=0)=>{const b=.117+.59*v*v;return capelet(b+(tau-b*2)*u,v,d)};
 patch(p,red,70,10,lapel,false,true);
 patch(p,hem,70,2,(u,v)=>lapel(u,.85+v*.15,.003),false,true);
 for(const f of [.859,.959])patch(p,braid,70,1,(u,v)=>lapel(u,f+.033*v,.0045),false,true);
 for(const u of [0,1])curve(p,gold,line(11,v=>lapel(u,v,.002)),.006,14,5);
 // Tapered ermine roll, rim guard hairs and dark tips.
 function cuff(u,t,d=0){
   const a=.24+u*(tau-.48),front=max(0,cos(a)),side=sin(a)**2;
   const cy=.553-.128*front**3+.012*side;
   const rt=(.084+.012*side)*(.54+.46*min(1,u*19,(1-u)*19));
   const texture=.004*cos(37*a+3*t)+.003*sin(23*a-t);
   const r=.29+.042*side+(.012+rt+d+texture)*cos(t);
   return [sin(a)*r,cy+(rt+d+texture)*sin(t),.065+(r-.021)*cos(a)];
 }
 patch(p,cream,104,11,(u,v)=>cuff(u,v*tau));
 for(let j=0;j<115;j++){
   const u=(j+.5)/115,t=-1.22+1.64*rand(),w=.006+rand()*.008;
   const drop=.026+.032*rand(),lean=(rand()-.5)*.04;
   const m=(j%3===0)?snow:(j%7===1)?tan:cream;
   patch(p,m,3,3,(a,b)=>{
    const v=clampU(u+w*(a*2-1)*(1-b*.97));
    const q=cuff(v,t+.53-.77*b,.002+.022*sin(PI*b)*sin(PI*a));
    q[1]-=drop*b*b;q[0]+=lean*b;return q
   });
 }
 function clampU(u){return max(.00001,min(.99999,u))}
 for(let j=0;j<23;j++){
   const u=(j+.5)/23,t=(j%2?.08:-.35)+.3*rand();
   patch(p,black,4,4,(a,b)=>{
    const x=clampU(u+.005*(2*a-1)*(.01+pow(sin(PI*b),.53)*(1.36-b))+.004*b);
    const q=cuff(x,t+.22-.53*b,.0075+.01*sin(a*PI)*sin(b*PI));
    q[1]-=.017*b;return q
   });
 }
 // Broad chain across the chest with alternating edge-on links, and a fine second swag.
 function link(x,y,z,rx,ry,w,angle=0,twist=0,m=gold,n=10){
   const g=new T.TorusGeometry(1,1,5,n);
   const pos=g.getAttribute('position'),uv=g.getAttribute('uv');
   for(let i=0;i<pos.count;i++){
    const a=uv.getX(i)*tau,b=uv.getY(i)*tau;
    pos.setXYZ(i,(rx+w*cos(b))*cos(a),(ry+w*cos(b))*sin(a),w*sin(b));
   }
   g.computeVertexNormals();g.rotateX(twist);g.rotateZ(angle);g.translate(x,y,z);mesh(g,m,p)
 }
 const fastener=(r,lower=0)=>[.204*r,.329+.072*r*r-lower*(1-r*r),.397-.049*r*r];
 for(let i=-8;i<=8;i++){
   const t=i/8;
   link(...fastener(t),.021,.012,.0049,Math.atan(.71*t),i%2?1.04:-.24,i%2?gold:shine)
 }
 curve(p,brass,line(24,t=>fastener(t*2-1,.081)),.0052,28,6);
 for(let i=-8;i<=8;i++){
   const q=fastener(i/9,.081);ball(p,shine,q,[.008,.008,.008],6);
   if(abs(i)===5||abs(i)===3){
    const [x,y,z]=q;
    link(x,y-.011,z,.006,.011,.0024);
    const g=new T.CylinderGeometry(.019,.019,.007,12);g.rotateX(PI/2);g.translate(x,y-.035,z);mesh(g,gold,p);
    link(x,y-.035,z+.004,.015,.015,.002,0,0,shine,12);
    ball(p,brass,[x,y-.035,z+.004],[.006,.008,.003],6);
   }
 }
 for(const s of [-1,1]){
   const [x,y,z]=fastener(s);
   ball(p,old,[x,y,z-.044],[.059,.06,.056],12);
   link(x,y,z-.001,.044,.044,.0065,0,0,gold,15);
   link(x,y,z+.007,.029,.029,.0045,0,0,shine,13);
   ball(p,k.garnet||gem,[x,y,z+.012],[.019,.019,.014],9);
 }
 // Leave breathing room between the pointed jewel and the belt seal below it.
 const set=(m,w,h,d,z,y=.322)=>{
   const g=new T.OctahedronGeometry(1);g.scale(w,h,d);g.translate(0,y,z);mesh(g,m,p)
 };
 set(old,.087,.105,.039,.389);
 set(shine,.078,.095,.03,.407);
 set(brass,.061,.078,.028,.421);
 set(gem,.051,.064,.031,.429);
 for(const s of [-1,1])ball(p,shine,[s*.059,.322,.417],[.009,.011,.008],7);
 merge(p);return p;
};
