'use strict';
// Plate profiles live in local millimetres, like the HD head sculpts.
// Each helm is built on the original skull bone. Eye sockets, pinnae,
// dorsal fans and the mineral crest have distinct openings.
window.WildHelms=(()=>{
 const T=THREE,{sin,cos,PI,abs,max,min,exp,sqrt,pow}=Math,tau=PI*2;
 const {patch,mesh,ball,paint,curve,merge,loops}=Celestial;
 const bell=(v,r)=>exp(-((v/r)**2)),sat=v=>min(1,max(0,v)),ease=v=>sat(v)**2*(3-2*sat(v));
 const sides=[-1,1], names={frog:'Marsh bell',reptilian:'Sunfin','wolf-form':'Moonfang',troglodyte:'Deepstone',undead:'Grave spire'};
 function brushed(col,r,m){
   const a=paint(col,r,m);
   a.side=T.DoubleSide;
   a.customProgramCacheKey=()=> 'wild.plate';
   a.onBeforeCompile=q=>{
    q.vertexShader='varying vec3 whP;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwhP=position;');
    q.fragmentShader='varying vec3 whP;\n'+q.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     float lid=.78*whP.y+.0007*whP.x*whP.x+.15*whP.z;
     float grain=sin(lid*4.2+.37*sin(whP.x*.1))*.39+sin(lid*6.31)*.24+sin(lid*1.6)*.37;
     float wear=.425*grain*clamp(1.12-fwidth(lid)*.58,0.,1.)+.57*sin(lid*.81+sin(whP.z*.19))*.32;
     diffuseColor.rgb*=1.+.125*wear;
     roughnessFactor=clamp(roughnessFactor+.076*wear,.13,.92);`)
   };
   return a
 }
 const metal=brushed(0x8397aa,.29,.77),deep=brushed(0x354964,.344,.724),iron=brushed(0x212c42,.38,.695);
 const silver=paint(0xd1e2ee,.26,.87),brass=paint(0xd59647,.342,.762),gold=paint(0xffda87,.258,.692);
 const strap=paint(0x48292a,.69,.07),burgundy=paint(0x8e1d32,.69,.11),teal=paint(0x3bd8c3,.21,.3,0x0d7777,.55);
 for(const a of [silver,brass,gold,strap,burgundy,teal])a.side=T.DoubleSide;
 // A patch can lose an entire band of triangles for a crest or ear vent.
 function vent(o,predicate){
   const g=o.geometry,p=g.attributes.position,J=g.index.array,kept=[];
   for(let i=0;i<J.length;i+=3){
    const a=J[i],b=J[i+1],c=J[i+2];
    if(!predicate((p.getX(a)+p.getX(b)+p.getX(c))/3,(p.getY(a)+p.getY(b)+p.getY(c))/3,(p.getZ(a)+p.getZ(b)+p.getZ(c))/3))kept.push(a,b,c)
   }
   g.setIndex(kept)
 }
 function tuckWolfHair(h){
    // Separate the ear and ruff cards. Hair covered by the steel is tucked
    // under it, while guard hairs on the exposed ear cups keep their length.
    const hair=h.getObjectByName('Guard hair');
    if(hair?.geometry.attributes.comb){
     const g=hair.geometry=hair.geometry.clone(),c=g.attributes.comb,v=g.attributes.position;
     const kept=[],index=g.index.array;
     let covered=false;
     for(let j=0;j<index.length;j+=6){
      const i=index[j];
      if(c.getW(i)===0){
        const x=abs((v.getX(i)+v.getX(i+1))*500),y=(v.getY(i)+v.getY(i+1))*500,z=(v.getZ(i)+v.getZ(i+1))*500;
        const ear=y>282&&x>83&&z>-86&&z<32;
        covered=!ear&&(z<95&&y>127||z<174&&y>156)
      }
      if(!covered)kept.push(...index.subarray(j,j+6))
     }
     g.setIndex(kept)
    }
 }
 function fit(m){
  const id=Wardrobe.base(m.id);if(!names[id])return;
  const h=m.c.segs.head;
  for(const name of ['Gutter crown','Hollow circlet']){
    const obj=h.getObjectByName(name);if(obj)obj.visible=false
  }
  // Membranous side fins lie flat inside the Sunfin's articulated ears.
  if(id==='reptilian')h.traverse(o=>{if(o.name==='Cheek fin')o.visible=false});
  const p=new T.Group();p.name=names[id];p.scale.setScalar(.001);h.add(p);
  const trim=(mat,fn,r=2,n=27,sides=5)=>curve(p,mat,Array.from({length:n+1},(_,i)=>fn(i/n)),r,n,sides);
  const line=(mat,pts,r=2,n=15)=>curve(p,mat,pts,r,n,6);
  const bead=(mat,c,r=3.5)=>ball(p,mat,c,[r,r,r],7);
  const stone=(mat,c,r,rot=[0,0,0])=>{
   const o=new T.OctahedronGeometry(1);o.scale(...r);o.rotateX(rot[0]);o.rotateY(rot[1]);o.rotateZ(rot[2]);o.translate(...c);return mesh(o,mat,p)
  };
  function boss(s,x,y,z,r,gem=brass,t=.29){
   const at=d=>[s*(x+cos(t)*d),y,z+sin(t)*d];
   for(const [which,d,rad,w] of [[iron,0,1.02,.28],[brass,.11,.91,.26],[deep,.24,.77,.2],[gem,.36,.36,.28]]){
    ball(p,which,at(r*d),[rad*r,rad*r,r*w],18,[0,s*(1.571-t),0])
   }
   loops(p,gold,at(r*.38),r*.715,r*.048,[0,s*(1.571-t),0]);
   for(let i=0;i<6;i++){
    const q=i*PI/3,pt=at(r*.413);
    bead(silver,[pt[0]+s*sin(t)*cos(q)*r*.519,pt[1]+sin(q)*r*.519,pt[2]-cos(t)*cos(q)*r*.519],r*.083)
   }
  }
  function cap({x,front,back,axis,top,rim,rise=()=>0,cut=null,tone=metal,band=deep,inner=brass,n=80,h=19}){
   const surface=(a,v,d=0)=>{
    const c=cos(a),s=sin(a),phi=PI*.5*v,r=cos(phi),q=sin(phi);
    const y=rim(Math.acos(max(-1,min(1,c))),c,s),b=rise(a,v,c,s)+d;
    return [(x+b)*s*r,y+(top-y)*q+b*q,axis+((c>0?front:back)+b)*c*r]
   };
   // Recessed lining seals the rim to the cranium and gives the edge
   // thickness when seen from below.
   patch(p,strap,n,5,(u,t)=>{
    const a=u*tau,d=surface(a,.004,4-43*t);
    d[1]+=t*(8+10*pow(1-max(0,cos(a)),2));return d
   },true);
   const shell=patch(p,tone,n,h,(u,v)=>surface(tau*u,v*.9997),true);
   if(cut)vent(shell,cut);
   // Raised lower roll, dark seam and gilded rivet line.
   const strip=(mat,a,b,off)=>{
    const o=patch(p,mat,n,4,(u,t)=>surface(u*tau,a+(b-a)*t,off+1.81*sin(PI*t)),true);
    if(cut)vent(o,cut)
   };
   strip(band,0,.129,3.6);
   strip(inner,.086,.11,6);
   for(const [v,d,col,r] of [[.003,3.5,silver,4.8],[.132,4,silver,2.15]]){
    trim(col,t=>surface(t*tau,v,d),r,n)
   }
   for(let j=0;j<26;j++){
     const pos=surface(tau*(j+.5)/26,.05,6);
     if(!cut||!cut(...pos))bead(gold,pos,2.78)
   }
   return surface
  }
  function flute(fn,a,w=.073,tone=deep,hi=.928){
    const f=(u,t,d=0)=>fn(a+(u-.5)*w*2,.138+(hi-.138)*t,d+2.2+3.25*sin(PI*u));
    const patchwork=patch(p,tone,7,16,f);
    for(const u of [0,1])trim(silver,t=>f(u,t),1.14,14);
    trim(brass,t=>f(.5,t,.6),1.69,14);
    bead(gold,f(.5,.076,1),3.14)
  }
  // A centre ridge with dished, bevelled fields to either side. Rows
  // list centre x, y, z, half-width, and the relief of each arris.
  function plate(rows,mat=deep,edging=silver,flourish=true,sign=1,turn=0){
    const body=(u,t,d=0)=>{
      const v=(rows.length-1)*t,i=min(rows.length-2,v|0),k=v-i;
      const [x,y,z,w,r]=rows[i].map((a,j)=>a+(rows[i+1][j]-a)*k);
      const side=u*2-1,rise=d+(1-abs(side))*r;
      return [sign*(x+side*w*cos(turn)+rise*sin(turn)),y,z-side*w*sin(turn)+rise*cos(turn)]
    };
    patch(p,mat,10,(rows.length-1)*3,body,false,sign<0);
    for(const u of [0,1])trim(edging,t=>body(u,t,.5),2.61,(rows.length-1)*3);
    for(const t of [0,1])trim(edging,u=>body(u,t,.5),1.92,8);
    if(flourish){
     trim(brass,t=>body(.5,t,.7),2.54,13);
     for(const u of [.146,.854])bead(gold,body(u,.64,1.5),3.16)
    }
    return body
  }
  function herald(dome,width,h,stoneMat,base=deep,depth=15){
    const face=(u,t,d=0)=>{
      const x=u*2-1,w=width*(.09+.91*sin(t*PI)**.84),v=h*t-.032;
      return dome(w*x,v,depth+2+8*(1-abs(x))+d)
    };
    patch(p,base,12,18,face);
    for(const s of [0,1]){
      trim(gold,t=>face(s,t),2.42,19);
      patch(p,iron,4,19,(u,t)=>face(s,t,-u*(depth+4)))
    }
    trim(brass,t=>face(.5,t),2.7,16);
    stone(stoneMat,face(.5,.45,2),[12,18,9],[h*.59,0,0]);
    for(const s of sides)trim(silver,t=>face(.5+s*.251*sin(t*PI),.287+t*.335,4),1.6,9)
  }
  function frog(){
    // The front rim follows two high orbital domes. It falls between
    // the eyes to a low bridge, leaving the mouth entirely uncovered.
    const dome=cap({x:215,front:178,back:152,axis:-7,top:296,n:128,
     rim:(a,c)=>111+53*max(0,c)+91*bell(a-.51,.391)+14*bell(a-.856,.27),
     rise:(a,v,c,s)=>5+7*sin(PI*v)*cos(a*6+.2*v)*(.7-.2*c)});
    for(const s of sides){
     flute(dome,s*.951,.091,deep,.79);flute(dome,s*1.71,.09);flute(dome,s*2.58,.131);
     const visor=(u,v,d=0)=>{
       const a=.048+u*1.021;
       return dome(s*a,.006+v*.097,(11+24*sin(PI*u)**2)*(1-v)+3*v+d)
     };
     patch(p,metal,28,7,visor,false,s<0);
     trim(gold,t=>visor(t,0),3.6,26);
     trim(iron,t=>visor(t,.52,.42),2,28);
     // Tympanum guards with six sound ports.
     boss(s,216,142,-10,34,teal,-.08);
     const leaf=(u,v,d=0)=>dome(s*(.109+.641*v+.187*(u-.5)*sin(v*PI)),.145+.391*v+.197*sin(v*PI),3+2.3*sin(u*PI)+d);
     patch(p,brass,6,16,leaf);
     trim(gold,t=>leaf(.5,t),2.3,15)
    }
    flute(dome,PI,.098,deep);
    ball(p,iron,[0,190,156],[18,32,27],18);
    herald(dome,.147,.693,teal,deep,8);
    // A swept, ribbed lily fin along the sagittal seam.
    const fin=(u,v,s)=>{const d=sin(PI*u),w=13*pow(d,.47)*(1-v*.89);
     return [s*w,269-81*u*u+(69+72*u)*d**.76*v,87-219*u-34*d*v]};
    for(const s of sides){
     patch(p,s>0?metal:deep,22,7,(u,v)=>fin(u,v,s));
     for(const t of [.65,.92])trim(t>.7?gold:brass,u=>fin(u,t,s),2.45,23);
     for(const a of [.32,.48,.64,.8])trim(silver,v=>fin(a,v,s),1.42,8)
    }
    trim(silver,u=>fin(u,1,0),3.42,27)
  }
  function reptile(){
    const dome=cap({x:157,front:179,back:162,axis:-11,top:307,n:100,
      rim:(a,c)=>92+99*max(0,c)+64*bell(a-.774,.445)+38*bell(a-1.2,.46),
      rise:(a,v)=>3*sin(v*PI)*cos(8*a),
      cut:(x,y,z)=>abs(x)<23&&y>249&&z<107});
    for(const s of sides){
     flute(dome,s*.569,.061,deep,.813);
     flute(dome,s*1.326,.103,metal,.836);
     flute(dome,s*2.24,.109,deep,.779);
     const rail=(t,w)=>{
       const z=114-268*t,f=z+11,y=(z>0?201:92),r=sqrt(((24+w)/157)**2+(f/(f>0?179:162))**2);
       return [s*(24+w),y+(308-y)*sqrt(max(0,1-r*r)),z]
     };
     trim(gold,t=>rail(t,0),3.3,25);
     trim(silver,t=>rail(t,7),3.6,25);
     const brow=(u,v,d=0)=>{
      const a=.108+u*1.045;
       const pt=dome(s*a,v*.128,7+22*sin(PI*u)*(1-v)+d);
       pt[0]+=s*27*u*u;pt[1]+=u**4*65;pt[2]-=u**4*42;
       return pt
     };
     patch(p,deep,20,8,brow);
     for(const j of [0,.22,1])trim(j===.22?brass:silver,t=>brow(t,j),j===.22?1.89:3.1,20);
     for(let j=0;j<4;j++){
      const point=brow(j*.124+.21,.583,1);bead(gold,point,3.21)
     }
     // Overlapping swept ear lames echo the cheek fans.
     for(let j=0;j<3;j++){
       const scale=(u,v,d=0)=>{
         const a=1.167+.504*u,rad=7+7*u+6*sin(v*PI)+d;
         const x=dome(s*a,.174+.118*j+.091*v,rad);
         x[1]+=u*(23+8*j);return x
       };
       patch(p,j===1?metal:deep,12,5,scale);
       trim(j===1?gold:silver,t=>scale(t,0),2.91,13)
     }
     boss(s,156,151,24,25,brass,.29);
    }
    // The beaked nasal runs above the nostrils. A narrow embossed spine
    // rises back into the channel for the creature's red crest.
    const nose=plate([[0,168,222,2,5],[0,174,199,29,11],[0,183,175,34,13],[0,211,171,26,15],[0,253,150,19,9],[0,275,125,4,5]],metal,gold);
    const red=paint(0xd42c10,.29,.38,0xcd1802,.55);
    herald(dome,.19,.47,red,deep,12)
  }

  function wolf(){
    tuckWolfHair(h);
    const dome=cap({x:165,front:189,back:157,axis:-6,top:325,n:110,h:31,
     rim:(a,c)=>125+65*max(0,c)+52*bell(a-.72,.39)+44*bell(a-1.145,.295),
     cut:(x,y,z)=>abs(x)>60&&y>248&&z>-79&&z<28,
     rise:(a,t)=>6*bell(t-.39,.287)});
    for(const s of sides){
     flute(dome,s*.646,.082,deep,.663);
     flute(dome,s*2.48,.104,deep,.801);
     // Rim of the ear port follows the naturally sloping pinna.
     const port=[[50,316,19],[97,299,24],[134,271,25],[152,239,-2],[148,227,-59],[121,270,-80],[88,292,-75],[49,313,-41],[50,316,19]].map(([x,y,z])=>[x*s,y,z]);
     line(iron,port,8.55,29);line(brass,port.map(([x,y,z])=>[x,y+5,z]),4.7,28);
     // Lobed, swept cheek with an exaggerated canine below the ear.
     const rows=[[152,52,24,3,3],[152,99,39,43,18],[147,141,48,54,16],[144,193,51,57,16],[142,225,57,35,8],[139,245,47,3,4]];
     plate(rows,deep,silver,true,s,1.211);
     boss(s,166,172,46,24,brass,.309);
     const teeth=[[119,108,91],[127,145,97],[121,179,110],[112,219,113],[106,231,115]];
     line(silver,teeth.map(([x,y,z])=>[s*x,y,z]),t=>1+sin(PI*t)*10.1,12);
     const brow=(u,v,d=0)=>{
       const q=u*.92+.028,r=151*pow(q,1.047);
       return [s*r,187+72*u+(.2+.8*sin(PI*u))*28*v,181-108*u**1.68+sin(v*PI)*7+d]
     };
     patch(p,metal,19,9,brow);
     for(const j of [.014,.32,1])trim(j===.32?gold:silver,t=>brow(t,j),2.61,20);
    }
    flute(dome,PI,.127,deep,.568);
    const keel=plate([[0,148,204,3,4],[0,161,191,31,8],[0,183,174,24,14],[0,214,164,34,19],[0,256,151,45,16],[0,293,110,33,14],[0,319,61,23,11],[0,326,-11,2,4]],deep,silver);
    const crest=paint(0x78c2fb,.22,.29,0x123c91,.55);
    herald(dome,.194,.726,crest,iron,8);
    for(const s of sides)line(gold,[[0,212,185],[17*s,236,178],[0,261,168]],2.3,12);
    // Argent crescent along the crown
    const moon=(u,t)=>{const a=(.141+1.718*u)*PI;return dome((.146+.089*t*sin(u*PI))*sin(a),.476+(.123+.065*t*sin(u*PI))*cos(a),20)};
    patch(p,silver,32,6,moon);
    trim(gold,t=>moon(t,1),2.51,30)
  }
  function trog(){
    const dome=cap({x:166,front:178,back:168,axis:-14,top:336,n:108,h:29,
     rim:(a,c)=>107+113*max(0,c)+25*bell(a-.698,.419)+32*bell(a-1.52,.317),
     rise:(a,t)=>7*pow(cos(3*a),4)*sin(t*PI),
     cut:(x,y,z)=>abs(x)<27&&y>257&&z>-157&&z<76});
    // Central well for the calcite vein, twin cheek vents and deep riveted
    // ore guards that leave the mineralised crown exposed.
    for(const s of sides){
     flute(dome,s*.32,.076,deep,.56);
     flute(dome,s*2.07,.117,deep,.755);
     flute(dome,s*2.66,.1,deep,.719);
     trim(brass,t=>{
       const z=92-250*t,f=z+14,y=(z>0?221:108),r=sqrt((27/166)**2+(f/(f>0?178:168))**2);
       return [s*27,y+(337-y)*sqrt(max(0,1-r*r)),z]
     },5.2,26);
     const brow=(u,t,d=0)=>{
       const a=.445+.819*u;
       return dome(s*a,.164+.237*t,4+3*sin(t*PI)+d)
     };
     patch(p,deep,19,6,brow);
     for(const v of [0,.38,1])trim(v===.38?gold:silver,t=>brow(t,v),v===.38?1.97:3.51,17);
     const plates=[[146,46,54,3,3],[155,84,53,42,14],[149,112,54,66,19],[140,167,59,60,12],[126,191,58,34,8],[117,225,77,19,5]];
     plate(plates,metal,brass,true,s,1.065);
     for(const t of [-1,1]){
       const y=101+13*t;
       line(iron,[[s*137,y+10,109],[s*166,y,69],[s*179,y-3,42]],4.8,9)
     }
     boss(s,155,153,71,25,teal,.524)
    }
    const guard=plate([[0,188,154,7,7],[0,211,148,51,10],[0,238,141,71,12],[0,282,119,48,17],[0,312,78,9,9]],deep,silver);
    herald(dome,.315,.482,teal,deep,7);
    for(const s of sides)line(gold,[[0,211,162],[30*s,246,151],[0,293,119]],3.72,12);
  }
  function undead(){
    const dome=cap({x:136,front:151,back:151,axis:-8,top:367,n:88,h:22,
     rim:(a,c)=>94+103*max(0,c)+49*bell(a-.711,.435)+32*bell(a-1.19,.336),
     rise:(a,t)=>-12*t+4*cos(a*10)*sin(t*PI),tone:deep,band:iron});
    for(let j=0;j<10;j++)flute(dome,j*PI/5,.127,j%2?metal:deep,.912);
    const gem=paint(0xbc4fea,.246,.28,0x7b04d0,.41);
    const nose=plate([[0,123,136,3,4],[0,159,121,10,17],[0,198,132,24,17],[0,227,128,35,14],[0,264,114,24,11],[0,313,81,7,5]],iron,brass);
    for(const s of sides){
      plate([[69,8,74,2,3],[86,51,65,19,8],[102,119,47,45,18],[112,158,45,37,16],[111,183,29,31,11],[108,203,15,7,5]],deep,silver,true,s,.986);
      boss(s,116,153,24,25,gem,.354);
      for(const j of [0,1]){
       const pts=[[104,187,-11],[123,217,-24],[147,253,-63],[160,293,-88],[152,337,-84]];
       const wing=(u,t,d=0)=>{
         const v=t*(pts.length-1),i=min(v|0,pts.length-2),f=v-i,[x,y,z]=pts[i].map((a,k)=>a+(pts[i+1][k]-a)*f);
         const w=(u-.5)*(1-t)*(85+44*sin(t*PI));
         return [s*(x+sin(u*PI)*14+d-11*j),y+7*u-22*j,z+w-28*j+9*t]
       };
       patch(p,j===0?metal:deep,7,12,wing);
       for(const u of [0,.5,1])trim(u===.5?brass:silver,t=>wing(u,t),u===.5?3.57:2.57,14)
      }
    }
    herald(dome,.211,.613,gem,iron,9);
    for(const s of sides)line(gold,[[0,198,154],[19*s,230,142],[0,260,131]],2.36,11);
    const spike=[[0,315,22],[0,356,18],[0,387,-10],[0,404,-44]];
    line(brass,spike,t=>31*pow(1-t,.81)+.5,13);
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      line(j%2?gold:silver,spike.map(([x,y,z],i)=>[x+(29-9*i)*sin(a),y,z+(29-9*i)*cos(a)]),t=>2.6*(1-t)+.5,13)
    }
  }
  if(id==='wolf-form')wolf();
  if(id==='troglodyte')trog();
  if(id==='undead')undead();
  if(id==='frog')frog();
  if(id==='reptilian')reptile();
  merge(p);return p
 }
 return {fit,names,tuckWolfHair}
})();
