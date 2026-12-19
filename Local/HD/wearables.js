'use strict';
// Inventory and ground loot use the same fittings as a dressed human. Only
// supply the sockets the piece needs. Every build owns its mesh geometry.
window.PlayWearables=(()=>{
 const T=THREE;
 function build(id){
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
