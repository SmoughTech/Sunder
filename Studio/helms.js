'use strict';
// Helmet patterns in the same millimetre coordinate frame as the sculpted heads.
// Each profile supplies its own brow height, dome section, ear ports and nape.
window.StudioHelms=(()=>{
 const T=THREE,V=T.Vector3,{PI,sin,cos,abs,min,max,pow,exp,sqrt}=Math,tau=2*PI;
 const {ball,mesh,paint,patch,merge,loops,curve,star}=Celestial;
 const {path,leaf,cone}=HDKit;
 const names={human:'Falcon sallet',elf:'Briarwing',dwarf:'Ramforge',orc:'Siegebreaker',goblin:'Brass lookout',
  halfling:'Hedgerow',giant:'Glacier crown',centaur:'Star rider',vampire:'Duskwing',werewolf:'Night hunter',
  frog:'Marsh bell',reptilian:'Sunfin','wolf-form':'Moonfang',troglodyte:'Deepstone',undead:'Grave spire',
  gorgon:'Coilguard',djinn:'Sunspire','rat-king':'Burrow King',arachnid:'Eightfold sallet'};
 const base=id=>id==='frogfolk'?'frog':id.replace(/-hd$/,''),name=id=>names[base(id)];
 // rx, rz, center z, eye opening, dome apex, dome exponent, ear relief,
 // rear flare, face plate width, cheek point, cheek sweep, gemstone
 const pattern={
   human:[126,139,-3,210,350,1.02,0,54,.67,63,.16,0x3787b8],
   elf:[121,137,-4,214,373,1.38,1,30,.44,74,.07,0x23ca86],
   dwarf:[147,146,-5,219,335,.81,0,22,.71,87,.07,0xd64d14],
   orc:[139,148,-8,218,347,1.12,1,33,.52,99,.035,0xd54721],
   goblin:[134,139,-11,221,355,.9,1,32,.41,94,.12,0x24c6cb],
   halfling:[124,133,-3,218,340,.91,0,34,.43,112,-.03,0x419669],
   giant:[139,144,-5,224,371,.86,0,40,.64,80,.07,0x62e6ff],
   centaur:[129,139,-3,213,356,.97,0,40,.53,60,.215,0x16b8bd],
   vampire:[119,134,-4,213,377,1.28,1,41,.48,62,.17,0xc3082e],
   werewolf:[132,145,-7,208,351,1.06,0,48,.63,65,.03,0xdca83f]
 };
 const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 let grain;
 function brushed(){
  if(grain)return grain;
  const r=GX.rng(721),canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const g=canvas.getContext('2d');g.fillStyle='#efefef';g.fillRect(0,0,256,256);
  for(let j=0;j<1800;j++){
    g.fillStyle=r()>.5?'#0000000b':'#ffffff66';
    const x=r()*256,y=r()*256,len=r()*104;
    g.fillRect(x,y,len,r()*.88);g.fillRect(x-256,y,len,r()*.88)
  }
  grain=new T.CanvasTexture(canvas);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;return grain
 }
 function colors(id,style,accent){
  const signature=HDKit.stock[style],cold=id==='giant',warm=id==='dwarf'||id==='goblin',
  night=id==='vampire'||id==='werewolf',arc=id==='elf'||id==='centaur';
  const two=m=>{m.side=T.DoubleSide;return m};
  const metal=(c,r=.326,k=.815)=>{const m=two(paint(c,r,k));m.map=brushed();return m};
  const steel=metal(signature?.[5]??(night?0x525773:id==='orc'?0x65727b:cold?0x819fb9:0x8395a8)),
  dark=metal(night?0x242439:cold?0x284067:0x3a495e,.413,.738),
  rim=metal(cold?0xe4f8ff:0xd2dee7,.273,.884),
  bronze=metal(warm?0xb36838:0x916040,.436,.691),
  gold=metal(signature?.[6]??(cold?0xa2d6ff:warm?0xf0b35a:0xe7b050),.296,.739),
  ink=two(paint(0x151825,.663,.186)),leather=two(paint(0x4e2b20,.73,.06)),
  wine=two(paint(arc&&id==='elf'?0x11583c:id==='halfling'?0x16625c:id==='werewolf'?0x67354e:0x921934,.588,.157)),
  gem=two(paint(accent,.213,.371,accent,.27)),bone=two(paint(0xe7c19b,.426,.068));
  return {steel,dark,rim,bronze,gold,ink,leather,wine,gem,bone}
 }
 function fit(m){
  const id=base(m.id),choice=m.gear.helmet;
  const item=typeof choice==='string'?Slots.info('helmet',choice):null;
  const p=item&&(item.kind!=='signature'||item.owner!==id)?
    HatFit.fit(m,id,item,{pattern,colors,brushed,crest:(group,owner,k,map)=>forge(m,owner,{group,k,map})}):forge(m,id);
  if(!p)return;
  p.updateWorldMatrix(true,true);
  const inv=new T.Matrix4().copy(m.c.segs.head.matrixWorld).invert(),local=new T.Matrix4(),bounds=new T.Box3();
  p.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    bounds.union(o.geometry.boundingBox.clone().applyMatrix4(local.multiplyMatrices(inv,o.matrixWorld)))
  });
  m.helmetBounds={top:bounds.max.y,width:2*max(abs(bounds.min.x),bounds.max.x),bottom:bounds.min.y,depth:bounds.max.z-bounds.min.z};
  return p
 }
 // Reuse the very same crest sculpture on a custom block for another race.
 // The block maps the donor's temple line to the wearer's actual brow.
 function forge(m,id,attachment=null){
  if(!attachment&&!Wardrobe.hd(m.id))return old(m,id);
  if(!pattern[id])return (['djinn','rat-king','gorgon'].includes(id)?RoyalHelms:WildHelms).fit(m);
  const [rx,rz,cz,brow,top,arch,ear,flare,cheek,tip,sweep,tint]=pattern[id];
  const p=attachment?.group||node(m.c.segs.head);if(!attachment){p.name=names[id];p.scale.setScalar(.001)}
  const {steel,dark,rim,bronze,gold,ink,leather,wine,gem,bone}=attachment?.k||colors(id,id,tint);
  const dwarf=id==='dwarf',gob=id==='goblin',elf=id==='elf',vamp=id==='vampire',giant=id==='giant',orc=id==='orc',horse=id==='centaur',wolf=id==='werewolf',half=id==='halfling',human=id==='human';
  const fillet=vamp||wolf||giant?rim:gold,facet=dwarf?8:giant?12:orc?10:0;
  function shape(a,t,d=0){
    if(attachment)return attachment.map(a,t,d);
    const f=cos(a),s=sin(a),back=max(0,-f),front=max(0,f);
    const line=brow-(dwarf?1:18)*(1-f*f)-back*53+(ear?30:5)*exp(-(((f+.065)/.266)**2))+
     9*front**6-(vamp?39:elf?27:orc?24:human?17:13)*front**23;
    const turn=PI*.5*pow(t,arch*.72),lift=sin(turn),u=pow(max(0,cos(turn)),arch);
    const y=line+(top-line)*lift+d*lift;
    const h=facet?(1+.024*cos(facet*a)):1;
    const fin=(elf?48:vamp?32:human?21:0)*lift*lift;
    return [(rx+d)*s*u*h,y,cz+(rz+d)*f*u*h-fin-back*flare*.68*pow(1-t,3)]
  }
  const stud=(a,b,r=3.7,mat=gold)=>ball(p,mat,b,[r,r,r],7);
  function rod(mat,points,r,n=16){curve(p,mat,points,r,n,6)}
  function ribbon(mat,fn,u,v,r=2,n=27){path(p,mat,t=>fn(u+t*(v-u)),r,n,6)}
  function edge(fn,y,r,col,n=64){ribbon(col,a=>fn(a,y,1),0,tau,r,n)}
  function circ(fn,mat,n=64,h=12){patch(p,mat,n,h,(u,t)=>fn(u*tau,t),true)}
  function stone(x,y,z,w,h,d,material=gem){
    for(const [c,off,r] of [[fillet,0,1.24],[ink,2,1.06],[material,4,.89]]){
      const g=new T.OctahedronGeometry(1);g.scale(w*r,h*r,d);g.translate(x,y,z+off);mesh(g,c,p)
    }
  }
  if(!attachment){
  circ(shape,steel,facet?facet*4:60,23);
  const band=(a,t,d=0)=>shape(a,.002+t*(dwarf?.163:giant?.146:elf?.081:.104),d+4+2*sin(t*PI));
  circ(band,gob?leather:dwarf?bronze:dark);
  edge(band,.009,3.3,fillet);edge(band,.98,2.65,rim);
  const lip=(a,t)=>shape(a,0,5-16*t);
  circ(lip,leather,60,2);
  for(let j=0;j<24;j++){
    const a=tau*(j+.5)/24;
    if(abs(sin(a))>.91||gob&&cos(a)>.36)continue;
    if(dwarf||giant){
      const f=t=>band(a+.116*t,.24+.48*abs(t),2.2);
      ribbon(fillet,f,-1,1,2.05,5)
    }else if(j%2||elf)stud(a,band(a,.46,3),2.85,fillet)
  }
  // Repousse ribs converge on the pole. Bosses end at the brim.
  const steps=dwarf?8:elf||vamp?10:giant?12:6;
  for(let j=0;j<steps;j++){
    const angle=tau*j/steps;
    const rib=(u,t,d=0)=>shape(angle+.111*u*(.6+t)+(elf?.33*sin(PI*t):0),.115+t*.837,d+2.4+3*(1-abs(u)));
    patch(p,orc||wolf||vamp?dark:steel,5,21,(u,t)=>rib(u*2-1,t));
    if(j===0||j===steps/2||dwarf||elf||giant)ribbon(j%2?rim:fillet,t=>rib(0,t,1),0,.963,elf?1.78:2.51,25)
  }
  // Neck protection is built from flared, shingled lames that stop at the ears.
  for(let j=0;j<(half?2:3);j++){
    const nape=(u,t,d=0)=>{
      const a=PI+(u-.5)*(ear?2.386:2.98);
      const s=sin(a),f=cos(a),b=shape(a,.007)[1],v=j*.285+t*.352;
      const foot=shape(a,.007),reach=3+4.5*j+5*t+d;
      return [foot[0]+s*reach,b+8-(half?65:99)*v+9*abs(s),foot[2]+f*reach-3*v]
    };
    patch(p,j%2?dark:steel,36,6,nape);
    // Rolled lower edge and a dark lining visible when viewed from below.
    patch(p,leather,36,2,(u,t)=>nape(u,1,-7*t));
    patch(p,ink,36,3,(u,t)=>nape(u,t,-7));
    ribbon(j===2?fillet:rim,u=>nape(u,1,1),0,1,2.36);
    for(const side of [.045,.955])stud(0,nape(side,.54,2),3.8)
  }
  for(const s of [-1,1]){
    // Cheek rests follow the jaw. The ear channel stays clear on elongated ears.
    const side=(u,t,d=0)=>{
      const steep=pow(t,.72),a=(ear?1.045:1.166)-sweep*t+(u-.5)*cheek*(1-.45*steep);
      const y=shape(a,0)[1]+9;
      const reach=tip+(orc?36:19)*abs(2*u-1)+11*u;
      const thick=d+6+6*sin(PI*u)+(dwarf?12:0);
      return [s*(rx+thick-12*t)*sin(a),y*(1-t)+reach*t,cz+(rz+thick+10*t)*cos(a)+6*t]
    };
    patch(p,ink,14,14,(u,t)=>side(u,t,-6));
    patch(p,wolf||vamp?dark:steel,13,15,side);
    for(const u of [0,1])ribbon(u===1?rim:fillet,t=>side(u,t,1),.04,1,2.72);
    for(const v of [0,1])ribbon(fillet,u=>side(u,v,1),0,1,2.27,12);
    ribbon(dwarf?gold:rim,t=>side(.49,t,1),.13,.902,2.24,15);
    for(let j=0;j<3;j++)stud(0,side(.76,.24+j*.146,1.32),2.66,bronze);
    const hinge=side(.53,.127,3);
    for(const [mat,r,i] of [[ink,16,0],[fillet,13,3],[dark,9,6],[fillet,5,9]]){
      ball(p,mat,[hinge[0]+s*i,hinge[1],hinge[2]+i*.46],[4,r,r],13,[0,-s*.522,0])
    }
  }
  // Riveted central ridge and an articulated nose bridge for the heavy helmets.
  if(human||dwarf||orc||giant||horse||wolf){
    const stop=dwarf?147:human?116:orc?160:giant?156:horse?135:133;
    const bridge=(u,t,d=0)=>{
      const x=2*u-1,w=(dwarf?21:orc?19:14)*(1-.4*t+.242*cos(tau*t));
      return [x*w,(brow+28)*(1-t)+(stop+9*abs(x))*t,rz+cz+8+(dwarf?35:orc?39:giant?24:23)*t-8*x*x+d]
    };
    patch(p,dwarf?gold:steel,9,12,bridge);
    for(const u of [0,1])ribbon(fillet,t=>bridge(u,t,1),0,1,2.58,14);
    ribbon(fillet,u=>bridge(u,1,1),0,1,2.43,9);
    ribbon(rim,t=>bridge(.5,t,1),0,1,1.91,13)
  }
  }
  const jewelAt=(y,w,h,offset=0)=>stone(0,y,cz+rz+11+offset,w,h,7);


  if(human||horse){
    // Raised fluted comb and the horse guard's brush of swept red horsehair.
    const profile=horse?[[0,250,139],[0,326,101],[0,366,27],[0,358,-72],[0,302,-134],[0,206,-159]]:
     [[0,235,143],[0,305,104],[0,347,33],[0,348,-59],[0,308,-130],[0,213,-170]];
    if(!attachment)rod(dark,profile,horse?13:10,36);
    if(!attachment)for(const s of [-1,1])rod(gold,profile.map(([x,y,z])=>[s*(horse?13:9),y,z]),2.8,36);
    if(horse){
      for(let j=0;j<40;j++){
       const a=(j/39)*2.28-.847,b=.61*a;
       const h=143+9*sin(31*a),y=208+h*cos(a),z=-5-h*sin(a);
       const e=78+31*sin(a+.41)+10*cos(a*14);
       const dir=[0,cos(a+b*.26),-sin(a+b*.26)];
       for(let i=-1;i<=1;i++){
        const x=i*9;
        const mount=attachment?shape(a>0?PI:0,1-abs(a)/(PI*.5)):null;
        const f=t=>[x*(1+t*.47),(mount?mount[1]:y)+t*e*dir[1],(mount?mount[2]:z)+t*e*dir[2]-31*t*t];
        curve(p,j%7?wine:bronze,[f(0),f(.5),f(1)],t=>4+4*sin(PI*t),5,5)
       }
      }
      star(p,fillet,[0,233,152],29,.415,5,8);jewelAt(233,9,15,10);
    }else{
      for(const s of [-1,1])for(let j=0;j<4;j++){
       const first=.095+.137*j;
       const wing=(u,t)=>{
         const a=first+t*.399;
         return shape(a*s,.036+.028*j+.14*t+(u-.5)*.081*sin(PI*t),11+3*sin(PI*u))
       };
       patch(p,j%2?gold:rim,7,11,wing)
      }
      jewelAt(233,12,19,3)
    }
  }else if(elf||vamp){
    for(const s of [-1,1]){
      const origin=[s*106,212,78],normal=[s*.415,0,.91];
      if(elf){
       for(let j=0;j<5;j++){
         const end=[s*(124+27*j),318+33*j-7*j*j,-76-16*j],v=[s*(85+j*8),203+j*8,89-j*9];
         const fn=(u,t,d=0)=>{
          const w=(u-.5)*32*pow(sin(PI*t),.672),l=13*sin(PI*t);
          return [v[0]*(1-t)+end[0]*t+s*(w+l),v[1]*(1-t)+end[1]*t+18*sin(PI*t)-w*.41,v[2]*(1-t)+end[2]*t+24*sin(PI*t)+5*sin(PI*u)+d]
         };
         patch(p,j%2?steel:dark,8,18,fn);
         for(const u of [0,.5,1])ribbon(u===.5?rim:gold,t=>fn(u,t,1),.008,.996,u===.5?1.1:2.3,16)
       }
       for(let j=0;j<3;j++){
        const first=.11+j*.137;
        leaf(p,gold,shape(first*s,.077,14),shape((first+.38)*s,.33,16),8,normal,5)
       }
      }else{
       const spars=[[105,206,89],[151,355,-39],[204,379,-115],[197,277,-94],[189,226,-76],[166,195,-52]].map(([x,y,z])=>[x*s,y,z]);
       for(let j=1;j<5;j++){
         const f=(u,t)=>{
          const a=spars[j],b=spars[j+1],o=spars[0],h=sin(PI*u);
          return [(a[0]*(1-u)+b[0]*u)*t+o[0]*(1-t)-s*h*t*11,(a[1]*(1-u)+b[1]*u)*t+o[1]*(1-t)-h*t*29,(a[2]*(1-u)+b[2]*u)*t+o[2]*(1-t)+t*h*8]
         };
         patch(p,j===1?dark:wine,10,8,f);
         ribbon(rim,u=>f(u,1),0,1,2.31,12)
       }
       for(const pt of spars.slice(1))cone(p,rim,spars[0],pt,6.2,.3,7);
       leaf(p,dark,origin,spars[2],19,normal,6);
       rod(fillet,[[s*13,211,152],[s*54,236,132],[s*94,248,93],[s*118,292,31]],4.19)
      }
    }
    jewelAt(229,elf?14:11,elf?24:33,3);
    for(const s of [-1,1])rod(gold,[[0,201,148],[s*21,232,145],[s*18,258,136],[s*4,282,124]],2.33);
    if(vamp)leaf(p,rim,[0,301,96],[0,414,-95],14,[0,0,1],8)
  }else if(dwarf||orc){
    for(const s of [-1,1]){
      const pts=(dwarf?[[119,237,5],[169,279,-18],[202,263,37],[205,201,66],[196,171,37],[187,182,-2],[179,198,-8]]:
       [[114,244,-7],[162,247,-27],[213,284,-62],[237,328,-115],[243,367,-151]]).map(([x,y,z])=>[s*x,y,z]);
      const arc=new T.CatmullRomCurve3(pts.map(v=>new V(...v))),radius=t=>(dwarf?49:42)*pow(1-t,.722)+.715;
      curve(p,dwarf?bronze:bone,pts,radius,32,12);
      for(const t of (dwarf?[.051,.167,.264,.382,.51,.637,.76]:[.11,.16,.29,.47,.63])){
       const r=radius(t),o=arc.getPointAt(t),n=arc.getTangentAt(t);
       const ring=new T.TorusGeometry(r+1.1,t<.245?4.25:2.02,6,26);
       ring.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,0,1),n)));ring.translate(...o.toArray());
       mesh(ring,dwarf?gold:t<.3?dark:bronze,p)
      }
      if(dwarf)for(let j=0;j<3;j++){
       const a=j*.209+.196;
       const p1=shape(s*a,.156,9),p2=shape(s*(a+.138),.292,7),p3=shape(s*(a+.218),.279,9);
       rod(gold,[p1,p2,p3],3.5,8)
      }
    }
    if(orc){
      for(let i=0;i<7;i++){
        const a=i*.296-.78,side=i%2?1:-1;
        const b=[0,199+138*cos(a),-11-131*sin(a)];
        const tip=[side*11,b[1]+(114-i*8)*cos(a+.25),b[2]-62-19*sin(a)];
        leaf(p,dark,b,tip,27,[1,0,0],13);
        for(const s of [-1,1])cone(p,rim,[s*15,b[1],b[2]],tip,6,.15,5)
      }
      jewelAt(235,13,19,1)
    }else{
      const h=new T.CylinderGeometry(43,54,26,8);h.translate(0,333,-12);mesh(h,dark,p);
      loops(p,gold,[0,344,-12],42,5,[PI/2,0,0]);
      jewelAt(246,24,25,1)
    }
  }else if(gob||half){
    // Brims are blocked to the ear line instead of cutting through the helix.
    const brim=(a,t,d=0)=>{
      const s=sin(a),f=cos(a),r=(gob?34:46)+15*pow(abs(f),3);
      return [s*(rx+r*t),brow+6+9*abs(s)-(half?23:14)*t+26*t*t*abs(s)+d,cz+f*(rz+3+t*r)-pow(max(0,-f),2)*35]
    };
    if(!attachment){
      circ(brim,gob?bronze:steel);edge(brim,.997,4.2,fillet);edge(brim,.805,1.7,gob?rim:gold)
    }
    const belt=(a,t)=>shape(a,.113+t*.109,6);
    circ(belt,gob?dark:wine);for(const t of [.05,.952])edge(belt,t,2.18,fillet);
    if(gob){
      for(const s of [-1,1]){
       const eye=node(p);eye.position.set(s*49,attachment?282:266,attachment?110:116);eye.rotation.set(-.338,s*.4,.075*s,'YXZ');
       const glass=paint(0x107775,.135,.45,0x0f514e,.33);
       ball(eye,dark,[0,0,0],[49,45,24],18);
       for(const [z,r,t,c] of [[12,39,7,bronze],[19,34,5,gold],[22,29,2.13,rim]])loops(eye,c,[0,0,z],r,t);
       ball(eye,glass,[0,0,20],[29,29,10],19);
       for(let i=0;i<9;i++)ball(eye,gold,[40*cos(i*tau/9),40*sin(i*tau/9),18],[2.8,2.8,2.8],7);
       path(eye,gem,u=>[21*cos(u*1.332+.83),21*sin(u*1.332+.83),27.4],1.6,14);merge(eye)
      }
      cone(p,bronze,[0,332,-11],[0,385,-8],30,7,10);ball(p,fillet,[0,382,-8],[12,12,12],10)
    }else{
      const f=(t,w)=>[106+69*t+17*sin(PI*t)+w,237+136*t+18*sin(PI*t)-.5*w,78-183*t+w*.4];
      for(let i=0;i<28;i++){
       const t=i/30;
       for(const s of [-1,1])leaf(p,i%5?wine:gold,f(t,0),f(t+.093,s*24*pow(sin(PI*t),.62)),6,[.562,0,.826],2.25)
      }
      ribbon(fillet,t=>f(t,0),0,1.058,2.1);
      ball(p,gold,f(0,0),[15,14,12],11);ball(p,gem,f(0,8),[10,9,9],12);jewelAt(228,8,11)
    }
  }else if(giant){
    for(let j=-3;j<=3;j++){
     const a=j*.448,y=418-21*abs(j),f=shape(a,.15,3),l=shape(a-.223,.239,7),r=shape(a+.223,.239,7);
     const tip=[sin(a)*(159+abs(j)*8),y,cos(a)*81-21];
     const spike=(u,v)=>f.map((d,k)=>(1-v)*((u<.5?l:r)[k]*abs(2*u-1)+d*(1-abs(2*u-1)))+tip[k]*v);
     patch(p,steel,2,4,spike);
     for(const pt of [l,r])cone(p,rim,pt,tip,4,.74);
     leaf(p,gem,f,tip,10.6,[sin(a),0,cos(a)],7)
    }
    jewelAt(243,19,30,2)
  }else if(wolf){
    for(const s of [-1,1]){
      const ear=[s*135,405,-117];
      const root=[s*77,255,62];
      leaf(p,dark,root,ear,62,[s*.76,.16,.63],36);
      leaf(p,rim,[s*96,268,81],ear,43,[s*.72,.04,.69],14);
      leaf(p,ink,[s*112,279,84],[s*137,385,-83],28,[s*.68,.04,.72],12);
      for(let i=0;i<3;i++){
       const a=.55+i*.179;
       leaf(p,rim,shape(s*a,.078,8),[s*(76+i*24),305+12*i,98-i*24],10,[s*.41,.15,.9],4.2)
      }
    }
    jewelAt(222,11,17,4)
  }
  merge(p);return p
 }
 function node(p){const a=new T.Group();p.add(a);return a}


 // The original low-detail roster uses a different skull and lower ear line.
 // Keep these preview overlays optional and in the same scale as its geometry.
 function old(m,id){
   const p=node(m.c.segs.head);p.name=names[id];p.scale.setScalar(.001);
   const pat=pattern[id];
   const {dark,steel,rim,bronze,gold,ink,wine,gem}=colors(id,'steel',pat?.[11]??0x39a698);
   const frog=id==='frog',beast=id==='wolf-form',gob=id==='goblin',orc=id==='orc',rep=id==='reptilian';
   const [x,z,baseY,top,offset]=({
    frog:[152,152,211,281,-39],reptilian:[98,120,209,327,-22],
    'wolf-form':[121,145,208,322,4],goblin:[126,122,218,320,-1],
    giant:[119,131,233,350,0],troglodyte:[128,150,215,347,6],
    halfling:[141,142,222,337,-5],dwarf:[124,144,220,335,0],
    undead:[112,124,216,357,-2],orc:[124,137,234,333,1]
   })[id]||[121,141,222,id==='vampire'||id==='elf'?363:341,-6];
   const tint=orc||id==='dwarf'?bronze:steel;
   const cut=(a,u,d=0)=>{
    const f=cos(a),s=sin(a),back=max(0,-f),v=sin(PI*u/2),r=cos(PI*u/2);
    const y=baseY-(frog?77:81)*back-(beast?28:31)*s*s+(frog?34*max(0,f):0);
    return [s*(x+d)*r,y+(top-y)*v+d*v,offset+f*(z+d+19*back)*r]
   };
   for(const mat of [tint,dark,rim])mat.side=T.DoubleSide;
   patch(p,tint,24,10,(u,t)=>cut(u*tau,t),true);
   patch(p,dark,26,4,(u,t)=>cut(u*tau,t*.12,4),true);
   for(const t of [.008,.119])path(p,gold,u=>cut(tau*u,t,6),2.8,32);
   for(let j=0;j<8;j++){
    const a=tau*j/8;
    path(p,j%2?dark:rim,u=>cut(a,.126+.866*u,2),2.72,12);
    ball(p,gold,cut(a,.062,6),[4,4,4],6)
   }
   for(const s of [-1,1]){
    if(!frog){
      const plate=(u,t,d=0)=>{
        const a=s*(1.036+(u-.5)*(gob?.25:.47)-.106*t);
        const pt=cut(a,.024,d+4);pt[1]=pt[1]*(1-t)+(90+u*23)*t;
        pt[2]+=12*t;return pt
      };
      patch(p,tint,7,4,plate);path(p,gold,t=>plate(0,t,1),3,9)
    }
    if(id==='dwarf'||orc){
     const a=orc?[[96,274,1],[141,276,20],[181,303,-11],[211,374,-54]]:[[108,240,-6],[152,283,21],[184,227,53],[163,176,84],[145,188,87]];
     curve(p,orc?rim:gold,a.map(([x,y,z])=>[x*s,y,z]),t=>1+31*(1-t),16,7)
    }else if(gob){
     const eye=node(p);eye.position.set(s*46,257,110);eye.rotation.y=s*.356;
     ball(eye,gem,[0,0,0],[37,35,14],12);loops(eye,gold,[0,0,0],37,6);merge(eye)
    }else if(frog){
      loops(p,gold,[s*91,207,74],47,4,[0,.21*s,0],1.045);
      ball(p,steel,[s*134,173,11],[24,44,35],12)
    }else if(beast||id==='werewolf'||id==='elf'||id==='vampire'){
      const high=beast?387:id==='elf'?358:id==='vampire'?405:366;
      for(let i=0;i<(id==='elf'?3:1);i++){
       leaf(p,id==='vampire'?wine:dark,[s*87,213,79],[s*((id==='elf'?165:137)+24*i),high-i*23,-93],beast?49:32,[s*.72,0,.72],19)
      }
    }else if(id==='halfling'&&s===1)leaf(p,wine,[112,225,69],[187,376,-85],22,[.6,0,.8],7)
   }
   if(id==='centaur'||rep||id==='human')for(let j=0;j<13;j++){
    const a=j*.167-.62,len=id==='centaur'?80:rep?47:14;
    cone(p,id==='centaur'?wine:rim,[0,baseY+cos(a)*(top-baseY-11),-sin(a)*z],[0,baseY+cos(a)*(top-baseY+len),-sin(a)*(z+len)],14,7,7)
   }
   if(id==='giant'||id==='troglodyte'||id==='undead'||frog){
     for(let j=-2;j<=2;j++){
       const a=j*.39;
       cone(p,id==='troglodyte'?gem:rim,cut(a,.245),[136*sin(a),top+45-16*abs(j),38*cos(a)],21,.2,5)
     }
   }
   star(p,gold,[0,baseY+(frog?45:13),z+offset+6],17,.672,3,6);
   merge(p);return p
 }
 return {fit,name}
})();
