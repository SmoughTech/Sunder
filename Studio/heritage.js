/* Tailoring the three original bespoke outfits onto other studio rigs.
   Work in the same local joint spaces used by the animated characters. */
window.StudioHeritage=(()=>{
 'use strict';
 const T=THREE,{cos,sin,PI,min,max,abs,pow}=Math,tau=PI*2;
 const {ball,patch,curve,loops,star,merge,paint}=Celestial;
 const basis=new Map();
 function make(parent,name){
  const p=new T.Group();p.name=name;if(parent)parent.add(p);return p
 }
 function template(source){
  if(basis.has(source))return basis.get(source);
  const parts={torso:make(null,'Surcoat')};
  if(source==='rat-king'){
   const pal=LabKing.palette();
   makeRatRobe(parts.torso,pal,false);

  }else{
   for(const s of ['L','R'])for(const seg of ['uArm','fArm','thigh','shin'])parts[seg+s]=make(null,seg);
   if(source==='frog')frogArmor({segs:parts},{});
   else djinnArmor({segs:parts},Celestial.palette)
  }
  basis.set(source,parts);
  return parts
 }
 const ramp=(v,a,b)=>{const f=max(0,min(1,(v-a)/(b-a)));return f*f*(3-2*f)};
 // Radial adjustments travel with all embossed details, including the underside
 // of the collar and the pennants. Preserve the source UVs and sharp edges.
 function tailor(part,fn){
  part.traverse(obj=>{
   if(!obj.isMesh)return;
   const g=obj.geometry=obj.geometry.clone(),pos=g.attributes.position,N=g.attributes.normal;
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),[sx,sz,h,d=0]=fn(y);
    const nx=N.getX(i)/sx,ny=N.getY(i),nz=N.getZ(i)/sz,r=1/(Math.hypot(nx,ny,nz)||1);
    pos.setXYZ(i,sx*x,h,sz*z+d);N.setXYZ(i,nx*r,ny*r,nz*r);
   }
   g.computeBoundingSphere()
  })
 }
 function suit(m,source,id){
  const s=m.c.segs,frog=source==='frog',kit=template(source),rat=id==='rat-king',big=['wolf-form','orc','troglodyte','giant'].includes(id);
  const dk=['dwarf','goblin','halfling'].includes(id),dead=id==='undead',wolf=id==='wolf-form',scale=id==='reptilian';
  const plate=kit.torso.clone();s.torso.add(plate);
  const legs=id!=='gorgon'&&id!=='djinn'&&id!=='centaur';
  const shortened=id==='centaur'?.34:id==='dwarf'?.75:rat?.64:1;
  if(rat)for(const sub of s.torso.children)if(sub.name==='Seal'||sub.name==='Purse')sub.visible=false;
  tailor(plate,y=>{
   const belt=1-ramp(y,.096,.346),high=ramp(y,.37,.526),cut=y<0?y*shortened:y;
   if(rat){
    const mid=ramp(y,.09,.446),x=(frog?2.134:2.094)-(frog?.504:.575)*mid,z=(frog?2.632:2.578)-.516*mid;
    return [x,z,cut*(y>0?1.035:1),-.012+.036*mid]
   }
   let width=frog?1.063:1.012,depth=frog?1.116:1.032;
   if(id==='djinn'){width=1.14;depth=1.15}
   if(big||scale){width+=.035;depth+=.063}
   if(dk){width+=.044*belt;depth+=.075*belt}
   if(dead){width+=.137-.094*belt;depth+=.098}
   if(id==='frog'){width+=.226*belt;depth+=.23*belt+.167*ramp(.09-y,0,.163)}
   if(scale||id==='frog'||dead)depth+=.034;
   return [width,depth,cut-.005*high]
  });
 }
 function robe(m,id){
  const s=m.c.segs,kit=template('rat-king'),coat=kit.torso.clone();
  if(id==='rat-king'){
    // Keep the velvet breast, belt and seal with the robe when its
    // signature is worn without the original full-body preset.
    const q=LabKing.palette();makeRatRobe(s.torso,q,false);
    const bib=make(s.torso,'Royal waistcoat');
    const surface=HDKit.loft([[-.14,.417,.396,-.021],[.038,.399,.392,-.015],[.19,.364,.346,.01],[.37,.355,.311,.023],[.47,.324,.267,.033]]);
    const velvet=paint(0x831534,.67),edge=paint(0x3f1925,.73);
    velvet.side=edge.side=T.DoubleSide;
    patch(bib,velvet,54,22,(u,v)=>surface(u*tau,-.119+.543*v,.005*sin(15*u*tau)),true);
    for(const l of [-1,1])HDKit.path(bib,q.gold,t=>surface(l*(.51-.29*t),-.111+.487*t,.009),.004);
    HDKit.band(bib,edge,surface,.074,.079,.015,a=>.017*sin(a),54);
    for(const y of [.04,.108])HDKit.band(bib,q.gold,surface,y,.008,.019,a=>.017*sin(a),54);
    const z=surface(0,.074,.039)[2];
    ball(bib,q.ebony,[0,.074,z],[.058,.062,.022],16);loops(bib,q.gold,[0,.074,z+.014],.053,.006);
    star(bib,q.gold,[0,.074,z+.022],.047,.56,.005,6);merge(bib);return
  }
  s.torso.add(coat);coat.scale.set(id==='undead'?.737:.678,.843,.517);coat.position.set(0,-.004,-.006);
  const gold=paint(0xc58b41,.43,.62),trim=paint(0xffda85,.38,.64),leather=paint(0x432b23,.7),gem=paint(0xb11332,.26,.31),red=paint(0x771735,.83),velvet=paint(0x35172a,.91);
  for(const mat of [gold,trim,leather,red,velvet])mat.side=T.DoubleSide;
  const tunic=make(s.torso,'Court doublet');
  const wide=id==='frog'||id==='reptilian'||id==='undead';
  const length=id==='centaur'?.054:id==='dwarf'?.168:.23;
  const shell=(a,y,t=0)=>{
   const hip=ramp(.105-y,0,length+.1),chest=ramp(y,.153,.357);
   const fold=.0062*hip*sin(18*a+cos(7*y));
   const x=(wide?.2:.177)+hip*.052+.045*chest+t+fold;
   const z=(wide?.177:.15)+hip*.053+.024*chest+t+fold;
   return [x*sin(a),y,z*cos(a)+.004]
  };
  const skirt=(a,v,d=0)=>shell(a,.422-v*(.422+length+.043*cos(2*a)-.012*abs(sin(8*a))),d);
  patch(tunic,red,60,18,(u,v)=>skirt(u*tau,v),true,true);
  const stripe=(a,b,d,mat)=>patch(tunic,mat,60,2,(u,v)=>skirt(u*tau,a+(b-a)*v,d),true,true);
  stripe(.91,.99,.002,velvet);stripe(.93,.941,.004,gold);stripe(.969,.979,.004,trim);
  const seam=(mat,fn,w,n=17)=>curve(tunic,mat,Array.from({length:n+1},(_,i)=>fn(i/n)),w,n,5);
  // Pleated standing collar. Gather the cut velvet inside the ermine roll.
  const short=id==='frog'||id==='troglodyte'||id==='wolf-form';
  const collar=(a,t,d=0)=>{
   const front=max(0,cos(a)),pleat=sin(a*9+t)*.0034*sin(PI*t);
   const y=.413+t*(.137-.039*front**4-(short?.012:0))+.003*cos(6*a)*t;
   const q=1-pow(t,2.35),r=(short?.116:.092)+.118*q+d+pleat;
   const z=(short?.109:.091)+.121*(1-pow(t,3))+d+pleat;
   return [r*sin(a),y,z*cos(a)]
  };
  patch(tunic,velvet,44,10,(u,v)=>collar(u*tau,v),true);
  for(const t of [.781,.924])seam(t<.8?gold:trim,u=>collar(u*tau,t,.002),.003,44);
  for(const s of [-1,1])seam(gold,t=>collar(s*(.052+.252*t),.118+.647*t,.002),.002);
  ball(tunic,trim,collar(0,.483,.005),[.014,.018,.011],9);
  ball(tunic,gem,collar(0,.483,.014),[.009,.011,.007],9);
  for(const side of [-1,1]){
   seam(gold,t=>skirt(side*(.51+.24*t),t*.91,.004),.003);
   seam(trim,t=>skirt(side*(.47+.24*t),t*.91,.004),.0017)
  }
  const cinch=(a,v,d=0)=>shell(a,.017+.072*v+.015*sin(a-.22),.011+.004*sin(PI*v)+d);
  patch(tunic,leather,40,5,(u,v)=>cinch(u*tau,v),true);
  for(const v of [.11,.9])seam(gold,t=>cinch(t*tau,v,.004),.0035,40);
  for(let j=1;j<18;j++)ball(tunic,gold,cinch(j/18*tau,.53,.004),[.006,.006,.006],6);
  const z=cinch(0,.5)[2];
  ball(tunic,leather,[0,.05,z],[.051,.05,.017],12);loops(tunic,gold,[0,.05,z+.014],.045,.007);
  star(tunic,trim,[0,.05,z+.019],.036,.56,.005,5);ball(tunic,gem,[0,.05,z+.025],[.012,.012,.008],10);
  merge(tunic);
 }
 function dress(m,source){
  const id=Slots.wearer(m.id);
  if(source==='rat-king')robe(m,id);
  else if(source==='frog'||source==='djinn')suit(m,source,id)
 }
 return {dress}
})();
