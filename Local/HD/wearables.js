'use strict';
// Inventory and ground loot use the same fittings as a dressed human. Only
// supply the sockets the piece needs. Every build owns its mesh geometry.
window.PlayWearables=(()=>{
 const T=THREE;
 // Show the unfinished shell and loose fittings on the ground and in
 // the pack. None of these meshes include the lining or a wearer's body.
 function parts(id,def){
   const {patch,merge,ball}=Celestial,{pin,path}=HDKit,{PI,cos,sin}=Math;
   const root=new T.Group(),out=new T.Group(),kind=def.armorPart;
   const color=SH.METALS[def.metal].col;
   const plate=Wardrobe.cloth(color,'steel',.36,.72),edge=Wardrobe.cloth(0xd6c19a,'steel',.4,.68);
   const dark=Wardrobe.cloth(new T.Color(color).multiplyScalar(.33).getHex(),'steel',.49,.63);
   const panel=(fn,material=plate)=>{
     patch(root,material,26,10,(u,v)=>fn(u,v));
     for(const v of [0,1])path(root,edge,u=>fn(u,v),.0034,26);
     for(const u of [.08,.92])for(const v of [.14,.86])pin(root,dark,fn(u,v,.001),.005)
   };
   if(kind==='helm_kettle'||kind==='helm_iron'){
     const kettle=kind==='helm_kettle';
     const cap=(u,v,d=0)=>{
       const a=PI*2*u,r=.124*cos(1.55*v)+d;
       return [r*sin(a),.018+.123*sin(1.55*v),r*cos(a)]
     };
     panel(cap);
     if(kettle)panel((u,v,d=0)=>{
       const a=PI*2*u,r=.121+.073*v;
       return [sin(a)*r,-.005-.034*v+d,cos(a)*r]
     });
     else panel((u,v,d=0)=>{
       const a=3.6*(u-.5),r=.118+d;
       return [r*sin(a),-.115+.105*v+.017*(1-cos(a)),r*cos(a)+.022]
     },dark)
   }else if(kind==='shield_round'||kind==='shield_kite'){
     const kite=kind==='shield_kite';
     const ring=(u,v,d=0)=>{
       const a=PI*2*u,r=.158+.029*v,f=kite?.81+.24*cos(a):1;
       return [sin(a)*r*f,r*cos(a)*(kite?1.26:1),d+.012*sin(PI*v)]
     };
     panel(ring);
     for(let i=0;i<14;i++)pin(root,dark,ring(i/14,.5,.003),.006);
     ball(root,plate,[0,0,0],[.072,.072,.044],14);
     for(const x of [-.093,.093])path(root,dark,t=>[x,.083*(2*t-1),.023*sin(PI*t)],.009,11)
   }else if(kind==='plate'||kind==='chainmail'){
     const mail=kind==='chainmail';
     for(let n=0;n<2;n++)panel((u,v,d=0)=>{
       const a=(u-.5)*2.64,r=.142+.028*v+d;
       return [r*sin(a)+n*.035,.297*(v-.5)-n*.055-.045*v*cos(a)**6,.105*cos(a)+d+n*.042]
     },mail?Wardrobe.cloth(color,'mail',.42,.7):n?plate:dark);
     if(mail)for(let j=0;j<5;j++)Celestial.loops(root,plate,[(j-2)*.036,.1,.154],.024,.004,[0,j%2?.63:-.63,0]);
     else for(const s of [-1,1])path(root,edge,t=>[s*(.106*t+.013),.021+.088*t,.153-.028*t*t],.006,12)
   }else{
     const leg=kind==='greaves',foot=kind==='sabatons',len=leg?.286:.17;
     for(const side of [-1,1])for(let i=0;i<(leg?2:3);i++)panel((u,v,d=0)=>{
       const a=(u-.5)*3.21,r=(leg?.083:.071)+d-.009*i;
       const y=(i+.88*v)/(leg?2:3);
       if(foot)return [side*.088+sin(a)*r,.05*cos(a)+d-.04*y,.216*y-.108+.016*cos(a)];
       return [side*.088+sin(a)*r,.5*len-len*y,cos(a)*(r+.005*sin(PI*v))]
     },i%2?dark:plate)
   }
   merge(root);
   new T.Box3().setFromObject(root).getCenter(root.position).negate();
   out.name=id;out.add(root);
   return out
 }
 function build(id){
   const def=SH.ITEMS[id];
   if(def?.armorPart)return parts(id,def);
   const equipped=ITEMS[id]?.slot,slot=PlayLoadout.wear[equipped]||equipped;
   if(!Slots.slots.includes(slot)&&slot!=='quiver')return null;
   const root=new T.Group(),segs={},gear=Slots.empty();
   const m={id:'human-hd',enhanced:true,root,gear,c:{segs,sc:1,body:{foot:1}}};
   function socket(name,x=0,y=0){
     const bone=new T.Group();
     bone.position.set(x,y,0);
     root.add(bone);
     return segs[name]=bone
   }
   gear[slot]=id;
   switch(slot){
     case 'helmet':
       socket('head');
       StudioHelms.fit(m);
       break;
     case 'torso':
       socket('torso');
       Wardrobe.fit(m,Slots.info(slot,id));
       break;
     case 'arms': {
       // One bracer and its matching glove. The hand sculpt is in mm,
       // with +Z on the palm. Show the knuckles and the plated back.
       socket('fArmR').rotation.z=Math.PI;
       ArmGear.fit(m);
       const hand=HandMesh.build(m,'R');
       hand.root.position.y=-.268;
       hand.root.rotation.x=Math.PI;
       hand.root.scale.set(.001*hand.width,.001*hand.len,.001);
       hand.update(StudioHands.presets.Relax,false);
       break
     }
     case 'legs':
       for(const side of ['R','L']){
         const x=side==='R'?-.097:.097;
         socket('thigh'+side,x).rotation.z=Math.PI;
         // Tuck the kilt's separate wraps under the hem for display.
         socket('shin'+side,x,id==='kilt'?-.19:-.41).rotation.z=Math.PI
       }
       LowerGear.fit(m);
       break;
     case 'feet':
       // Studio shoes extend along +Y with their sole sloped toward the toe.
       for(const side of ['R','L']){
         const x=side==='R'?-.095:.095;
         socket('foot'+side,x).rotation.set(-Math.PI/2-Math.atan(.285),Math.PI,0,'YXZ')
       }
       LowerGear.fit(m);
       root.rotation.y=-.45;
       break;
     case 'back':
       // Pose once at standing height so the cloth solver clears the floor.
       socket('torso',0,.9).updateMatrixWorld();
       BackGear.fit(m);
       m.cloth?.('idle',0);
       root.rotation.y=Math.PI;
       break;
     case 'quiver':
       socket('torso');
       PlayLoadout.arrows(m);
       break
   }
   const item=new T.Group();
   item.name=id;
   item.add(root);
   new T.Box3().setFromObject(root).getCenter(root.position).negate();
   return item
 }
 return {build}
})();
