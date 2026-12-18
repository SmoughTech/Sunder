/* Sunder character library. Models live only under their own preview root. */
window.LabRoster = (() => {
  'use strict';
  const races = SH.RACES;
  const list = [
    ...Object.entries(HDKit.stock).map(([base,d])=>({id:base+'-hd',name:base==='wolf-form'?'Wolf Form':races[base].name,category:'HD',description:d[10]})),
    {id:'frog-hd',name:'Frogman',category:'HD',description:'Detailed skin, webbed hands and lily plate.'},
    ...Object.entries(races).map(([id,r]) => ({
      id, name:r.name, category:'Game', description:r.desc.split('.')[0]+'.'
    })),
    {id:'wolf-form',name:'Wolf Form',category:'Game',description:'Werewolf in its transformed state.'}
  ];
  // Read the client mesh definitions so the selector follows the same grip rules as Character.
  const choices = ids => [{id:'',name:'None',twoH:false},...ids.filter(id => ITEMS[id]).map(id => ({
    id, name:ITEMS[id].name, twoH:!!ITEMS[id].twoH
  }))];
  const main = choices([
    'sword','cutlass','dagger','axe','mace','club','greatsword','warhammer','execaxe','spear',
    'shortbow','longbow','crossbow','arbalest',
    'wand_fire','wand_frost','wand_heal','wand_storm','wand_force',
    'fishing_rod','hoe','iron_axe','iron_pick','stone_axe','stone_pick','stone_knife','wood_spear'
  ]);
  const off = choices(['shield_round','shield_kite','torch']);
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
  function frog(c,ownPlate) {
    // The HD builder replaces both prop groups. Keep the game's alternate meshes,
    // including the bow callbacks already bound to the original groups.
    const keep=[];
    if(c.weaponObj && c.equip.main!=='sword') keep.push([c.weaponObj,c.weaponObj.children.slice()]);
    if(c.offObj && c.equip.off!=='shield_round') keep.push([c.offObj,c.offObj.children.slice()]);
    window.refineFrogman(c,ownPlate);
    for(const [group,children] of keep) for(const child of children) group.add(child);
  }
  function create(id,requested={}) {
    const hd=id==='frog-hd',base=id.endsWith('-hd')?id.slice(0,-3):id, wolf=base==='wolf-form';
    const race=hd?'frogfolk':wolf?'werewolf':base;
    if(!Object.hasOwn(races,race)) throw new Error('Unknown character');
    const item=(slot,list)=>{
      const name=requested[slot],val=ITEMS[name];
      if(val?.slot===slot)return {id:name,twoH:!!val.twoH};
      return list.find(x=>x.id===name)||list[0]
    };
    const a=item('main',main);
    const b=a.twoH?off[0]:item('off',off);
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
    if(hd){
      c.studioWrap=!!requested.torso;
      c.studioHands=true;
      frog(c,false)
    }
    const animate=!hd&&id.endsWith('-hd')?HDKit.dress(c,base,gear.armor,requested.outfit,requested.helmet):null;
    c.orient();
    root.traverse(o=>{
      if(o.isMesh && !o.material.transparent) {o.castShadow=true; o.receiveShadow=true;}
    });
    root.updateMatrixWorld(true);
    return {root,c,id,gear,animate};
  }
  return {list,main,off,create};
})();
