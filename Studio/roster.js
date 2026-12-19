/* Sunder character library. Models live only under their own preview root. */
window.LabRoster = (() => {
  'use strict';
  const races = SH.RACES;
  const list = [
    ...Object.entries(HDKit.stock).map(([base,d])=>({id:base+'-hd',name:base==='wolf-form'?'Wolf Form':races[base].name,category:'HD',description:d[10]})),
    {id:'frog-hd',name:'Frogman',category:'HD',description:'Detailed skin, webbed hands and lily plate.'},
  ];
  // Give each model a consistent look when users swap its equipment.
  // Each row contains a skin swatch, hair swatch, haircut and beard flag.
  const looks = {
    human:[2,0,0,true], elf:[0,3,1], dwarf:[1,5,0,true], orc:[1,4,2],
    goblin:[0,1,2], halfling:[0,2,0], giant:[3,6,2,true], centaur:[6,1,1,true],
    reptilian:[1], frogfolk:[0], troglodyte:[2], undead:[0],
    vampire:[0,4,1], werewolf:[1,1,1,true]
  };
  function centaur(c) {
    // The standard portrait code suppresses the mount. Restore the same horse the world
    // uses and keep its coat seed stable when this portrait is built again.
    const savedID=c.id;
    try { c.id=3; c.makeHorse(); } finally { c.id=savedID; }
    c.horse.phase=0;
    c.horse.mspd=0;
    c.horse.grazeT=Infinity;
    c.rebuild();
    c.snap();
  }
  function create(id,requested={}) {
    const frog=id==='frog-hd',base=id.slice(0,-3),wolf=base==='wolf-form';
    const race=frog?'frogfolk':wolf?'werewolf':base;
    if(!list.some(entry=>entry.id===id)) throw new Error('Unknown character');
    const item=slot=>{
      const name=requested[slot],val=ITEMS[name];
      if(val?.slot===slot)return {id:name,twoH:!!val.twoH};
      return {id:'',twoH:false};
    };
    const a=item('main');
    const b=a.twoH?{id:''}:item('off');
    const gear={armor:!!requested.armor,main:a.id,off:b.id};
    const equip={main:a.id||null,off:b.id||null};
    if(gear.armor) {
      Object.assign(equip,{chest:'plate',legs:'greaves',hands:'gauntlets'});
      if(race==='centaur') Object.assign(equip,{chest2:'plate',legs2:'greaves'});
      else if(!wolf && race!=='frogfolk' && race!=='reptilian') equip.feet='sabatons';
    }
    const root=new THREE.Group();
    root.name=id;
    const [skin=0,hair=0,hairStyle=0,beard=false]=looks[race]||[];
    const c=new Character({
      scene:root,preview:true,race,wolf,team:'civ',name:races[race].name,
      skin:(races[race].skins||SKINS)[skin],hair:HAIRS[hair],hairStyle,beard,
      pos:new THREE.Vector3(),yaw:0,equip
    });
    if(c.body.horse) centaur(c);
    c.studioGear=requested;
    if(frog){
      c.studioWrap=!!requested.torso;
      c.studioHands=true;
      // Armory attaches the chosen props after the body is complete.
      window.refineFrogman({...c,weaponObj:null,offObj:null},false);
    }
    const animate=frog?null:HDKit.dress(c,base,gear.armor,requested.outfit,requested.helmet);
    c.orient();
    root.traverse(o=>{
      if(o.isMesh && !o.material.transparent) {o.castShadow=true; o.receiveShadow=true;}
    });
    root.updateMatrixWorld(true);
    return {root,c,id,gear,animate};
  }
  return {list,create};
})();
