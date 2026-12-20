'use strict';
// Wearable pieces are built in bone coordinates. They fit the current body first,
// then the character controller supplies pose, facing and stride.
window.Wardrobe=(()=>{
 const T=THREE,{sin,cos,abs,PI,max,min,pow,sqrt,exp}=Math,tau=2*PI;
 const {patch,merge,paint,curve,ball,star,loops}=Celestial;
 const {loft,band,path,pin,leaf,cone}=HDKit;
 const base=id=>id==='frogfolk'?'frog':id.replace(/-hd$/,'');
 const creature=id=>id==='arachnid'||id==='gorgon';
 const hd=id=>creature(id)||id.endsWith('-hd')||id==='djinn'||id==='rat-king';
 const normalize=(id,g)=>Slots.normalize(id,g);
 function make(id,input){
  const g=normalize(id,input),b=base(id),special=creature(id);
  const req=StudioArmory.base(g);
  // Build the unclipped body and equip each segment independently. Never
  // invoke an all-in-one mesh preset in the course of putting on a piece.
  req.armor=false;
  if(id==='rat-king'){req.main=g.main?'key':'';req.off=g.off?'lantern':''}
  if(id==='djinn'){req.main=g.main?'crescent':'';req.off=g.off?(g.off==='ember'?'ember':'orb'):''}
  const m=id==='arachnid'?Skitter.build(g):id==='gorgon'?Gorgon.build(g):(id==='djinn'?LabSpirit:id==='rat-king'?LabKing:LabRoster).create(id,req);
  m.gear=g;m.enhanced=hd(id);m.c.studioGear=g;
  if(m.spider){
    StudioArmory.attach(m);m.mount=ArachGear.dress(m)
  }else{
    if(g.torso)fit(m,Slots.info('torso',g.torso));
    if(g.arms&&window.ArmGear)ArmGear.fit(m);
    if((g.legs||g.feet)&&window.LowerGear)LowerGear.fit(m);
    StudioArmory.attach(m);
    if(m.enhanced){
      m.hands=StudioHands.attach(m);
      if(b==='wolf-form'||b==='reptilian')m.tailMotion=StudioTails.attach(m)
    }
    if(g.helmet)StudioHelms.fit(m)
  }
  if(g.back&&window.BackGear){
    LabRig.sample(m,'idle',0);
    BackGear.fit(m)
  }
  return m
 }
 const surface=(parent,mat,fn,lo,hi,n=32,h=10)=>patch(parent,mat,n,h,(u,v)=>fn(u*tau,lo+(hi-lo)*v),true);
 const grp=(p,n)=>{const g=new T.Group();g.name=n;p.add(g);return g};
 const two=m=>{m.side=T.DoubleSide;return m};
 const patterns={};
 function grain(name){
  if(patterns[name])return patterns[name];
  const a=document.createElement('canvas');a.width=a.height=512;
  const c=a.getContext('2d'),rand=GX.rng(5741);c.fillStyle='#dedede';c.fillRect(0,0,512,512);
  if(name==='mail'){
   c.fillStyle='#454545';c.fillRect(0,0,512,512);
   for(let i=-1;i<27;i++)for(let j=-1;j<18;j++){
     const x=32*j+16*(i&1),y=512/26*i;
     c.lineWidth=6;c.strokeStyle='#1d1d1d';c.beginPath();c.ellipse(x,y,16,10,.59*(i%2?1:-1),0,tau);c.stroke();
     c.strokeStyle='#bebebe';c.lineWidth=4;c.stroke();c.strokeStyle='#ffffff';c.lineWidth=1.5;c.beginPath();c.ellipse(x,y,16,10,.59*(i%2?1:-1),3.2,5.2);c.stroke()
   }
  }else{
   const count=name==='linen'?950:1500;
   for(let j=0;j<count;j++){
    const y=rand()*512,x=rand()*512;
    c.strokeStyle=rand()>.42?'rgba(255,255,255,.41)':'rgba(25,25,25,.17)';c.lineWidth=.31+rand()*1.7;
    c.beginPath();c.moveTo(x,y);
    if(name==='linen'&&j%2)c.lineTo(x+rand()*4,y+rand()*151);
    else c.lineTo(x+rand()*182,y+rand()*4);
    c.stroke()
   }
   if(name==='linen'){
    for(let i=0;i<512;i+=4){c.fillStyle='rgba(40,32,18,.13)';c.fillRect(0,i,512,1);c.fillRect(i,0,1,512)}
    for(let i=0;i<135;i++){
      const x=rand()*512,y=rand()*512,r=rand()*47+3,g=c.createRadialGradient(x,y,1,x,y,r);
      g.addColorStop(0,'rgba(51,42,32,.27)');g.addColorStop(1,'rgba(59,41,26,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
    }
   }
  }
  const tex=new T.CanvasTexture(a);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.repeat.set(name==='mail'?3:2,name==='mail'?1.25:1);
  return patterns[name]=tex
 }
 const stock={};
 function cloth(col,type='linen',rough=.93,metal=.015){
  const key=[col,type,rough,metal].join('/');
  if(stock[key])return stock[key];
  const mat=two(paint(col,rough,metal));mat.map=grain(type);mat.bumpMap=mat.map;mat.bumpScale=type==='steel'?.00045:.001;
  return stock[key]=mat
 }
 const iron=two(paint(0x303945,.39,.73)),rim=two(paint(0xcdd8dd,.228,.88)),brass=two(paint(0xc79c56,.31,.78)),leather=two(paint(0x3e2720,.77)),edge=two(paint(0x8b6042,.63)),thread=two(paint(0xd5bd90,.87)),black=two(paint(0x241e21,.9));
 // Resolve skirt and tabard over the animated thighs in the wearer's torso
 // space. Each side has a different lift. Keep the back free of the knees.
 function articulate(m,p,shell,rat,scaleX=1,scaleZ=1){
  const legs=[m.c.segs.thighR,m.c.segs.thighL];
  if(!legs[0]||!legs[1])return;
  const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
  const inverse=new T.Matrix4(),pose=new T.Matrix4(),local=new T.Vector3();
  const slots=legs.map(()=>({toLeg:new T.Matrix4(),toTorso:new T.Matrix4()})),parts=[];
  const frog=base(m.id)==='frog',short=base(m.id)==='dwarf'||base(m.id)==='goblin';
  const armoured=m.gear.legs&&['greaves','chitin_greaves','signature'].includes(Slots.info('legs',m.gear.legs).kind);
  // Resolve a garment against the moving, padded thigh in bone-local space.
  // Blend the collision envelope into the existing drape to keep piping and
  // embroidery seated on the surface when the knee comes up.
  const point=new T.Vector3(),contact=new T.Vector3();
  function drape(side,x,y,z,weight){
   point.set(x,y,z).applyMatrix4(side.toLeg);
   const h=clamp(point.y/.41);
   const thigh=frog?.133:.11;
   const r=thigh+(armoured?.026:0)-.028*ease((h-.33)/.56);
   contact.set(0,clamp(point.y/.409)*.409,frog?.006:-.007);
   const a=point.sub(contact),len=a.length();
   if(len<.00001||len>=r+.015)return;
   const gap=r-len,inflate=.5*(gap+Math.sqrt(gap*gap+.00012));
   point.multiplyScalar(1+weight*inflate/len).add(contact).applyMatrix4(side.toTorso);
   return point
  }
  shell.traverse(obj=>{
   if(!obj.isMesh||obj.parent!==shell)return;
   const g=obj.geometry,position=g.attributes.position,rest=position.array.slice();
   const weight=[];
   for(let i=0;i<position.count;i++){
    const x=position.getX(i)*scaleX,y=position.getY(i),z=position.getZ(i)*scaleZ;
    if(y>.21)continue;
    const f=z/Math.hypot(z,x*.79,.001),front=ease((f+.041)/.704);
    weight.push(i*3,ease((abs(x)-.067)/.155),f,front,ease((abs(x)-.091)/.112),ease((.163-y)/.107))
   }
   if(!weight.length)return;
   obj.frustumCulled=false;
   position.setUsage(T.DynamicDrawUsage);parts.push({g,rest,w:new Float32Array(weight)})
  });
  const last=new Float64Array(2*12).fill(NaN);
  m.fitArmor=()=>{
   inverse.copy(p.matrixWorld).invert();
   let dirty=false;
   for(let i=0;i<2;i++){
    const leg=legs[i],s=slots[i],sign=i?1:-1;
    pose.multiplyMatrices(inverse,leg.matrixWorld);
    s.toTorso.copy(pose);s.toLeg.copy(pose).invert();
    const e=pose.elements;
    for(let j=0;j<12;j++){
     const k=i*12+j,v=e[j+(j/3|0)];
     if(last[k]!==v){last[k]=v;dirty=true}
    }
    const L=rat?.291:.41;
    const a=Math.atan2(e[6],-e[5]);
    s.angle=max(0,min(1.5,a-(rat?.24:.285)));
    s.back=ease((-a-.05)/1.41);
    s.lift=rat?.112:.054;
    local.setFromMatrixColumn(pose,1);
    s.leg=local.length()*L;
    s.spread=max(0,e[4]*sign*L*.54+abs(e[12])-.107);
    s.short=clamp((.31-s.leg)/.14);
   }
   if(!dirty)return;
   const A=slots[0],B=slots[1],high=max(A.angle,B.angle);
   const pouch=shell.getObjectByName('Belt pouch');
   if(pouch){pouch.position.y=.007+.049*B.angle;pouch.position.x=.147+.042*B.angle;pouch.updateMatrixWorld(true)}
   for(const {g,rest,w} of parts){
    const position=g.attributes.position,dst=position.array;
    for(let j=0;j<w.length;j+=6){
     const p=w[j],x=rest[p]*scaleX,y=rest[p+1],z=rest[p+2]*scaleZ;
     const v=w[j+1],u=1-v,f=w[j+2],front=w[j+3],flank=w[j+4],amount=w[j+5];
     const side=x>0?B:A;
     const hang=max(0,.059-y);
     const angle=(high*u+side.angle*v)*front*amount*ease((.093-y)/.15);
     const c=cos(angle),s=sin(angle),R=rat?.129:.150;
     const Z0=R*max(f,0);
     const shortening=hang*(rat?.28:.15)*side.short;
     const push=front*amount*ease((high*u+side.angle*v)/1.43);
     let Y=.059+(y+shortening-.059)*c+(z-Z0)*s+push*(.028+side.lift*ease((.035-y)/.115));
     let Z=Z0+(z-Z0)*c+(.059-y-shortening)*s-(1-front)*hang*.78*side.back+push*.024;
     let X=x+(x>0?1:-1)*min(.061,.008+side.spread)*flank*amount*ease(hang/.186);
     if(y<.087&&(armoured||frog)){
      const weight=ease((.087-y)/.086);
      const pad=(frog?.024:short?.013:.009)*weight*front;
      Z+=pad;X+=pad*.7*f*(x>0?1:-1);
      const corrected=drape(side,X,Y,Z,weight);
      if(corrected){X=corrected.x;Y=corrected.y;Z=corrected.z}
     }
     dst[p]=X/scaleX;dst[p+1]=Y;dst[p+2]=Z/scaleZ
    }
    position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
   }
  }
 }
 // A garment supplies its fitted surface from top to bottom. Stagger
 // overlapping scales, or nail vertical splints to horizontal bindings.
 function paneling(parent,item,point,columns,rows,size=1){
   const scale=item.panels==='scale',tone=c=>cloth(c,'steel',scale?.42:.57,scale?.28:.13);
   const face=tone(item.color),shade=tone(scale?0x224f58:0x613524),rim=tone(item.trim);
   if(scale){
     for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
       const tile=(u,v,d=0)=>{
         const x=u*2-1,a=(i+(j%2)*.5+x*(.517-.069*v))/columns;
         const y=(j+v*(1.27-.36*x*x))/(rows+.27);
         return point(a,y,size*(.002+.010*v+.004*(1-x*x)+d))
       };
       patch(parent,(i+2*j)%3?face:shade,6,4,tile);
       patch(parent,rim,6,1,(u,v)=>tile(u,.94+.06*v,.00045))
     }
   }else{
     for(let i=0;i<columns;i++){
       const bar=(u,v,d=0)=>{
         const x=2*u-1;
         return point((i+.415*x)/columns,.027*x*x+v*(1-.054*x*x),
           size*(.004+.005*(1-x*x)+.002*sin(PI*v)+d))
       };
       patch(parent,i%3?face:shade,4,9,bar);
       for(const y of [.135,.854])pin(parent,rim,bar(.5,y,.006),.0045*size);
     }
     for(const y of [.135,.854])patch(parent,leather,columns*3,2,
       (u,v)=>point(u,y+.047*(v-.5),size*.012),true)
   }
 }
 function fit(m,item){
  const style=item.style,owner=item.owner;
  if(['frog','djinn','rat-king'].includes(owner)){
   StudioHeritage.dress(m,owner);return
  }
  const b=base(m.id),S=m.c.segs,rat=b==='rat-king',dj=b==='djinn',frog=b==='frog',cent=b==='centaur',wolf=b==='wolf-form',serpent=b==='gorgon',
    steel=style==='steel'||['gorgon','arachnid'].includes(owner),rags=item.kind==='rags',dead=b==='undead';
  const p=grp(S.torso,item.id+' / torso'),big=wolf||['orc','troglodyte','giant'].includes(b),wide=['dwarf','goblin','halfling'].includes(b);
  if(rat){p.scale.set(1.91,1.24,2.18);p.position.set(0,-.069,-.015)}
  // Transverse sections of the recipient. Use the same surface to cut the
  // lining and route all edges, rivets and appliques, independent of donor.
  const sections=[
   [-.28,.252,.202],[-.19,.241,.183],[-.08,.212,.161],[0,.19,.148],[.09,.174,.136],
   [.183,.155,.121,.003],[.255,.163,.128,.004],[.309,.182,.142,.003],[.37,.199,.159,.003],
   [.425,.214,.155,.004],[.478,.212,.137],[.507,.179,.115],[.536,.112,.093],[.56,.095,.078]
  ];
  function section(i,x,z,offset=0){sections[i]=[sections[i][0],x,z,offset]}
  if(frog){
   section(4,.18,.142,.008);section(5,.193,.151,.017);section(6,.196,.159,.022);
   section(7,.194,.155,.014);section(8,.201,.153,.003);section(12,.139,.108,.006)
  }else if(dead){
   section(4,.179,.132);section(5,.203,.146,.002);section(6,.237,.155,.008);
   section(7,.241,.161,.008);section(8,.233,.164,.008);section(9,.219,.151);
   section(10,.255,.126);section(11,.187,.102)
  }else if(rat){
   section(0,.195,.143);section(1,.205,.153);section(2,.206,.163);section(3,.204,.18);
   section(4,.203,.184);section(5,.198,.177,.007);section(6,.188,.164,.012);
   section(7,.182,.154,.016);section(8,.181,.149,.019);section(9,.18,.146,.024);
   section(10,.172,.139,.024);section(11,.157,.129,.024);section(12,.144,.113,.021)
  }else if(serpent){
   for(let i=0;i<5;i++)section(i,.226,.204);
   section(5,.164,.139);section(8,.199,.166,.01);section(11,.192,.116)
  }else if(dj){
   section(3,.207,.161);section(4,.187,.148);section(6,.18,.135);section(7,.201,.148);
   section(8,.218,.168);section(9,.232,.166);section(10,.232,.149);section(11,.201,.135)
  }else if(wide){
   section(4,.18,.142);section(5,.18,.147,.005);section(6,.183,.148,.007);section(7,.19,.144,.005)
  }else if(big||b==='reptilian'){
   section(5,.17,.135);section(6,.178,.139);section(7,.201,.163,.004);
   section(8,.222,.188,.005);section(9,.229,.177,.006);section(10,.222,.145)
  }
  const body=loft(sections);
  const ink=new T.Color(item.color).multiplyScalar(.42).getHex();
  const steelM=cloth(item.color,'steel',.301,.784),darkM=cloth(ink,'steel',.36,.728),
    mail=cloth(item.kind==='chainmail'?item.color:0x717886,'mail',.48,.66),
    linen=cloth(0xa69577),flax=cloth(0x796750),burlap=cloth(0x5b493c),wine=cloth(item.accent);
  const brass=two(paint(item.trim,.316,.76));
  const stitch=(o,mat,fn,count=18,r=.0015)=>{
   for(let j=0;j<count;j++)path(o,mat,t=>fn((j+.12+.57*t)/count),r,3,4)
  };
  const plate=(g,f,mat,col=brass,n=36,hh=7)=>{
   patch(g,mat,n,hh,(u,v)=>f(u*tau,v),true);
   for(const v of [.02,.945])path(g,v>.5?rim:col,t=>f(tau*t,v,.002),.0034,n);
   return f
  };
  const signet=(g,at,r,accent=true)=>{
   const [x,y,z]=at;
   ball(g,iron,at,[r*1.17,r*1.17,r*.33],14);
   loops(g,brass,[x,y,z+.27*r],r,.102*r);
   star(g,accent?brass:rim,[x,y,z+.29*r],r*.89,.49,.003,8);
   ball(g,accent?iron:brass,[x,y,z+r*.45],[r*.22,r*.22,r*.17],9)
  };
  let k;
  const skirt=grp(p,'Hip armor');
  if(item.lining){
   // A padded collar is visible above both the metal gorget and the jerkin.
   const edge=a=>.538-.041*max(0,cos(a))**5;
   patch(p,wine,56,6,(u,v)=>body(u*tau,edge(u*tau)+.028*(v-.5),.028+.006*sin(PI*v)),true);
   path(p,thread,u=>body(u*tau,edge(u*tau)+.009,.034),.002,56)
  }
  if(item.panels){
   const shell=(u,t,d=0)=>{
    const a=tau*u,high=.526-.044*max(0,cos(a))**5;
    return body(a,high-t*(high-.111),d+.022+.006*sin(t*PI))
   };
   patch(p,leather,48,16,(u,t)=>shell(u,t),true);
   paneling(p,item,shell,18,6);
   for(const y of [.01,.99])path(p,brass,u=>shell(u,y,.012),.004,48);
   const hip=(u,t,d=0)=>body(u*tau,.122-(cent?.104:rat?.195:serpent?.186:.251)*t,.022+.014*t+d);
   patch(skirt,wine,42,10,(u,t)=>hip(u,t),true);
   if(!cent)paneling(skirt,item,hip,18,3);
   band(skirt,leather,body,.105,.057,.051);
   for(const y of [.081,.129])band(skirt,edge,body,y,.006,.053);
   signet(skirt,body(0,.103,.058),.032)
  }else if(steel&&item.kind!=='chainmail'){
   surface(p,mail,body,cent?.024:.04,.533,42,24);
   if(!cent)surface(rat?p:skirt,mail,(a,y)=>body(a,y,rat?.012-.041*max(0,-y/.112)**2:.004),rat?-.105:-.132,.069,42,10);
   // Overlapping bevels, recessed waist, rolled neckline and fluted breastplate.
   for(let j=0;j<3;j++){
    const low=.083+.042*j;
    plate(p,(a,t,d=0)=>body(a,low+.067*t-.025*cos(a*2),.025-.009*t+.003*sin(PI*t)+d),j===1?darkM:steelM,rim)
   }
   const chest=(a,t,d=0)=>{
    const f=max(0,cos(a)),low=.249-.058*cos(a*2),high=.516-.05*f**6;
    return body(a,low+(high-low)*t,.015+.029*(1-t)+.007*sin(t*PI)+.014*f**18+d)
   };
   plate(p,chest,steelM,brass,54,17);
   path(p,brass,t=>chest(tau*t,.896,.002),.0026,48);
   for(const s of [-1,1]){
    for(let j=0;j<3;j++){
     const fn=t=>chest(s*(.052+.06*j+(.928-.11*j)*t),.085+j*.132+.486*t-.071*sin(t*PI),.003);
     path(p,j===2?brass:rim,fn,.0032,18)
    }
    for(let j=0;j<5;j++)pin(p,brass,chest(s*(.26+.217*j),.84,.003),.0058);
    const clasp=grp(p,'Cape clasp');
    clasp.position.fromArray(chest(.713*s,.831,.006));clasp.rotation.y=.58*s;
    signet(clasp,[0,0,0],.029,false);merge(clasp)
   }
   if(item.kind==='chitin_cuirass'||owner==='arachnid'||owner==='gorgon'){
    const jade=owner==='gorgon';
    const shellMat=two(paint(jade?0x11796b:owner?0x333558:0x335761,.278,.47));
    const rows=jade?4:3;
    for(let j=0;j<rows;j++){
     const n=jade?7:4;
     for(let i=0;i<n;i++){
       const a=(i-(n-1)*.5)*(jade?.277:.431);
       const tile=(u,t,d=0)=>{
         const x=u*2-1,r=(jade?.174:.246)*(1-.322*t);
         return chest(a+x*r,.951-j*(.777/rows)-t*(.32-.076*abs(x)),.014+.012*t+.009*sin(PI*u)+d)
       };
       patch(p,(i+j)%2?shellMat:darkM,9,8,tile);
       path(p,jade?brass:rim,t=>tile(t,.984,.002),.0026,14)
     }
    }
    const at=chest(0,.578,.049);
    signet(p,at,.045);
    const jewel=two(paint(jade?0xa460dd:0xe1913a,.19,.48));
    ball(p,jewel,[at[0],at[1],at[2]+.019],[.017,.023,.011],13)
   }else signet(p,chest(0,.646,.002),.043);
   plate(p,(a,v,d=0)=>body(a,.497+.043*v-.044*max(0,cos(a))**5,.017+.012*v+d),darkM,brass);
   // The Rat King's thighs start high and open outward. Raise the belt
   // over the haunches and attach the overlapping plates to the thighs.
   const waist=rat?(a,y,d)=>body(a,y+.031+.035*sin(a)**2,d+.006+.013*sin(a)**2):body;
   const belt=rat?p:skirt;
   band(belt,wine,waist,.111,.078,.034,a=>.024*sin(a),52);
   band(belt,leather,waist,.077,.063,.046,a=>.016*sin(a),52);
   for(const y of [.052,.1])band(belt,edge,waist,y,.005,.052,a=>.016*sin(a),52);
   for(let i=-6;i<7;i++)pin(belt,brass,waist(.243*i,.079+.016*sin(i*.243),.052),.0058);
   signet(belt,waist(0,.071,.06),.032);
   if(!cent){
    if(!rat)for(const s of [-1,1]){
     for(let j=0;j<3;j++){
      const panel=(t,v,d=0)=>{
       const a=s*(.32+1.478*t+.047*v),y=.04-j*.056-.087*v+.024*abs(2*t-1);
       return body(a,y,.038-.011*v+.005*sin(v*PI)+d)
      };
      patch(skirt,j===1?darkM:steelM,18,7,panel);
      path(skirt,rim,t=>panel(t,.91,.002),.004,19);
      for(const t of [.068,.928])pin(skirt,brass,panel(t,.44,.005),.006)
     }
    }
    const tab=(u,t,d=0)=>{
     const x=u*2-1;
     if(rat)return [x*(.056+.006*t),.101-t*(.201-.043*abs(x)),.216+.029*sin(t*2.15)+.006*cos(5*PI*u)+d];
     return [x*(.078+.021*t),.061-t*(.335-.067*abs(x)),.184+.058*sin(t*2.15)+.01*cos(5*PI*u)+d]
    };
    patch(skirt,wine,27,12,tab);
    for(const x of [.071,.929])path(skirt,brass,t=>tab(x,t,.002),.0038,18);
    path(skirt,brass,t=>tab(t,.938,.002),.0037,26);
    star(skirt,brass,tab(.504,.529,.012),.046,.432,.004,8)
   }
  }else if(rags){
   const seam=(a,v,d=0)=>{
    const f=max(0,cos(a)),y=.084+.444*v-.05*f**5*v-.085*f**58*v+.013*sin(a*2+v);
    return body(a,y,(rat?.023:.016)+.005*cos(7*a+v*2)+.004*sin(13*a+v*4)+.005*abs(sin(v*PI*5+a))+.009*exp(-((v-.847)**2)*80)+d)
   };
   patch(p,linen,84,27,(u,v)=>seam(tau*u,v),true);
   path(p,burlap,t=>seam(t*tau,1,.002),.009,86);
   stitch(p,thread,t=>seam(t*tau,.967,.003),57,.0023);
   for(const s of [-1,1]){
    for(let j=0;j<3;j++){
     const v=.773+j*.069;
     curve(p,leather,[seam(s*.186,v,.005),seam(0,v+.09,.032),seam(-s*.162,v+.067,.008)],.0038,7,4)
    }
   }
   const torn=Array.from({length:96},(_,j)=>.018*sin(j*.441)+.013*sin(j*2.123)-.02*(j%7===0?2:.25));
   const ragSkirt=(a,t,d=0)=>{
    const q=(a/tau+2)%1*96,idx=Math.floor(q);
    const hem=cent?.004:rat?-.122:serpent?-.087:-.211-.036*cos(3*a);
    const h=hem+torn[idx]*(1-q+idx)+torn[(idx+1)%96]*(q-idx),y=.116+(h-.116)*t;
    return body(a,y,(rat?.03:.025)+t*(.013+.011*sin(13*a+2*t))+.006*sin(8*a+t*3)+d)
   };
   patch(skirt,flax,96,15,(u,t)=>ragSkirt(u*tau,t),true);
   path(skirt,burlap,t=>ragSkirt(t*tau,.96,.002),.005,96);
   for(let i=0;i<35&&!cent;i++){
    const a=i*2.399,b=ragSkirt(a,1,.001);
    curve(skirt,i%2?linen:flax,[b,[b[0]-.006,b[1]-.011,b[2]],[b[0]+.003,b[1]-.016-.014*(i%4),b[2]-.003]],.0018,4,4)
   }
   const repair=(fn,a,v,w,h,col,angle,panel=p)=>{
     const at=(u,t,d=0)=>fn(a+(u-.5)*w+(t-.5)*angle,v+(t-.5)*h+(u-.5)*angle*.25,.005+d);
     patch(panel,col,10,7,at);for(const s of [.074,.92]){
       stitch(panel,thread,t=>at(s,t,.002),7,.00185);
       stitch(panel,thread,t=>at(t,s,.002),6,.00185)
     }
   };
   repair(seam,-.602,.483,.498,.207,flax,-.112);
   repair(seam,1.57,.746,.366,.203,burlap,.087);
   if(!cent)repair(ragSkirt,.568,.61,.509,.364,linen,.115,skirt);
   const cord=(a,j,d=0)=>body(a,.107+.015*cos(a*2)+.021*sin(a)+j*.027,(rat?.031:.043)+d);
   for(let j=0;j<2;j++){
    path(p,burlap,t=>cord(t*tau,j),.009,60);
    for(let q=0;q<2;q++)path(p,thread,t=>{
      const a=t*tau,l=42*a+PI*q,b=cord(a,j,.007*cos(l));b[1]+=.008*sin(l);return b
    },.0062,182,4)
   }
   const knot=cord(.474,0,.008);ball(p,edge,knot,[.024,.023,.018],10);
   for(const s of [-1,1])path(skirt,thread,t=>[knot[0]+t*(.019+s*.042)+.009*sin(7*t),knot[1]-(.177+.043*s)*t,knot[2]+.027*sin(t*2)+.051*t],.006,17)
  }else if(!owner){
   const type=item.kind,jerkin=type==='jerkin',captain=type==='pirate_coat',robe=type==='robe',fine=type==='doublet',chain=type==='chainmail';
   const velvet=cloth(item.color),shade=cloth(ink),hem=fine||captain||robe?brass:chain?rim:thread;
   const shell=(a,t,d=0)=>{
     const face=max(0,cos(a)),rise=.49-(jerkin?.063:robe?.113:chain?.04:.074)*face**5;
     return body(a,.039+t*rise,d+.012+.003*sin(17*a+.6*t)*sin(PI*t)**2+.005*sin(t*PI)**2)
   };
   patch(p,chain?mail:velvet,74,29,(u,v)=>shell(tau*u,v),true);
   const circle=(o,mat,fn,t,r)=>path(o,mat,u=>fn(u*tau,t,.002),r,68);
   for(const v of [.016,.98,1])circle(p,v===.98?hem:chain?iron:shade,shell,v,v===.98?.0031:.0073);
   if(chain){
     for(const v of [.159,.724,.755])circle(p,v===.724?darkM:steelM,shell,v,.0064);
     for(let i=0;i<26;i++)pin(p,brass,shell(i*tau/26,.741,.006),.0055);
     band(p,leather,body,.302,.053,.03,a=>.152*sin(a-.4),54);
     for(const dv of [-.021,.021])band(p,edge,body,.302+dv,.005,.034,a=>.152*sin(a-.4),54);
     signet(p,shell(.41,.682,.026),.026)
   }else if(fine||captain||jerkin||robe){
     for(const side of [-1,1]){
       const line=(u,v,d=0)=>{
         const flare=robe?.7:captain?.49:jerkin?.26:.15;
         return shell(side*(.019+(.091+.191*v*v)*u+flare*v**5),.02+.977*v,.006+.008*sin(PI*u)+d)
       };
       patch(p,jerkin?leather:shade,9,28,line);
       for(const u of [0,1])path(p,hem,t=>line(u,t,.002),.0038,30);
       for(let j=0;j<6;j++)pin(p,hem,line(.54,.217+j*.111,.004),captain?.009:.0064);
       if(captain||robe){
        const lapel=(u,v,d=0)=>shell(side*(.039+.81*v+(.612-.28*v)*u),.551+.401*v+.092*u,.012+.024*u+d);
        patch(p,robe?shade:cloth(0x962a2b),15,16,lapel);
        path(p,brass,v=>lapel(.96,v,.002),.0045,19)
       }
       if(fine||jerkin){
        for(let j=0;j<4;j++)path(p,jerkin?edge:hem,t=>shell(side*(.175+.951*t),.32+.135*j+.117*t,.005),.003,24)
       }
     }
     if(robe||fine)signet(p,shell(0,.8,.015),.024)
   }else{
     for(const side of [-1,1]){
      path(p,shade,t=>shell(side*(.625+.691*t),t,.005),.004,24);
      stitch(p,thread,t=>shell(side*(.606+.684*t),t,.006),32);
     }
     for(let j=0;j<4;j++)path(p,thread,t=>shell((t-.5)*.202,.795+.046*j+.038*t,.01),.0033,7)
   }
   const end=cent?.011:serpent?-.086:rat?-.123:robe?-.49:captain?-.286:chain?-.182:-.117;
   const lower=(a,t,d=0)=>{
     const flap=sin(11*a+.514*t)*.005,slit=(captain||robe)?.168*max(0,cos(a))**8:0;
     const y=.097+t*(end-.097+slit*(rat||cent||serpent?.164:1)+.011*cos(a*2));
     return body(a,y,.018+.026*t+flap*t+d)
   };
   patch(skirt,chain?mail:velvet,74,18,(u,v)=>lower(tau*u,v),true,true);
   for(const t of [.895,.99])circle(skirt,hem,lower,t,.004);
   const waist=(a,t,d=0)=>body(a,.065+.056*t+.018*sin(a-.45),.033+d);
   patch(skirt,robe?shade:leather,52,6,(u,v)=>waist(u*tau,v),true);
   for(const t of [0,1])circle(skirt,hem,waist,t,.003);
   signet(skirt,waist(0,.52,.01),.029);
  }else{
   k=HDKit.palette(style,true);k.body=(a,y,d=0)=>body(a,y,.006+d);
   k.hasBack=!!m.gear.back;
   const jacket=cloth(item.accent),round=(a,v,d=0)=>{
    const y=.048+v*(.484-.059*max(0,cos(a))**4);
    return body(a,y,d+.0035+.0014*cos(a*17)*sin(v*PI))
   };
   patch(p,jacket,56,25,(u,v)=>round(u*tau,v),true);
   path(p,k.leather,t=>round(t*tau,1,.004),.009,56);
   path(p,k.trim,t=>round(t*tau,.973,.005),.003,56);
   for(let j=0;j<3;j++)band(p,j===1?k.trim:k.leather,body,.134+.014*j,.011,.009);
   for(const s of [-1,1])path(p,k.stitch,t=>round(s*(.753+.302*t),t,.004),.0025,24);
   HDKit.chest(p,k);HDKit.mantle(p,k);
   if(!cent){
    const belt=grp(p,'Belt');
    k.roundHaunch=rat;
    belt.scale.set(serpent?1.34:rat?1.288:frog?1.19:1.109,rat?.77:1,serpent?1.61:rat?1.498:wide||frog?1.34:1.223);
    if(rat)belt.position.y=.027;
    if(style==='centaur'||style==='wolf-form')surface(p,k.leather,body,-.091,.077);
    HDKit.sash(belt,k);merge(belt)
   }else band(p,k.accent,body,.081,.09,.02)
  }
  merge(p);merge(skirt);
  if(!cent&&!dj&&!rat){
    const moving=k?p.getObjectByName('Belt'):skirt;
    if(moving)articulate(m,p,moving,rat,moving.scale.x,moving.scale.z)
  }
 }
 return {base,hd,creature,normalize,make,cloth,paneling,fit};
})();
