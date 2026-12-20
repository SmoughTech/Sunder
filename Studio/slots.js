'use strict';
// Wearable ids remain compatible with Sunder. The Studio adds rag pieces,
// guard helmets and interchangeable pieces of the sculpted signature sets.
window.Slots=(()=>{
 const map={helmet:'head',torso:'chest',arms:'hands',legs:'legs',feet:'feet',back:'back'};
 const slots=Object.keys(map),all=[...slots,'main','off'];
 const groups=new Map(),stock=HDKit.stock;
 const colors={
  rags:[0x9b8462,0xd8c19a,0x664f3e],chitin:[0x37485a,0x70b9aa,0x2d565a],
  leather:[0x72412a,0xd99f55,0x432921],fiber:[0xba9b6f,0xf6ddaa,0x6a5437],
  blue:[0x284d90,0xd3b06b,0x3c6dbe],red:[0x941c31,0xe4b861,0x65162a],
  tunic:[0x934347,0xe4b45d,0x562932],royal:[0x6e1955,0xf3bc5a,0x40192b],
  star:[0xbfcaff,0xffdb91,0x4c519c],steel:[0x8c9aa9,0xd3a452,0x901c29],
  frog:[0x3c7986,0xedbb51,0x308866],djinn:[0x35487b,0xf4b948,0x4e41cb],
  'rat-king':[0x59677d,0xcfa450,0x86152b],arachnid:[0x343f68,0xe5ac5b,0xae3e25],
  gorgon:[0x327972,0xebc35a,0x773c79]
 };
 const dyes={red:0xa12630,blue:0x2c5497,green:0x397351,brown:0x6d412a,yellow:0xcf902c,purple:0x694685,teal:0x1b7878,grey:0x777481,
  cape_red:0x8c152b,cape_blue:0x244d93,cape_royal:0x750f39,cloak_dark:0x25293a,cape_lurker:0x274452,cape_wolf:0x58575b,cape_bear:0x573c2f,cape_lion:0x995c25,
  robe:0x484178,doublet:0x7b2543,pirate_coat:0x2a405c,kilt:0x256159,trousers_dark:0x302b36,trousers:0x7a5238,hat_wizard:0x403379,bandana:0x99192a,hood:0x2f4c40,straw_hat:0xd4a658,crown:0xe9b553};
 const sigNames={...Object.fromEntries(Object.entries(stock).map(([id,k])=>[id,k[10]])),frog:'Lily knight',djinn:'Storm regalia','rat-king':'Gutter crown',arachnid:'Eightfold',gorgon:'Coilguard'};
 const suffix={helmet:'helmet',torso:'cuirass',arms:'armguards',legs:'greaves',feet:'boots',back:'cape'};
 const ragNames={helmet:'Rags / Hood',torso:'Rags / Shirt',arms:'Rags / Sleeves',legs:'Rags / Leggings',feet:'Rags / Footwraps',back:'Rags / Cape'};
 // Base fittings determine the silhouette. Padding changes the exposed
 // lining and bindings, independently of the metal or hide on the outside.
 const hides={rabbit_pelt:0xe6d9bc,deer_hide:0xb16d3a,horse_hide:0x854927,
  lion_pelt:0xdc9a41,wolf_pelt:0x80838f,bear_pelt:0x55372b,lurker_hide:0x34716b};
 const laid={scale:[0x337579,0xa9d8ab],splint:[0x965334,0xe8b364]};
 const metalGroups={guard:'Guard helmets',helm_iron:'Great helms',helm_kettle:'Kettle hats',plate:'Cuirasses',chainmail:'Chainmail',gauntlets:'Gauntlets',greaves:'Greaves',sabatons:'Sabatons'};
 const metalKind={helmet:['guard','helm_iron','helm_kettle'],torso:['plate','chainmail'],arms:['gauntlets'],legs:['greaves'],feet:['sabatons'],back:[]};
 const metalName={helm_iron:'Great Helm',helm_kettle:'Kettle Hat',guard:'Guard Helmet',plate:'Plate Cuirass',chainmail:'Chainmail',gauntlets:'Gauntlets',greaves:'Greaves',sabatons:'Sabatons'};
 const idOf=(metal,kind)=>metal==='iron'&&kind!=='guard'?kind:metal+'_'+kind;
 for(const slot of slots){
   const list=new Map();groups.set(slot,list);
   function add(id,name,group,kind,style,palette,metal='',owner=''){
     const [color,trim,accent]=palette;
     list.set(id,Object.freeze({id,name,group,kind,style,metal,owner,color,trim,accent}))
   }
   add('','Unarmored','','','plain',colors.leather);
   add('rags',ragNames[slot],'Basics','rags','rags',colors.rags);
   for(const [id,k] of Object.entries(ITEMS)){
     if(k.slot!==map[slot]||k.metal||metalKind[slot].includes(id))continue;
     let name=k.name,pal=id.startsWith('chitin_')?colors.chitin:id.startsWith('fiber_')?colors.fiber:colors.leather;
     if(id.startsWith('tunic_')){
       const dye=id.slice(6);name=dye[0].toUpperCase()+dye.slice(1)+' Tunic';pal=[dyes[dye],0xd9b882,0x795536]
     }else if(dyes[id])pal=[dyes[id],0xe3b05e,0x513840];
     add(id,name,slot==='back'?(['satchel','backpack','explorer_pack'].includes(id)?'Packs':'Capes'):'Basics',id,id.startsWith('chitin')?'steel':'rags',pal)
   }
   for(const kind of metalKind[slot]){
     for(const [metal,M] of Object.entries(SH.METALS)){
       const display=metal==='star'?'Starmetal':M.name;
       const pal=colors[metal]||[M.col,metal==='darksteel'?0xb2cee3:metal==='magmite'?0xffb547:0xe0af5a,metal==='mythril'?0x216478:metal==='dwarven'?0x7a2522:0x384864];
       add(idOf(metal,kind),display+' '+metalName[kind],metalGroups[kind],kind,'steel',pal,metal)
     }
   }
   for(const [id,d] of Object.entries(SH.ITEMS)){
     const a=d.assembly;
     if(a?.kind!=='armor'||d.slot!==map[slot])continue;
     const fitting=list.get(d.metal?idOf(d.metal,d.base):d.base);
     if(!fitting)throw Error('Missing armor fitting for '+id);
     const [color,trim]=laid[a.style]||[fitting.color,fitting.trim];
     const lining=hides[a.padding]??colors.leather[0];
     list.set(id,Object.freeze({...fitting,id,name:d.name,color,trim,lining,accent:lining,
       panels:laid[a.style]?a.style:''}))
   }
   for(const [owner,title] of Object.entries(sigNames)){
     const q=stock[owner],pal=q?[q[5],q[6],q[3]]:colors[owner];
     const raw=slot==='helmet'?StudioHelms.name(owner):(owner==='wolf-form'?'Feral Moon':title)+' '+suffix[slot];
     const name=raw.replace(/\b[a-z]/g,v=>v.toUpperCase());
     add('sig-'+owner,name,'Signature pieces','signature',owner,slot==='back'?[pal[2],pal[1],pal[0]]:pal,'',owner)
   }
 }
 function info(slot,id){
   const record=groups.get(slot)?.get(id??'');
   if(!record)throw Error('Unknown '+slot+' selection ('+id+')');
   return record
 }
 const choices=Object.fromEntries(slots.map(slot=>{
   const rows=Array.from(groups.get(slot).values());
   const order=Array.from(new Set(rows.map(o=>o.group)));
   rows.sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group)||(a.owner&&b.owner?a.name.localeCompare(b.name):0));
   return [slot,rows]
 }));
 const empty=()=>Object.fromEntries(all.map(s=>[s,'']));
 const wearer=id=>id==='frogfolk'?'frog':id.replace(/-hd$/,'');
 function legacy(id,g){
   const style=g.outfit||(g.armor?'steel':'plain'),v=empty();
   if(style==='steel')Object.assign(v,{torso:'steel_plate',arms:'steel_gauntlets',legs:'steel_greaves',feet:'steel_sabatons'});
   else if(style!=='plain')for(const slot of ['torso','arms','legs','feet'])v[slot]=style==='rags'?'rags':'sig-'+style;
   if(g.helmet??(g.outfit&&style!=='plain'&&style!=='rags'))v.helmet='sig-'+wearer(id);
   if(g.cape??(['steel','elf','human','vampire','werewolf','undead','halfling','rat-king'].includes(style)&&!!g.outfit))
    v.back=!['steel','plain','rags'].includes(style)?'sig-'+style:'cape_red';
   return {...v,main:g.main||'',off:g.off||'',count:g.count}
 }
 function normalize(id,input={}){
   const g=slots.some(s=>typeof input[s]==='string')?input:legacy(id,input);
   const v=empty();
   for(const slot of slots)v[slot]=info(slot,g[slot]).id;
   v.main=g.main||'';v.off=g.off||'';
   if(id==='rat-king')v.count=[0,6,12,18].includes(g.count)?g.count:12;
   // Derived compatibility fields for existing fit, capture and pose code.
   v.outfit=info('torso',v.torso).style;v.armor=!['plain','rags'].includes(v.outfit);v.cape=!!v.back;
   return v
 }
 return {slots,all,empty,info,choices,normalize,wearer,sigNames};
})();
