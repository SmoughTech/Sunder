/* The display item and the pose item's identity are separate. All HD models
   read from one catalog, even if they have a bespoke animation rig. */
window.StudioArmory=(()=>{
 'use strict';
 const T=THREE,tau=2*Math.PI;
 const names={
  human:'Falcon sword',elf:'Briar scepter',dwarf:'Forge axe',orc:'Iron tusk hammer',
  goblin:'Clockwork dagger',halfling:'Hedgerow staff',giant:'Glacier mace',
  centaur:'Star lance',reptilian:'Sun spear',troglodyte:'Geode club',
  undead:'Grave scepter',vampire:'Crimson saber',werewolf:'Moon axe'
 };
 const visuals=new Map();
 for(const [owner,name] of Object.entries(names)){
  visuals.set('sig-'+owner,{owner,name,base:hdHeirloom.ids[owner]})
 }
 for(const [id,name,base] of [
  ['sig-frog','Water lily sword','sword'],['sig-shield','Water lily shield','shield_round'],
  ['key','Vault key','sword'],['lantern','Ghostlight lantern','torch'],
  ['crescent','Crescent blade','cutlass'],['orb','Sun orb','torch'],['ember','Ember','torch']
 ])visuals.set(id,{name,base});
 const native=id=>visuals.get(id)?.base||id||'';
 function base(g){
  const main=native(g.main);
  return {...g,main,off:ITEMS[main]?.twoH?'':native(g.off)}
 }
 // Match entries in the old, smaller game preview without losing the HD
 // selection. Metal finishes can share one underlying silhouette.
 function original(g){
   const ids=base(g);
   for(const slot of ['main','off']){
    const id=ids[slot],item=ITEMS[id];
    if(!id||LabRoster[slot].some(q=>q.id===id))continue;
    const key=item?.metal?id.slice(item.metal.length+1):id;
    const shape=item?.base||({pick:'iron_pick',axe:'iron_axe',battleaxe:'axe',obsidian_dagger:'dagger',flint_knife:'stone_knife'})[key]||key;
    ids[slot]=LabRoster[slot].some(q=>q.id===shape)?shape:''
   }
   return ids
 }
 let shared;
 function catalog(id){
   // All preview bodies have the same inventory.
   if(!shared){
    shared={main:[{id:'',name:'None',twoH:false}],off:[{id:'',name:'None',twoH:false}]};
    const add=(id,name,group,d)=>shared[d.slot].push({id,name,group,twoH:!!d.twoH});
    for(const [id,v] of visuals)add(id,v.name,'Heirlooms',ITEMS[v.base]);
    const all=Object.values(ITEMS).filter(d=>d.slot==='main'||d.slot==='off');
    const metals=new Map();
    for(const d of all){
     if(!d.metal||d.metal==='iron')add(d.id,d.name,'Standard',d);
     else{
      if(!metals.has(d.metal))metals.set(d.metal,[]);
      metals.get(d.metal).push(d)
     }
    }
    for(const [key,items] of metals){
     const label=SH.METALS?.[key]?.name||key[0].toUpperCase()+key.slice(1);
     for(const d of items)add(d.id,d.name,label,d)
    }
   }
   return shared
 }
 function decorate(node,id,info){
   node.clear();node.name=info?.name||ITEMS[id].name;
   if(info?.owner){
    const owner=info.owner;
    hdHeirloom({weaponObj:node,equip:{main:info.base}},{id:owner,leather:Celestial.paint(HDKit.stock[owner][7],.68)})
   }else if(id==='sig-frog')frogProps({weaponObj:node});
   else if(id==='sig-shield')frogProps({offObj:node});
   else if(id==='key')makeRatKey(node);
   else if(id==='crescent')djinnProps({weaponObj:node},{armored:true});
   else if(id==='lantern')LabKing.lantern(node,LabKing.palette());
   else if(id==='orb'||id==='ember'){
    const focus={focus:node};djinnProps(focus,{armored:id==='orb'});
    return focus.updateFocus
   }else{
    const obj=buildItemModel(id);
    node.add(obj);return obj.userData.setDraw
   }
 }
 function attach(m){
  const {id,c,gear}=m;
  const king=id==='rat-king',dj=id==='djinn',custom=king||dj||id==='gorgon'||id==='arachnid';

  const rep=base(gear),main=gear.main,off=gear.off,focus=off==='orb'||off==='ember';
  const gearFX=m.gearFX={king,dj,custom,focus,def:ITEMS[rep.main]};
  if(custom){
   c.equip={...c.equip,main:rep.main,off:rep.off};
   if(!dj)c.mainDef=gearFX.def;
  }
  const hand=c.weaponObj,aux=c.offObj||c.focus;
  if(hand&&main&&!(king&&main==='key'||dj&&main==='crescent')){
   const variant=visuals.get(main);
   if(m.enhanced&&!variant&&window.PlayForge){
    gearFX.bow=PlayForge.build(hand,main).userData.setDraw
   }else if(custom||variant||id==='frog-hd'&&main==='sword'){
    gearFX.bow=decorate(hand,main,variant);
    if(custom&&variant?.owner&&['dwarf','werewolf'].includes(variant.owner))hand.children[0].rotation.y=.09
   }
  }
  if(aux&&off&&!(king&&off==='lantern'||dj&&focus)){
   const variant=visuals.get(off);
   if(m.enhanced&&!variant&&window.PlayForge){
    if(dj){m.light={intensity:0};c.updateFocus=()=>{}}
    if(king)m.lamp={intensity:0};
    PlayForge.build(aux,off)
   }else if(custom||variant||id==='frog-hd'&&off==='shield_round'){
    // Spirit and king sample a local animated light. Release the original
    // effects as well as the meshes when displaying another item.
    if(dj){m.light={intensity:0};c.updateFocus=()=>{}}
    if(king)m.lamp={intensity:0};
    gearFX.orbit=decorate(aux,off,variant)
   }
  }
  if(aux&&off!=='sig-shield'&&ITEMS[off]?.shield){
    gearFX.strap=true;
    const {curve,paint,merge}=Celestial,loop=new T.Group();
    loop.name='Leather loop';aux.add(loop);
    curve(loop,paint(0x502d21,.79),[[0,-.092,.052],[0,-.085,-.032],[0,-.066,-.056],[0,0,-.056],[0,.066,-.056],[0,.085,-.032],[0,.092,.052]],.016,24,10);
    merge(loop)
  }
 }
  function pose(m,clip,phase){
   const f=m.gearFX;if(!f)return;
   const c=m.c,aux=c.offObj||c.focus;
   if(!aux)return;
   if(f.dj&&!f.focus){
    aux.position.copy(c.palmL.position);
    aux.quaternion.copy(c.segs.torso.quaternion);
    aux.scale.setScalar(1);
   }
   if(f.orbit){
    const sc=c.sc||1;
    aux.position.y+=.21*sc;aux.position.z+=.052*sc;
    aux.quaternion.copy(c.segs.torso.quaternion);
    f.orbit(1.28+1.14*Math.sin(tau*phase))
   }
 }
 return {catalog,base,original,attach,pose}
})();

