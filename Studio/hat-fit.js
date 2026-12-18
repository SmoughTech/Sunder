'use strict';
// A headpiece is blocked on the wearer's brow, with the motif supplied by
// the item. Dimensions are local millimetres, independent of the rig's scale.
window.HatFit=(()=>{
 const T=THREE,{sin,cos,PI,max,min,abs,pow,exp}=Math,tau=PI*2;
 const {patch,paint,mesh,star,ball,loops,merge,curve}=Celestial,{leaf,path,cone}=HDKit;
 const mix=(x,y,t)=>x+(y-x)*t,sat=a=>max(0,min(1,a)),bell=(v,r)=>exp(-((v/r)**2));
 const ease=t=>sat(t)**2*(3-2*sat(t));
 // Half-width, front, back, longitudinal centre, crown height, nominal
 // temple line and bottom of the cheek. Game heads have smaller silhouettes.
 const compact={
   frog:[153,154,160,-39,292,248,120],reptilian:[99,120,131,-22,328,209,111],
   'wolf-form':[122,145,153,4,323,208,98],goblin:[127,124,135,-1,323,218,108],
   giant:[120,132,145,0,351,233,97],troglodyte:[129,151,161,6,348,215,95],
   halfling:[142,143,156,-5,338,222,90],dwarf:[125,145,157,0,339,220,105],
   undead:[113,125,137,-2,358,216,84],orc:[126,139,149,1,335,234,123]
 };
 const species={
  frog:[220,183,158,-7,301,245,121],reptilian:[159,181,165,-11,309,241,117],
  'wolf-form':[170,192,161,-6,327,238,68],troglodyte:[168,180,171,-14,338,237,66],
  undead:[137,152,152,-8,361,236,38],djinn:[139,147,154,-1,349,218,72],
  'rat-king':[352,326,326,52,517,370,103],gorgon:[157,164,155,1,152,44,-95]
 };
 function block(id,game,profile,kind,donor){
  const frog=id==='frog',wolf=id==='wolf-form',rat=id==='rat-king',djinn=id==='djinn',snake=id==='gorgon',rep=id==='reptilian',trog=id==='troglodyte';
  const [x,f,b,z,skull,y,low]=game?compact[id]||[122,142,157,-6,id==='vampire'||id==='elf'?364:342,222,90]:
     species[id]||[profile[0],profile[1],profile[1]+profile[7]*.68,profile[2],profile[4],profile[3],profile[9]];
  const ear=profile?.[6]||id==='elf'||id==='orc'||id==='goblin'||id==='vampire';
  const level=snake?54:frog?y-8:y;
  // On a low, wide skull make room for the donor hardware inside a raised
  // dome. Its mounting remains flush against the top and the face is free.
  const size=rat?2.13:snake?.87:game?.93:min(1.26,x/126);
  const minHeight=['helm_kettle','straw_hat','tricorne','hat_wizard','crown'].includes(kind)?y+83*size:skull;
  const top=donor&&!snake?max(skull,level+(donor[4]-donor[3])*.693*size):max(minHeight,skull);
  function rim(a){
   const c=cos(a),v=Math.acos(min(1,max(-1,c))),q=max(0,c);
   if(game)return y-79*max(0,-c)-(frog?62:31)*(1-c*c)+(frog?19*q:0)+(ear?26*bell(v-1.571,.23):0);
   if(frog)return 111+53*q+91*bell(v-.51,.391)+14*bell(v-.856,.27);
   if(rep)return 92+99*q+64*bell(v-.774,.445)+38*bell(v-1.2,.46);
   if(trog)return 107+113*q+25*bell(v-.698,.419)+32*bell(v-1.52,.317);
   if(wolf)return 125+65*q+52*bell(v-.72,.39)+44*bell(v-1.145,.295);
   if(id==='undead')return 94+103*q+49*bell(v-.711,.435)+32*bell(v-1.19,.336);
   if(snake)return 23+21*bell(v-.584,.392)-36*ease((v-.785)/.555);
   if(djinn)return 193+23*bell(v-.643,.52)-121*ease((v-1.13)/1.28)+82*bell(v-1.881,.39);
   return y-(id==='dwarf'?2:18)*(1-c*c)-53*max(0,-c)+(ear?30:5)*bell(c+.065,.266)+8*q**6-17*q**23
  }
  const great=kind==='helm_iron',hood=kind==='rags'||kind==='hood';
  function dome(a,u,d=0){
   const c=cos(a),s=sin(a),v=Math.acos(min(1,max(-1,c)));
   if(rat){
    const h=mix(.099+.367*bell(v-.66,.467)+.176*max(c,0)-.456*ease((v-.827)/.549)+1.56*bell(v-1.746,.314),PI*.5,u);
    const r=cos(h)*(1+.015*cos(8*a)*sin(u*PI));
    return [s*(352+d)*r,199+(318+d+(top-517)*u)*sin(h),(c*(326+d)-33*max(0,c)**6*(1-u)**2)*r+52]
   }
   // The Gorgon's shell is open at the crown. It rises between the forward
   // pair and runs below the snake roots at the temples and the nape.
   if(snake){
     const cap=123+36*bell(v,.262)-78*ease((v-.44)/.75)-73*ease((v-1.23)/.44);
     const line=rim(a)-97*ease((v-1.33)/.55),q=mix(line,cap,u);
     return [s*(x+d-.00196*q*q),q,z+c*(f+d-.0019*q*q+7*bell(v,.36))]
   }
   const w=PI*.5*(djinn?u*.48:u),h=sin(w),r=pow(max(0,cos(w)),great?.45:.994);
   const pad=(hood?10+5*cos(8*a)*sin(w*2):great?10:0)+d;
   const center=z-(djinn?41:hood?29:0)*h*h;
   const H=great?top+14:top;
   return [(x+pad)*s*r,mix(rim(a),H,h)+pad*h,center+((c>0?f:b)+pad)*c*r]
  }
  return {x,f,b,z,top,y,low,dome,level,ear,frog,rat,snake,djinn,wolf,rep,trog,game}
 }
 const textile=(name,color,brushed,rough=.823)=>{
  const mat=paint(color,rough,.01);mat.side=T.DoubleSide;mat.map=brushed();mat.name=name;
  return mat
 };
 function fit(m,id,item,{pattern,colors,brushed,crest}){
  const head=m.c.segs.head,game=!Wardrobe.hd(m.id),kind=item.kind,owner=item.owner;
  const b=block(id,game,pattern[id],kind,pattern[owner]),{x,f,b:back,z,y,low,top,dome,rat,snake,djinn,frog,wolf,rep,trog}=b;
  // Covered hair is tucked only on this instance. The live snake rig and
  // the Djinn's animated flame are left intact.
  if(!game){
   for(const name of ['Gutter crown','Hollow circlet','Amethyst fillet']){
    const part=head.getObjectByName(name);if(part)part.visible=false
   }
   if(wolf)WildHelms.tuckWolfHair(head);
   if(djinn)for(const c of head.children)if(c.isGroup&&c.position.z<-.135&&c.position.y>.24)c.visible=false
  }
  const p=new T.Group();p.name=item.name;p.scale.setScalar(.001);head.add(p);
  const sig=kind==='signature',guard=kind==='guard',great=kind==='helm_iron',chitin=kind==='chitin_helm',kettle=kind==='helm_kettle';
  const steelHat=sig||guard||great||chitin||kettle;
  const k=colors(sig?owner:'human',sig?owner:'steel',pattern[owner]?.[11]??item.accent??0x4bbeca);
  const {steel,dark,rim,bronze,gold,ink,leather,wine,gem,bone}=k;
  const scale=rat?2.13:snake?.87:game?.93:min(1.26,x/126),S=scale;
  if(!sig||!pattern[owner]){
   steel.color.setHex(item.color??0x8998b4);dark.color.copy(steel.color).multiplyScalar(.37);
   gold.color.setHex(item.trim??0xe8c375);
   if(item.metal==='star'){
    gem.color.setHex(0x84faff);gem.emissive.setHex(0x0bd8ff);gem.emissiveIntensity=.65;
    rim.color.setHex(0xd8f8ff);dark.color.setHex(0x182e56)
   }
   if(chitin){steel.color.setHex(0x2b4652);dark.color.setHex(0x251d39);gold.color.setHex(0x91d5b2)}
  }
  const line=(mat,fn,r=2,n=27)=>path(p,mat,fn,r*S,n,6);
  const pin=(mat,pt,r)=>ball(p,mat,pt,[r*S,r*S,r*S],8);
  const collar=(mat,fn,n=64,H=5)=>patch(p,mat,n,H,(u,t)=>fn(u*tau,t),true);
  const edge=(mat,fn,r=2,n=76)=>line(mat,t=>fn(t*tau),r,n);
  const band=(mat,h0,h1,d)=>collar(mat,(a,t)=>dome(a,mix(h0,h1,t),S*(d+2*sin(t*PI))),90);
  const crestPlate=(x,y,z,r,mark)=>{
   ball(p,dark,[x,y,z-4*S],[r*1.018,r*1.018,10*S],17);
   loops(p,gold,[x,y,z+2*S],r*.926,r*.076);
   if(mark)star(p,gold,[x,y,z+4*S],r*1.19,.471,3*S,8);
   ball(p,gem,[x,y,z+9*S],[r*.314,r*.314,r*.204],13)
  };
  function surface(tone,off=0){
   const cap=collar(tone,(a,t)=>dome(a,t,off*S),96,22);
   // Ear vents and the mineral or scale crest keep their own silhouettes.
   if(!game&&(wolf||trog||rep)){
    const g=cap.geometry,v=g.attributes.position,I=g.index.array,kept=[];
    for(let i=0;i<I.length;i+=3){
     const j=I[i],x=abs(v.getX(j)),y=v.getY(j),z=v.getZ(j);
     const vent=wolf?x>61&&y>249&&z>-79&&z<27:
       x<(rep?20:24)&&y>(trog?262:254)&&z>(trog?-148:-143)&&z<(rep?99:75);
     if(!vent)kept.push(I[i],I[i+1],I[i+2])
    }
    g.setIndex(kept)
   }
   if(djinn||snake)edge(tone,a=>dome(a,1,off*S),4)
  }
  function cheek(s,mat,edging,soft=false){
   if(frog)return;
   const mid=rat?1.18:rep?1.364:game&&wolf?1.31:b.ear?1.067:1.175;
   const width=rat?.39:rep?.38:snake?.361:b.ear?.425:id==='dwarf'?.688:.55;
   const panel=(u,t,d=0)=>{
    const a=s*(mid+(u-.5)*width*(1-.28*t)-.098*t);
    const root=dome(a,.026,2*S);
    const relief=(4+6*sin(u*PI)+d)*S;
    return [mix(root[0],(x-5*S)*sin(a),t)+relief*sin(a),
      mix(root[1],low+S*(23*abs(2*u-1)+5*u),t),
      mix(root[2],z+(f+21*S)*cos(a),t)+relief*cos(a)]
   };
   patch(p,mat,11,15,panel,false,s<0);
   for(const u of [0,1])line(edging,t=>panel(u,t,.4),2.51,18);
   line(edging,u=>panel(u,.989,1),2.7,14);
   if(soft)return;
   for(const [r,off,tone] of [[15,1,dark],[12,5,gold],[8,8,ink],[5,10,gold]])pin(tone,panel(.5,.163,off),r);
   for(let i=0;i<3;i++)line(ink,t=>panel(.21+.58*t,.561+i*.102-.084*t,1),2.47,7)
  }
  function visor(){
   // Raised central peak, a deep return under each orbit, then the
   // sound-port caps over the exposed tympana.
   for(const s of [-1,1]){
    const lip=(u,t,d=0)=>dome(s*(.031+1.048*u),.008+t*.109,S*((11+21*sin(PI*u)**2)*(1-t)+4*t+d));
    patch(p,steel,32,6,lip,false,s<0);
    for(const t of [0,.59])line(t===0?gold:dark,u=>lip(u,t,.472),t===0?2.73:1.6);
    const pt=dome(s*1.57,.093,2*S);
    for(const [d,rad,tone] of [[0,26,dark],[7,22,gold],[11,17,steel],[18,8,gem]]){
     ball(p,tone,[s*(x+d*S),pt[1],z],[7*S,rad*S,rad*S],15)
    }
   }
  }
  if(steelHat){
   surface(steel);band(dark,.004,.154,4.5);
   edge(gold,a=>dome(a,.017,6*S),3.3,100);
   edge(rim,a=>dome(a,.146,5*S),2.02,96);
   collar(leather,(a,t)=>{const v=dome(a,.008,(6-29*t)*S);v[1]+=8*S*t;return v},92,3);
   for(let i=0;i<24;i++)pin(gold,dome((i+.5)*tau/24,.073,7*S),2.62);
   for(let i=0;i<8;i++){
    if((wolf&&i%4===2||trog&&i%4===0||rep&&i%4===0)&&!game)continue;
    const flute=(u,t,d=0)=>dome(PI*i*.25+.079*(2*u-1),.145+.819*t,S*(2+4*sin(u*PI)+d));
    patch(p,dark,6,16,flute);
    line(i%2?rim:gold,t=>flute(.5,t,.5),1.882,18)
   }
   if(!kettle)for(const s of [-1,1])cheek(s,steel,rim);
   if(frog||rep)visor()
  }

  // The Starmetal Guard's pierced star is a useful common reference when
  // judging brow height. On a frog the star bridges the inner eye corners.
  function starGuard(){
    const center=dome(0,frog&&!game?.425:.238,15*S);
    const radius=game&&frog?18:snake?26:frog?26:30;
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
       const fin=(u,t,d=0)=>{
        const a=.09+t*(.83+.11*i),q=(u-.5)*.33*sin(PI*t)**.68;
        const pt=dome(a*s,.149+.077*i+t*(.161+.058*i)+q*.45,7*S);
        pt[0]+=s*S*(35+13*i)*t*t;pt[1]+=S*(24+22*i)*t*t;
        pt[2]+=S*(2+8*sin(PI*u)+d+17*t*t);return pt
       };
       patch(p,i===1?dark:steel,9,20,fin,false,s<0);
       for(const u of [0,.5,1])line(u===.5?rim:gold,t=>fin(u,t,1),u===.5?1.311:1.967,19)
      }
      if(!frog)line(gold,t=>dome(s*t*1.046,.12+.137*t*t,8*S),2.8)
    }
    if(!snake&&!trog&&!rep){
      const crest=(u,v,d=0)=>{
        const pt=dome(.098*(u*2-1),.18+.819*v,(8+d)*S);
        pt[1]+=S*(18+15*sin(PI*v))*sin(PI*u)*v;return pt
      };
      patch(p,dark,10,24,crest);
      for(const u of [.041,.5,.959])line(u===.5?gold:rim,t=>crest(u,t,1),1.83)
    }
    if(!frog&&!rep&&!trog&&!wolf&&!rat){
      const pt=dome(0,.032,7*S);
      const nose=(u,t,d=0)=>[(2*u-1)*(11-4*sin(PI*t))*S,pt[1]+(16-83*t)*S,pt[2]+(9+28*t-8*abs(u*2-1)+d)*S];
      patch(p,dark,10,8,nose);
      for(const u of [.014,.5,.986])line(u===.5?gold:rim,t=>nose(u,t,1),1.92,12)
    }
    crestPlate(...center,radius*S,true)
  }
  function greatHelm(){
    // Perforated bevor under the eye-line. A broad snout needs a split
    // guard along the cheeks instead of a human faceplate.
    const split=rat||wolf||rep||frog||trog||id==='goblin'||id==='orc'||id==='dwarf';
    for(const s of [-1,1]){
     const chin=(u,t,d=0)=>{
       const a=s*(split?.809+.707*u:1.436*u);
       const lo=frog?99:rat?97:max(-99,low-41);
       const hi=frog?130:rat?217:y-(snake?65:86)*S+32*u*u*S;
       const R=d+19*S;
       return [(x+R)*sin(a),mix(lo+27*S*u*u,hi,t),
        z+(f+R+S*(split?16:41))*cos(a)-16*S*(1-t)]
     };
     patch(p,steel,23,12,chin,false,s<0);
     for(const t of [.004,.936])line(gold,u=>chin(u,t,1),2.67,22);
     line(rim,t=>chin(.008,t,1),3.1,11);
     for(let j=1;j<7;j++)line(ink,t=>chin(j/8,.224+.492*t,1.21*S),split?2.41:3.41,9)
    }
    const pt=dome(0,.256,13*S);
    for(const s of [-1,1]){
      const bar=(u,t)=>dome(s*.127*u,.008+.906*t,10*S);
      patch(p,gold,7,20,bar);
      line(dark,t=>bar(.95,t),1.78)
    }
    crestPlate(...pt,S*18,false)
  }
  function brim(tone,trim,radius,shape=''){
    const tricorne=shape==='tricorne',signature=shape==='signature';
    const h=snake?61:rat?(signature?414:424):y+(frog||rep?signature?23:38:signature?15:28)*S;
    // Locate the crown intersection by height rather than a fixed latitude.
    // The temple and occipital arcs have very different depths on the same
    // skull. The visor stays flat across the raised amphibian eye sockets.
    const seam=a=>{
      let lo=0,hi=1;
      for(let i=0;i<9;i++){
        const t=(lo+hi)*.5;
        if(dome(a,t)[1]<h)lo=t;else hi=t
      }
      return dome(a,(lo+hi)*.5,1.5*S)
    };
    const edgeAt=(a,t,d=0)=>{
      const base=seam(a),c=cos(a),s=sin(a),wave=pow(.5+.5*cos(3*a),.74);
      const rise=tricorne?99*wave:shape==='straw_hat'?-16:kettle?-21:signature?6*s*s-5*c*c:9*cos(a*3);
      const offset=(radius-(tricorne?63*wave:0))*S;
      base[0]=mix(base[0],s*(x+offset),t);
      base[2]=mix(base[2],z+c*((c>0?f:back)+offset),t);
      base[1]=mix(base[1],h+S*(rise+d-3*cos(a*2)),tricorne?t*t:t);
      return base
    };
    const panel=collar(tone,edgeAt,96,16);
    if(rat){
      const g=panel.geometry,I=g.index.array,v=g.attributes.position,keep=[];
      for(let i=0;i<I.length;i+=3){
       const j=I[i],x=v.getX(j),z=v.getZ(j);
       if(abs(x)>221&&z>-139&&z<100)continue;
       keep.push(I[i],I[i+1],I[i+2])
      }
      g.setIndex(keep)
    }edge(trim,a=>edgeAt(a,.998),3.07,96);
    if(tricorne||kettle)edge(trim,a=>edgeAt(a,.911,2.5),1.852);
    if(shape==='straw_hat'){
     for(let i=1;i<11;i++)edge(i%3?tone:trim,a=>edgeAt(a,.095*i,1),1.64,68);
     for(let i=0;i<96;i++){
      const a=i*tau/96;
      line(tone,u=>edgeAt(a+.007*u,.969+(.086+.039*sin(i*37))*u),1.61,3)
     }
    }
  }
  function coronet(small){
    const origin=small&&!snake?dome(0,.98):[0,rat?431:y+(frog?46:39)*S,z];
    const [,cy,cz]=origin,dx=small?.466:.942,R=dx*x;
    const ring=(a,h,d=0)=>{
      if(snake)return dome(a,.42+.33*h,7+d);
      return [(R+S*(d+5*h))*sin(a),cy+(h*47-22)*S,cz+(dx*f+S*(d+5*h))*cos(a)]
    };
    collar(wine,(a,t)=>ring(a,.47*t,2));for(const h of [0,.45])edge(gold,a=>ring(a,h,4),3.31);
    for(let i=0;i<10;i++){
      const point=(u,t,d=0)=>{
        const a=(i+(u-.5)*(.97-.904*t))*tau/10;
        return ring(a,.2+t*(i%2?.88:1.36),d+6+4*sin(PI*u))
      };
      patch(p,gold,9,9,point);pin(gold,point(.5,.999),4.53);pin(gem,point(.5,.313,1.3),5.93)
    }
  }
  function clothHat(){
    const rag=kind==='rags',hood=rag||kind==='hood',wizard=kind==='hat_wizard',tricorne=kind==='tricorne',straw=kind==='straw_hat',tie=kind==='bandana',cap=kind==='cap_leather';
    const fabric=textile('Woven cloth',tricorne?0x2d2631:kind==='crown'?0x762039:item.color,brushed),flax=textile('Stitching',rag?0xd9c199:item.trim,brushed);
    const piping=hood||cap||tie?flax:gold;
    surface(fabric);
    band(cap||wizard||tricorne||straw?leather:fabric,.007,tie?.38:.21,3);
    for(let i=0;i<(tie?4:2);i++)edge(tie?fabric:piping,a=>dome(a,.026+.158*i,5*S),tie?5.8:2.6,90);
    if(cap||hood){
      for(const s of [-1,1])cheek(s,fabric,flax,true);
      for(let j=0;j<6;j++)line(cap?leather:flax,t=>dome(j*PI/3,.072+.916*t,2*S),cap?3.9:2.112);
      for(let i=0;i<48;i++)line(flax,t=>dome((i+.613*t)*tau/48,.056+.051*t,6*S),1.55,3);
      if(!snake&&!rat&&!djinn){
       const nape=(u,t,d=0)=>{
        const a=PI+(u-.5)*(hood?3.407:2.812),c=cos(a),s=sin(a);
        const v=dome(a,.064,(7+d)*S);
        const drop=low-25*S-(hood?12*cos(a*6):0)-(rag?6*sin(a*27):0);
        const fold=t*S*(5+(hood?6*sin(9*a):0));
        return [v[0]+s*fold,mix(v[1],drop,t),v[2]+c*fold]
       };
       patch(p,fabric,80,13,nape);line(flax,t=>nape(t,.979,2),3,72)
      }
      if(hood){
       const patchAt=(u,t,d=0)=>dome(-.986+.608*u+.22*t,.278+.246*t+.071*u,(6+d)*S);
       patch(p,rag?leather:fabric,16,9,patchAt);
       for(const u of [.068,.932])for(let i=0;i<7;i++){
         line(flax,t=>patchAt(u,(i+.59*t)/7,1),1.767,4);
         line(flax,t=>patchAt((i+.59*t)/7,u,1),1.767,4)
       }
       if(!frog)for(const s of [-1,1]){
         const at=dome(s*1.03,.078,10*S);pin(leather,at,8.1);
         line(flax,t=>[at[0]+s*9*S*sin(PI*t),mix(at[1],low-51*S,t),at[2]+S*22*t],3.524)
       }
      }
      return
    }
    if(tie){
      const at=dome(-1.93,.124,8*S);pin(fabric,at,18);
      for(const s of [-1,1])patch(p,fabric,5,12,(u,t)=>[at[0]+S*(-13-12*sin(5*t+s))*(u+t),at[1]+(u*6-167*t)*S,at[2]+(42*u-43*t-s*14*t)*S]);
      return
    }
    if(kind==='crown'){coronet(false);return}
    brim(fabric,piping,straw?93:wizard?86:103,kind);
    if(tricorne){
     const pt=dome(.939,.438,11*S);pin(gold,pt,14.5);
     for(let i=0;i<3;i++){
       const end=[pt[0]+(64+28*i)*S,pt[1]+(145-24*i)*S,pt[2]-187*S];
       leaf(p,i%2?wine:rim,pt,end,22*S,[.41,.36,.873],6*S);cone(p,gold,pt,end,3.2*S,1.61*S)
     }
    }
    if(wizard){
     const wide=rat?.79:snake?.563:1,high=snake?.58:rat?.7:1;
     const spell=(a,t,d=0)=>{
      const r=(.87+.132*sin(3.9*t))*pow(1-t,.954)+.012;
      const crease=6*sin(13*a+6*t)*r;
      const offset=snake?107:0;
      return [((x+S*(d+crease))*wide*r)*sin(a)+S*108*t**4,
              y+S*(snake?44:47)+S*high*(321*t-68*t**5+5*r*cos(3*a)),
              z+offset+((f+S*(d+crease))*wide*r)*cos(a)-S*(128*t*t+73*t**6)]
     };
     collar(fabric,spell,68,24);
     for(const h of [.089,.124,.386,.804])edge(gold,a=>spell(a,h,2.6),1.818);
     pin(gold,spell(0,1),9);
     const tip=spell(0,1);
     for(let i=0;i<7;i++)pin(gold,[tip[0],tip[1]-i*5*S,tip[2]],2.17);
     star(p,gold,[tip[0],tip[1]-46*S,tip[2]],14*S,.513,3*S,5);
     const pt=dome(0,.197,12*S);crestPlate(...pt,20*S,true)
    }
  }

  function insignia(){
    if(pattern[owner]){
      // Remap the brow and crown independently. For shallow skulls the
      // remainder of a crest grows above the crown without disappearing
      // inside the mounting. Long ears stay outside the cheek apertures.
      const [rx,rz,cz,brow,h]=pattern[owner],mount=new T.Group();
      const level=b.level;
      const dy=snake?.581:(top-level)/(h-brow);
      const depth=snake?.32:f/rz;
      mount.scale.set(x/rx,dy,depth);
      mount.position.set(0,level-brow*dy,snake?119:z-cz*depth);
      if(owner==='goblin'||owner==='halfling')brim(owner==='goblin'?bronze:steel,gold,owner==='goblin'?33:45,'signature');
      p.add(mount);
      const map=(a,t,d=0)=>{
       const pt=dome(a,t,S*d),s=mount.scale,o=mount.position;
       return [(pt[0]-o.x)/s.x,(pt[1]-o.y)/s.y,(pt[2]-o.z)/s.z]
      };
      crest(mount,owner,k,map);
      // Anchor forged ridges and horn footings to the host skull, even
      // where its temples taper sooner than the original carrier's.
      if(owner==='human'||owner==='centaur'){
       const profile=(t,s)=>{
        const a=t<.5?0:PI,pt=dome(a,.142+.858*(1-abs(2*t-1)));
        return [S*s,pt[1]+3*S,pt[2]+cos(a)*S*3]
       };
       line(dark,t=>profile(t,0),9,36);
       for(const s of [-1,1])line(gold,t=>profile(t,8*s),2.5,31)
      }
      if(owner==='dwarf'||owner==='orc'){
       for(const s of [-1,1]){
        const c=dome(1.381*s,.208,0);
        ball(p,bronze,c,[31*S,37*S,39*S],13)
       }
      }
      if(owner==='dwarf'&&!djinn&&!snake)ball(p,dark,[0,top-11*S,z],[49*S,17*S,49*S],13);
      if(owner==='human'||owner==='werewolf'||owner==='giant'||owner==='elf'||owner==='vampire'){
       const pt=dome(0,.189,10*S);pin(gold,pt,15);pin(gem,[pt[0],pt[1],pt[2]+7*S],11.8)
      }
      return
    }
    const pt=dome(0,.253,14*S);
    if(owner==='arachnid'){
     for(const s of [-1,1])for(let j=0;j<4;j++){
      const at=dome(s*(.153+j*.252),.24+.158*(j%2),16*S),r=S*(j?12:17.5);
      ball(p,gold,at,[r*1.15,r*1.15,r*1.15],14);ball(p,ink,[at[0],at[1],at[2]+r*.322],[r,r,r],14);
      pin(rim,[at[0]-.31*r,at[1]+.425*r,at[2]+1.176*r],2.54)
     }
     for(const s of [-1,1]){
      const a=dome(s*1.024,.173,15*S);
      curve(p,bone,[a,[a[0]+s*7*S,a[1]-39*S,a[2]+19*S],[a[0]-s*34*S,a[1]-76*S,a[2]+27*S]],t=>(16*(1-t)+1)*S,19,8)
     }
     return
    }
    if(owner==='rat-king')coronet(true);
    if(owner==='frog'){
     const fin=(u,v,d=0)=>{
       const t=sin(PI*u),a=u<.5?0:PI,base=dome(a,.418+.581*(1-abs(2*u-1)),1*S);
       return [S*d*pow(t,.442)*(1-v*.98),base[1]+S*104*v*t,base[2]-49*v*t*S]
     };
     for(const s of [-1,1])patch(p,s>0?steel:dark,34,6,(u,v)=>fin(u,v,13*s));
     for(const v of [.8,1])line(gold,u=>fin(u,v),2.9,35)
    }
    if(owner==='gorgon'){
     for(const s of [-1,1]){
      const snakeAt=t=>dome(s*(1.43-1.266*t),.421+.13*cos(11*t),13*S);
      line(gold,snakeAt,6.7,38);
      const a=snakeAt(1);ball(p,steel,a,[14*S,22*S,10*S],11);pin(gem,[a[0],a[1],a[2]+7*S],6)
     }
    }
    if(owner==='reptilian'||owner==='troglodyte'){
      for(let i=-3;i<=3;i++){
       const at=dome(i*.369,.435,0),rep=owner==='reptilian';
       const tip=[at[0]*(1.31+.022*abs(i)),at[1]+S*(rep?103:118-16*abs(i)),at[2]-S*(rep?87:31)];
       cone(p,rep?wine:gem,at,tip,S*(rep?21:31),.64*S,rep?4:6);
       cone(p,gold,[at[0],at[1],at[2]+14*S],tip,3.24*S,1)
      }
    }
    if(owner==='wolf-form'){
      for(const s of [-1,1]){
       const at=dome(s*1.213,.345,2*S),tip=[at[0]+s*54*S,at[1]+111*S,at[2]-78*S];
       leaf(p,rim,at,tip,46*S,[s*.69,.04,.74],24*S);
       leaf(p,dark,[at[0],at[1],at[2]+18*S],tip,31*S,[s*.69,.04,.74],17*S)
      }
      line(gold,t=>dome(-.66+1.32*t,.434+.221*cos(t*tau),12*S),5.2,24)
    }
    if(owner==='djinn'||owner==='undead'){
     const grave=owner==='undead';
     if(grave)cone(p,gold,dome(0,.784),[0,top+58*S,z-27*S],S*32,.61,8);
     for(const s of [-1,1])for(let i=0;i<(grave?2:3);i++){
       const at=dome(s*(.75+.262*i),.083,6*S);
       const tip=[s*(x+S*(grave?39:61+28*i)),y+S*(grave?137-33*i:171-33*i),z-47*S-36*i*S];
       const normal=[s*.678,.03,.731];
       leaf(p,grave?rim:gold,at,tip,S*36,normal,S*15);
       leaf(p,i%2?steel:dark,[at[0],at[1],at[2]+9*S],tip,S*25,normal,S*14)
     }
    }
    crestPlate(...pt,23*S,false)
  }
  if(sig)insignia();
  else if(guard)starGuard();
  else if(great)greatHelm();
  else if(kettle)brim(steel,gold,64,'helm_kettle');
  else if(chitin){
   for(let i=0;i<5;i++){
    const t=.142+i*.165;
    const scale=(a,v,d=0)=>dome(a,t+v*.177+.033*cos(a*7),S*(3+7*(1-v)+d));
    collar(i%2?dark:steel,scale);
    edge(gold,a=>scale(a,0,1),1.77)
   }
   for(const s of [-1,1]){
    const at=dome(s*.69,.33,6*S);
    curve(p,bone,[at,[at[0]+s*36*S,at[1]+44*S,at[2]+44*S],[at[0]+s*28*S,at[1]+111*S,at[2]+39*S]],t=>S*(24*(1-t)+.6),18,9)
   }
  }else clothHat();
  merge(p);return p
 }
 return {fit}
})();

