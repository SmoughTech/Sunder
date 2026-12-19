'use strict';
// Render-only projection of an existing client Character. Item ids stay in
// Sunder's namespace. Empty slots never inherit a preview or signature set.
window.PlayLoadout=(()=>{
 const wear={head:'helmet',chest:'torso',hands:'arms',legs:'legs',feet:'feet',back:'back'};
 const supported=Object.create(null);
 for(const [race,def] of Object.entries(SH.RACES)){
   if(SH.playBodies?.plans[race])supported[race]=race;
   else if(race==='frogfolk')supported[race]='frog-hd';
   else if(Object.hasOwn(HDKit.stock,race))supported[race]=race+'-hd'
 }
 const slots=Object.fromEntries(Object.entries(Slots.choices).map(([k,opts])=>[k,new Set(opts.map(v=>v.id))]));
 const tint=value=>Number.isInteger(value)&&value>=0&&value<=0xffffff?value:undefined;
 function read(c,app=c?.app){
   if(!c||c.gone||c.beast||c.monster)return null;
   // Guards, bandits, townsfolk and the walking dead are people too: they wear the same models and gear as players.
   // Nothing here may send a person back to the old blocky body: a race with no model of its own borrows the human one,
   // and a piece of gear with no art of its own is left off.
   let race=c.race||app?.race||'human';
   // (Spirits, robed wraiths and the bloated dead are monsters with shapes of their own, not people: they keep them.)
   if(!supported[race]){if(race==='zombie'||SH.RACES[race])race='human';else return null}
   const wolf=race==='werewolf'&&(c.wolf||(!c.race&&app?.wolf));
   const id=wolf?'wolf-form-hd':supported[race],eq=c.equip||{};
   const gear=Slots.empty();
   for(const src in wear){
     const dest=wear[src],name=eq[src]||'';
     gear[dest]=slots[dest].has(name)?name:''
   }
   let main=eq.main||'',off=eq.off||'';
   if(main&&ITEMS[main]?.slot!=='main')main='';
   if(off&&ITEMS[off]?.slot!=='off'&&!SH.offhandable(off))off='';
   gear.main=main;gear.off=ITEMS[main]?.twoH?'':off;
   const horse=race==='centaur';let chest2=horse&&eq.chest2||'',legs2=horse&&eq.legs2||'';
   if(!slots.torso.has(chest2))chest2='';if(!slots.legs.has(legs2))legs2='';
   const look=wolf?{}:{
      skin:tint(app?.skin),hair:tint(app?.hair),dye:tint(app?.dye),
      hairStyle:[0,1,2].includes(app?.hairStyle)?app.hairStyle:0,
      beard:race==='dwarf'||!!app?.beard
   };
   const quiver=eq.quiver==='quiver';
   // Sheathing, carrying, aiming and spell state animate the same meshes.
   // Rings and necklaces have no visual geometry in the source client.
   const key=[id,gear.helmet,gear.torso,gear.arms,gear.legs,gear.feet,gear.back,
      gear.main,gear.off,chest2,legs2,+quiver,look.skin,look.hair,look.hairStyle,+!!look.beard,look.dye].join('|');
   return {id,gear,key,app:look,chest2,legs2,quiver}
 }
 // The quiver is a separate inventory slot which can coexist with a pack.
 // Mount it at the side of the bag or on the back of an unladen torso.
 function arrows(m){
   const T=THREE,{paint,merge}=Celestial,root=new T.Group(),pack=['backpack','explorer_pack','satchel'].includes(m.gear.back);
   root.name='Quiver';m.c.segs.torso.add(root);
   root.position.set(pack?.185:.053,.297,pack?-.245:m.gear.back?-.243:-.188);
   root.rotation.set(-.055,0,pack?-.12:-.422);
   const leather=paint(0x583022,.81),binding=paint(0xbc7c3d,.69),rim=paint(0xe1ae65,.41,.64),dark=paint(0x251811,.91),flight=paint(0xe4dbc0,.77);
   const cyl=(material,r1,r2,h,x,y,z,n=12)=>{
      const obj=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),material);obj.position.set(x,y,z);root.add(obj);return obj
   };
   cyl(leather,.063,.043,.378,0,0,0);
   for(const [y,r] of [[-.165,.046],[.025,.059],[.16,.064]])cyl(binding,r,r,.026,0,y,0);
   cyl(rim,.066,.066,.011,0,.188,0);
   cyl(dark,.059,.059,.004,0,.194,0);
   for(let j=0;j<5;j++){
     const a=j*Math.PI*.4,y=.258+.014*(j%3),x=.041*Math.sin(a),z=.041*Math.cos(a);
     cyl(binding,.004,.004,.173,x,y,z,6);
     for(let i=0;i<3;i++){
       const v=a+2*Math.PI*i/3;
       const tip=new T.Mesh(new T.BoxGeometry(.003,.056,.016),flight);
       tip.position.set(x+Math.sin(v)*.01,y+.045,z+Math.cos(v)*.01);
       tip.rotation.y=v;root.add(tip)
     }
   }
   merge(root);root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 }
 function make(data){
    const {id,gear,app,chest2,legs2,quiver}=data;
    const model=Wardrobe.make(id,{...gear,live:{app,chest2,legs2}});
    if(quiver)arrows(model);
    return model
 }
 return {read,make}
})();
